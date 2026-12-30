<?php

use App\Models\User;
use Illuminate\Support\Facades\Broadcast;

/*
| Private channel "private-tenant.{tenantId}.orders": staff of that tenant and
| super admins only. Auth endpoint: POST /api/broadcasting/auth (Bearer token).
*/
Broadcast::channel('tenant.{tenantId}.orders', function (User $user, int $tenantId): bool {
    return $user->isSuperAdmin() || (int) $user->tenant_id === $tenantId;
});
