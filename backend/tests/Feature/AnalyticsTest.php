<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Enums\UserRole;
use App\Models\Branch;
use App\Models\Order;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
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
            ->assertJsonPath('active_orders.total', 9)
            ->assertJsonCount(7, 'revenue_by_day')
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
        $this->assertGreaterThan(0, $response->json('previous.revenue'));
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
            ->assertJsonPath('saas.tenants_total', 2)
            ->assertJsonPath('saas.by_plan', ['starter' => 1, 'pro' => 1])
            ->assertJsonPath('saas.mrr', 79)
            ->assertJsonCount(4, 'branches')
            ->assertJsonCount(2, 'saas.tenants')
            ->assertJsonPath('saas.tenants.0.primary_color', '#E63946');
    }

    public function test_the_window_is_whole_local_days_compared_up_to_the_same_time_of_day(): void
    {
        // Friday 15 January 2027, 21:00 in New York; already Saturday in UTC.
        $this->travelTo('2027-01-16 02:00:00');
        $this->actingAsStaff('burger-lab', UserRole::Owner);
        $branch = $this->tenant('burger-lab')->branches()->first();

        // Local time => total. The window opens on Saturday 9 January at midnight.
        $placed = [
            '2027-01-15 20:30' => 10,
            '2027-01-15 00:05' => 20,
            '2027-01-09 00:01' => 40,
            '2027-01-08 23:59' => 1000, // the week before, but later in the day than now
            '2027-01-08 20:00' => 5,
            '2027-01-02 00:01' => 7,
            '2027-01-01 23:59' => 2000, // two weeks before
        ];

        foreach ($placed as $localTime => $total) {
            $this->placeOrder($branch, $localTime, $total);
        }

        $response = $this->getJson('/api/analytics/overview?days=7')
            ->assertOk()
            ->assertJsonPath('summary.revenue', 70)
            ->assertJsonPath('summary.orders', 3)
            ->assertJsonPath('previous.revenue', 12)
            ->assertJsonPath('previous.orders', 2)
            ->assertJsonCount(7, 'revenue_by_day')
            ->assertJsonPath('revenue_by_day.0', ['date' => '2027-01-09', 'orders' => 1, 'revenue' => 40, 'previous_revenue' => 7])
            ->assertJsonPath('revenue_by_day.6', ['date' => '2027-01-15', 'orders' => 2, 'revenue' => 30, 'previous_revenue' => 1005]);

        $this->assertEquals($response->json('summary.revenue'), array_sum(array_column($response->json('revenue_by_day'), 'revenue')));

        $this->getJson('/api/analytics/overview?days=1')
            ->assertJsonPath('summary.revenue', 30)
            ->assertJsonPath('previous.orders', 0)
            ->assertJsonCount(1, 'revenue_by_day');
    }

    public function test_days_parameter_is_validated_and_kitchen_is_forbidden(): void
    {
        $this->actingAsStaff('burger-lab', UserRole::Owner);
        $this->getJson('/api/analytics/overview?days=500')->assertUnprocessable();
        $this->getJson('/api/analytics/overview?days=1')->assertOk()->assertJsonPath('meta.days', 1);

        $this->actingAsStaff('burger-lab', UserRole::Kitchen);
        $this->getJson('/api/analytics/overview')->assertForbidden();
    }

    private function placeOrder(Branch $branch, string $localTime, float $total): void
    {
        $placedAt = Carbon::parse($localTime, 'America/New_York')->utc();

        Order::factory()->status(OrderStatus::Delivered)->create([
            'branch_id' => $branch->id,
            'subtotal' => $total,
            'total' => $total,
            'created_at' => $placedAt,
            'delivered_at' => $placedAt,
        ]);
    }
}
