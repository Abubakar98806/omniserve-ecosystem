<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Enums\UserRole;
use App\Models\Order;
use App\Models\User;
use App\Repositories\Contracts\OrderRepositoryInterface;
use App\Support\TenantContext;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Pagination\LengthAwarePaginator;

/**
 * Finds orders for the people who work with them: owners, the kitchen, riders
 * and the customer who placed one.
 */
class OrderService
{
    private const PER_PAGE = 25;

    public function __construct(
        private OrderRepositoryInterface $orders,
        private TenantContext $context,
    ) {}

    /**
     * Newest first.
     *
     * @param  array{status?: string|null, branch_id?: int|string|null, search?: string|null, per_page?: int|string|null}  $filters
     * @return LengthAwarePaginator<int, Order>
     */
    public function list(array $filters): LengthAwarePaginator
    {
        return $this->orders->paginate($filters, $filters['per_page'] ?? self::PER_PAGE);
    }

    /**
     * The order with its full audit trail (who changed what, when, from where).
     */
    public function detail(Order $order): Order
    {
        return $this->orders->loadDetail($order);
    }

    /**
     * The tracking token from checkout is the only key a customer has.
     */
    public function track(string $trackingToken): Order
    {
        return $this->orders->findByTrackingToken($trackingToken);
    }

    /**
     * Active kitchen orders by status, oldest first. Every kitchen status has an
     * entry, also when it is empty.
     *
     * @return array<string, Collection<int, Order>>
     */
    public function kitchenBoard(?int $branchId = null): array
    {
        $orders = $this->orders->inKitchen($branchId);
        $columns = [];

        foreach (OrderStatus::kitchen() as $status) {
            $columns[$status->value] = $orders->where('status', $status)->values();
        }

        return $columns;
    }

    /**
     * Ready orders waiting for a rider, and the ones out for delivery. Riders see
     * their own deliveries; owners see every rider's. The day starts at midnight
     * where the restaurant is.
     *
     * @return array{available: Collection<int, Order>, assigned: Collection<int, Order>, delivered_today: int}
     */
    public function deliveryJobs(User $user): array
    {
        $riderId = $user->role === UserRole::Rider ? $user->getKey() : null;
        $today = now($this->context->tenant()?->timezone)->startOfDay()->utc();

        return [
            'available' => $this->orders->awaitingPickup(),
            'assigned' => $this->orders->outForDelivery($riderId),
            'delivered_today' => $this->orders->countDeliveredSince($today, $riderId),
        ];
    }
}
