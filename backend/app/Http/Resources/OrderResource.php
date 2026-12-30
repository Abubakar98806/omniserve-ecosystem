<?php

namespace App\Http\Resources;

use App\Enums\UserRole;
use App\Models\Order;
use App\Models\OrderStatusLog;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Order
 */
class OrderResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $now = now();
        $stageElapsed = $this->stageElapsedSeconds($now);
        $targetSeconds = $this->estimated_prep_mins * 60;
        $canSeeSecurityDetails = $this->canSeeSecurityDetails($request);

        return [
            'id' => $this->id,
            'tenant_id' => $this->tenant_id,
            'order_number' => $this->order_number,
            'type' => $this->type->value,
            'status' => $this->status->value,
            'customer' => [
                'name' => $this->customer_name,
                'phone' => $this->customer_phone,
                'email' => $this->customer_email,
            ],
            'delivery_address' => $this->delivery_address,
            'table_number' => $this->table_number,
            'notes' => $this->notes,
            'totals' => [
                'subtotal' => (float) $this->subtotal,
                'tax' => (float) $this->tax,
                'delivery_fee' => (float) $this->delivery_fee,
                'total' => (float) $this->total,
            ],
            'estimated_prep_mins' => $this->estimated_prep_mins,
            'timer' => [
                'stage_elapsed_seconds' => $stageElapsed,
                'total_elapsed_seconds' => $this->totalElapsedSeconds($now),
                'target_seconds' => $targetSeconds,
                'is_late' => $this->status->isTerminal()
                    ? false
                    : $stageElapsed > $targetSeconds * config('omniserve.kds.late_factor'),
            ],
            'timeline' => [
                'placed_at' => $this->created_at?->toIso8601String(),
                'preparing_started_at' => $this->preparing_started_at?->toIso8601String(),
                'ready_at' => $this->ready_at?->toIso8601String(),
                'dispatched_at' => $this->dispatched_at?->toIso8601String(),
                'delivered_at' => $this->delivered_at?->toIso8601String(),
                'cancelled_at' => $this->cancelled_at?->toIso8601String(),
            ],
            'branch' => $this->whenLoaded('branch', fn (): array => [
                'id' => $this->branch->id,
                'name' => $this->branch->name,
                'address' => $this->branch->address,
                'phone' => $this->branch->phone,
            ]),
            'rider' => $this->whenLoaded('rider', fn (): ?array => $this->rider ? [
                'id' => $this->rider->id,
                'name' => $this->rider->name,
                'phone' => $this->rider->phone,
            ] : null),
            'items' => OrderItemResource::collection($this->whenLoaded('items')),
            'status_logs' => $this->whenLoaded('statusLogs', fn () => $this->statusLogs->map(fn (OrderStatusLog $log): array => [
                'id' => $log->id,
                'from' => $log->from_status?->value,
                'to' => $log->to_status->value,
                'user_id' => $log->user_id,
                'user' => $log->relationLoaded('user') && $log->user ? [
                    'id' => $log->user->id,
                    'name' => $log->user->name,
                    'role' => $log->user->role->value,
                ] : null,
                'impersonator' => $canSeeSecurityDetails && $log->relationLoaded('impersonator') && $log->impersonator ? [
                    'id' => $log->impersonator->id,
                    'name' => $log->impersonator->name,
                ] : null,
                'ip_address' => $canSeeSecurityDetails ? $log->ip_address : null,
                'note' => $log->note,
                'at' => $log->created_at?->toIso8601String(),
            ])),
        ];
    }

    /**
     * IP addresses and impersonators in the audit trail are for owners and super admins only.
     */
    private function canSeeSecurityDetails(Request $request): bool
    {
        $user = $request->user();

        return $user instanceof User && $user->hasRole(UserRole::Owner, UserRole::SuperAdmin);
    }
}
