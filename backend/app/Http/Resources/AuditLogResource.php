<?php

namespace App\Http\Resources;

use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin AuditLog
 */
class AuditLogResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'event' => $this->event,
            'actor_id' => $this->actor_id,
            'actor' => $this->person($this->actor),
            'impersonator_id' => $this->impersonator_id,
            'impersonator' => $this->person($this->impersonator),
            'tenant' => $this->tenant ? ['id' => $this->tenant->id, 'name' => $this->tenant->name] : null,
            'metadata' => $this->metadata,
            'ip_address' => $this->ip_address,
            'at' => $this->created_at?->toIso8601String(),
        ];
    }

    /**
     * @return array{id: int, name: string, role: string}|null
     */
    private function person(?User $user): ?array
    {
        return $user ? ['id' => $user->id, 'name' => $user->name, 'role' => $user->role->value] : null;
    }
}
