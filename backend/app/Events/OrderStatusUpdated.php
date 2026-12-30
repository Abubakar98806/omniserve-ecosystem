<?php

namespace App\Events;

use App\Enums\OrderStatus;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Models\User;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

/**
 * Broadcast (queued) on private-tenant.{tenantId}.orders as "order.status-updated".
 */
class OrderStatusUpdated implements ShouldBroadcast, ShouldDispatchAfterCommit
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(
        public Order $order,
        public OrderStatus $previousStatus,
        public ?User $changedBy = null,
    ) {}

    /**
     * @return array<int, PrivateChannel>
     */
    public function broadcastOn(): array
    {
        return [new PrivateChannel("tenant.{$this->order->tenant_id}.orders")];
    }

    public function broadcastAs(): string
    {
        return 'order.status-updated';
    }

    /**
     * @return array<string, mixed>
     */
    public function broadcastWith(): array
    {
        return [
            'order' => (new OrderResource($this->order->loadMissing(['items', 'branch', 'rider'])))->resolve(),
            'previous_status' => $this->previousStatus->value,
            'status' => $this->order->status->value,
            'changed_by' => $this->changedBy ? [
                'id' => $this->changedBy->getKey(),
                'name' => $this->changedBy->name,
                'role' => $this->changedBy->role->value,
            ] : null,
        ];
    }
}
