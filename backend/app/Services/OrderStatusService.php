<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Enums\OrderType;
use App\Enums\UserRole;
use App\Events\OrderStatusUpdated;
use App\Models\Order;
use App\Models\User;
use App\Repositories\Contracts\OrderRepositoryInterface;
use App\Repositories\Contracts\UserRepositoryInterface;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Moves an order through its lifecycle, enforcing the state machine and the
 * acting user's role, assigning riders on dispatch, writing the audit trail
 * and broadcasting the change.
 */
class OrderStatusService
{
    public function __construct(
        private OrderRepositoryInterface $orders,
        private UserRepositoryInterface $users,
    ) {}

    /**
     * Returns the order with its status history.
     *
     * @throws AuthorizationException
     * @throws ValidationException
     */
    public function change(
        Order $order,
        OrderStatus $target,
        User $actor,
        ?int $riderId = null,
        ?string $note = null,
        ?string $ipAddress = null,
    ): Order {
        [$order, $previous] = DB::transaction(function () use ($order, $target, $actor, $riderId, $note, $ipAddress): array {
            // Read again under a lock, so two people cannot both move the order.
            $order = $this->orders->findForUpdate($order->getKey());
            $previous = $order->status;

            $this->guardTransition($order, $previous, $target, $actor);

            $attributes = ['status' => $target];

            if ($target === OrderStatus::Dispatched) {
                $attributes['rider_id'] = $this->resolveRiderId($order, $actor, $riderId);
            }

            if ($column = $target->timestampColumn()) {
                $attributes[$column] = now();
            }

            $this->orders->update($order, $attributes);

            $this->orders->addStatusLog($order, [
                'user_id' => $actor->getKey(),
                'impersonator_id' => $actor->impersonatorId(),
                'from_status' => $previous,
                'to_status' => $target,
                'note' => $note,
                'ip_address' => $ipAddress,
            ]);

            return [$order, $previous];
        });

        OrderStatusUpdated::dispatch($this->orders->loadSummary($order), $previous, $actor);

        // After the event: the history must not end up in the broadcast.
        return $this->orders->loadHistory($order);
    }

    /**
     * @throws AuthorizationException
     * @throws ValidationException
     */
    private function guardTransition(Order $order, OrderStatus $from, OrderStatus $to, User $actor): void
    {
        if ($from === $to) {
            throw ValidationException::withMessages(['status' => "The order is already {$to->value}."]);
        }

        if (! in_array($to, $from->nextStatuses($order->type), true)) {
            $allowed = collect($from->nextStatuses($order->type))->map->value->implode(', ') ?: 'none';

            throw ValidationException::withMessages([
                'status' => "A {$order->type->value} order cannot move from {$from->value} to {$to->value}. Allowed: {$allowed}.",
            ]);
        }

        if (! $from->roleMayTransitionTo($to, $actor->role)) {
            throw new AuthorizationException("A {$actor->role->label()} cannot move an order from {$from->value} to {$to->value}.");
        }

        if ($actor->role === UserRole::Rider && $from === OrderStatus::Dispatched && (int) $order->rider_id !== (int) $actor->getKey()) {
            throw new AuthorizationException('This order is assigned to another rider.');
        }
    }

    /**
     * @throws ValidationException
     */
    private function resolveRiderId(Order $order, User $actor, ?int $requestedRiderId): int
    {
        if ($order->type !== OrderType::Delivery) {
            throw ValidationException::withMessages(['status' => 'Only delivery orders can be dispatched.']);
        }

        if ($actor->role === UserRole::Rider) {
            return $actor->getKey();
        }

        if ($requestedRiderId === null) {
            throw ValidationException::withMessages(['rider_id' => 'Choose a rider to dispatch this order.']);
        }

        if (! $this->users->isRiderOf($requestedRiderId, $order->tenant_id)) {
            throw ValidationException::withMessages(['rider_id' => 'The selected rider does not belong to this tenant.']);
        }

        return $requestedRiderId;
    }
}
