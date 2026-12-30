<?php

namespace Tests\Concerns;

use App\Enums\OrderStatus;
use App\Enums\UserRole;
use App\Models\Order;
use App\Models\Tenant;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

/**
 * Helpers for tests that run against the seeded workspaces.
 */
trait InteractsWithWorkspaces
{
    protected function tenant(string $slug): Tenant
    {
        return Tenant::query()->where('slug', $slug)->firstOrFail();
    }

    protected function staffUser(string $slug, UserRole $role): User
    {
        return User::query()
            ->where('role', $role)
            ->when($role !== UserRole::SuperAdmin, fn ($query) => $query->where('tenant_id', $this->tenant($slug)->id))
            ->firstOrFail();
    }

    protected function actingAsStaff(string $slug, UserRole $role): User
    {
        $user = $this->staffUser($slug, $role);

        Sanctum::actingAs($user, [$role->value]);

        return $user;
    }

    /**
     * Authenticate the next request with a real bearer token instead of a guard cached by the previous one.
     */
    protected function usingToken(string $token): static
    {
        $this->app['auth']->forgetGuards();

        return $this->withToken($token);
    }

    protected function signIn(string $email, string $password = 'password'): string
    {
        return $this->postJson('/api/login', ['email' => $email, 'password' => $password])->assertOk()->json('token');
    }

    protected function orderFor(string $slug, OrderStatus $status): Order
    {
        return Order::withoutGlobalScopes()
            ->where('tenant_id', $this->tenant($slug)->id)
            ->where('status', $status)
            ->orderBy('id')
            ->firstOrFail();
    }
}
