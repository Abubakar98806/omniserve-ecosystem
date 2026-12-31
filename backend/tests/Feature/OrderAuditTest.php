<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Enums\UserRole;
use App\Models\Order;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\InteractsWithWorkspaces;
use Tests\TestCase;

class OrderAuditTest extends TestCase
{
    use InteractsWithWorkspaces, RefreshDatabase;

    protected bool $seed = true;

    public function test_owner_lists_recent_orders_newest_first(): void
    {
        $this->actingAsStaff('burger-lab', UserRole::Owner);

        $response = $this->getJson('/api/orders?per_page=10')
            ->assertOk()
            ->assertJsonCount(10, 'data')
            ->assertJsonPath('meta.total', $this->countOrders('burger-lab'))
            ->assertJsonStructure(['data' => [['id', 'order_number', 'status', 'totals', 'branch', 'items']], 'links', 'meta']);

        $placed = collect($response->json('data'))->pluck('timeline.placed_at');
        $this->assertSame($placed->sortDesc()->values()->all(), $placed->all());
    }

    public function test_orders_can_be_filtered_and_searched(): void
    {
        $this->actingAsStaff('burger-lab', UserRole::Owner);
        $order = $this->orderFor('burger-lab', OrderStatus::Cancelled);

        $this->getJson('/api/orders?status=cancelled')
            ->assertOk()
            ->assertJsonPath('meta.total', $this->countOrders('burger-lab', OrderStatus::Cancelled));

        $this->getJson('/api/orders?search='.$order->order_number)
            ->assertOk()
            ->assertJsonPath('data.0.id', $order->id);
    }

    public function test_order_detail_includes_the_full_audit_trail_with_users_and_ips(): void
    {
        $this->actingAsStaff('burger-lab', UserRole::Owner);
        $order = $this->orderFor('burger-lab', OrderStatus::Delivered);

        $this->getJson("/api/orders/{$order->id}")
            ->assertOk()
            ->assertJsonPath('data.id', $order->id)
            ->assertJsonPath('data.status_logs.0.to', 'pending')
            ->assertJsonPath('data.status_logs.0.user', null)
            ->assertJsonPath('data.status_logs.1.to', 'preparing')
            ->assertJsonPath('data.status_logs.1.user.role', 'kitchen')
            ->assertJsonStructure(['data' => ['status_logs' => [['id', 'from', 'to', 'user', 'ip_address', 'note', 'at']]]]);

        $this->assertNotNull($this->getJson("/api/orders/{$order->id}")->json('data.status_logs.1.ip_address'));
    }

    public function test_kitchen_sees_audit_users_but_not_ip_addresses(): void
    {
        $this->actingAsStaff('burger-lab', UserRole::Kitchen);
        $order = $this->orderFor('burger-lab', OrderStatus::Pending);

        $this->patchJson("/api/orders/{$order->id}/status", ['status' => 'preparing'])
            ->assertOk()
            ->assertJsonPath('data.status_logs.1.user.role', 'kitchen')
            ->assertJsonPath('data.status_logs.1.ip_address', null);
    }

    public function test_order_log_is_tenant_scoped_and_owner_only(): void
    {
        $this->actingAsStaff('burger-lab', UserRole::Owner);
        $foreign = $this->orderFor('artisan-roasters', OrderStatus::Delivered);
        $this->getJson("/api/orders/{$foreign->id}")->assertNotFound();
        $this->assertSame(
            [$this->tenant('burger-lab')->id],
            collect($this->getJson('/api/orders?per_page=100')->json('data'))->pluck('tenant_id')->unique()->values()->all(),
        );

        $this->actingAsStaff('burger-lab', UserRole::Kitchen);
        $this->getJson('/api/orders')->assertForbidden();
    }

    private function countOrders(string $slug, ?OrderStatus $status = null): int
    {
        return Order::withoutGlobalScopes()
            ->where('tenant_id', $this->tenant($slug)->id)
            ->when($status, fn ($query) => $query->where('status', $status))
            ->count();
    }
}
