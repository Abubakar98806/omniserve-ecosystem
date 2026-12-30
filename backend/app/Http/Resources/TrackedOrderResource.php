<?php

namespace App\Http\Resources;

use App\Models\Order;
use App\Models\OrderItem;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * What a customer may see about their own order. Deliberately small: no internal
 * ids, staff names, audit trail or IP addresses.
 *
 * @mixin Order
 */
class TrackedOrderResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'order_number' => $this->order_number,
            'type' => $this->type->value,
            'status' => $this->status->value,
            'is_final' => $this->status->isTerminal(),
            'customer_name' => $this->customer_name,
            'delivery_address' => $this->delivery_address,
            'table_number' => $this->table_number,
            'estimated_prep_mins' => $this->estimated_prep_mins,
            'totals' => [
                'subtotal' => (float) $this->subtotal,
                'tax' => (float) $this->tax,
                'delivery_fee' => (float) $this->delivery_fee,
                'total' => (float) $this->total,
            ],
            'timeline' => [
                'placed_at' => $this->created_at?->toIso8601String(),
                'preparing_started_at' => $this->preparing_started_at?->toIso8601String(),
                'ready_at' => $this->ready_at?->toIso8601String(),
                'dispatched_at' => $this->dispatched_at?->toIso8601String(),
                'delivered_at' => $this->delivered_at?->toIso8601String(),
                'cancelled_at' => $this->cancelled_at?->toIso8601String(),
            ],
            'branch' => [
                'name' => $this->branch->name,
                'address' => $this->branch->address,
                'phone' => $this->branch->phone,
            ],
            'items' => $this->items->map(fn (OrderItem $item): array => [
                'name' => $item->name,
                'quantity' => $item->quantity,
                'line_total' => (float) $item->line_total,
                'modifiers' => array_column($item->modifiers ?? [], 'option'),
                'notes' => $item->notes,
            ])->all(),
        ];
    }
}
