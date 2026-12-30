<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\InteractsWithWorkspaces;
use Tests\TestCase;

class AnalyticsTest extends TestCase
{
    use InteractsWithWorkspaces, RefreshDatabase;

    protected bool $seed = true;

    public function test_owner_gets_tenant_analytics(): void
    {
        $this->actingAsStaff('burger-lab', UserRole::Owner);

        $response = $this->getJson('/api/analytics/overview')
            ->assertOk()
            ->assertJsonPath('meta.scope', 'tenant')
            ->assertJsonPath('meta.currency', 'USD')
            ->assertJsonPath('summary.orders', 44)
            ->assertJsonPath('summary.cancelled_orders', 4)
            ->assertJsonPath('active_orders.total', 4)
            ->assertJsonPath('previous.orders', 36)
            ->assertJsonPath('saas', null)
            ->assertJsonCount(2, 'branches')
            ->assertJsonCount(24, 'peak_hours.hours')
            ->assertJsonStructure([
                'summary' => ['revenue', 'orders', 'average_order_value', 'cancellation_rate'],
                'branches' => [['branch_id', 'name', 'revenue', 'orders']],
                'prep_time' => ['average_prep_mins', 'average_queue_wait_mins', 'average_fulfilment_mins', 'sample_size'],
                'peak_hours' => ['peak_hour', 'hours' => [['hour', 'label', 'orders', 'revenue']]],
                'revenue_by_day' => [['date', 'orders', 'revenue']],
                'top_items' => [['name', 'quantity', 'revenue']],
            ]);

        $this->assertGreaterThan(0, $response->json('summary.revenue'));
        $this->assertGreaterThan(0, $response->json('prep_time.average_prep_mins'));
        $this->assertEqualsWithDelta(
            $response->json('summary.revenue'),
            collect($response->json('branches'))->sum('revenue'),
            0.01,
        );
    }

    public function test_super_admin_gets_platform_wide_saas_metrics(): void
    {
        $this->actingAsStaff('', UserRole::SuperAdmin);

        $this->getJson('/api/analytics/overview')
            ->assertOk()
            ->assertJsonPath('meta.scope', 'platform')
            ->assertJsonPath('summary.orders', 88)
            ->assertJsonPath('saas.tenants_total', 2)
            ->assertJsonPath('saas.by_plan', ['starter' => 1, 'pro' => 1])
            ->assertJsonPath('saas.mrr', 79)
            ->assertJsonCount(4, 'branches')
            ->assertJsonCount(2, 'saas.tenants')
            ->assertJsonPath('saas.tenants.0.primary_color', '#E63946');
    }

    public function test_days_parameter_is_validated_and_kitchen_is_forbidden(): void
    {
        $this->actingAsStaff('burger-lab', UserRole::Owner);
        $this->getJson('/api/analytics/overview?days=500')->assertUnprocessable();
        $this->getJson('/api/analytics/overview?days=1')->assertOk()->assertJsonPath('meta.days', 1);

        $this->actingAsStaff('burger-lab', UserRole::Kitchen);
        $this->getJson('/api/analytics/overview')->assertForbidden();
    }
}
