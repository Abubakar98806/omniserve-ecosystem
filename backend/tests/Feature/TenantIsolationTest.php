<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Enums\UserRole;
use App\Models\Order;
use App\Support\TenantContext;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Concerns\InteractsWithWorkspaces;
use Tests\TestCase;

class TenantIsolationTest extends TestCase
{
    use InteractsWithWorkspaces, RefreshDatabase;

    protected bool $seed = true;

    public function test_staff_only_see_their_own_tenants_orders(): void
    {
        $this->actingAsStaff('burger-lab', UserRole::Kitchen);
        $tenantId = $this->tenant('burger-lab')->id;

        $orders = collect($this->getJson('/api/kds/orders')->assertOk()->json('data'))->flatten(1);

        $this->assertNotEmpty($orders);
        $this->assertSame([$tenantId], $orders->pluck('tenant_id')->unique()->values()->all());
    }

    public function test_another_tenants_order_resolves_to_not_found(): void
    {
        $this->actingAsStaff('burger-lab', UserRole::Owner);
        $foreignOrder = $this->orderFor('artisan-roasters', OrderStatus::Pending);

        $this->patchJson("/api/orders/{$foreignOrder->id}/status", ['status' => 'preparing'])
            ->assertNotFound()
            ->assertJsonPath('message', 'Resource not found.');

        $this->assertSame(OrderStatus::Pending, $foreignOrder->fresh()->status);
    }

    public function test_mismatched_tenant_header_is_forbidden(): void
    {
        $this->actingAsStaff('burger-lab', UserRole::Owner);

        $this->getJson('/api/kds/orders', ['X-Tenant-Slug' => 'artisan-roasters'])->assertForbidden();
        $this->getJson('/api/kds/orders', ['X-Tenant-Slug' => 'burger-lab'])->assertOk();
    }

    public function test_super_admin_bypasses_the_scope_or_selects_a_tenant_by_header(): void
    {
        $this->actingAsStaff('', UserRole::SuperAdmin);

        $all = collect($this->getJson('/api/kds/orders')->assertOk()->json('data'))->flatten(1);
        $this->assertCount(2, $all->pluck('tenant_id')->unique());

        $scoped = collect($this->getJson('/api/kds/orders', ['X-Tenant-Slug' => 'artisan-roasters'])->assertOk()->json('data'))->flatten(1);
        $this->assertSame([$this->tenant('artisan-roasters')->id], $scoped->pluck('tenant_id')->unique()->values()->all());
    }

    public function test_enforcing_context_without_a_tenant_fails_closed(): void
    {
        $context = app(TenantContext::class);
        $context->enforce();

        try {
            $this->assertSame(0, Order::query()->count());

            $tenant = $this->tenant('burger-lab');
            $context->set($tenant);
            $this->assertSame(DB::table('orders')->where('tenant_id', $tenant->id)->count(), Order::query()->count());

            $context->bypass();
            $this->assertSame(DB::table('orders')->count(), Order::query()->count());
        } finally {
            $context->clear();
            $context->enforce(false);
        }
    }

    public function test_creating_a_record_for_another_tenant_is_refused(): void
    {
        $context = app(TenantContext::class);
        $context->set($this->tenant('burger-lab'));

        try {
            $this->expectException(\LogicException::class);

            Order::factory()->create(['branch_id' => $this->tenant('artisan-roasters')->branches()->first()->id]);
        } finally {
            $context->clear();
        }
    }

    public function test_inactive_subscriptions_are_blocked(): void
    {
        $this->tenant('artisan-roasters')->update(['subscription_status' => 'cancelled']);

        $this->getJson('/api/storefront/artisan-roasters/menu')->assertStatus(402);

        $this->actingAsStaff('artisan-roasters', UserRole::Kitchen);
        $this->getJson('/api/kds/orders')->assertStatus(402);
    }
}
