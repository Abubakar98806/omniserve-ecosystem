<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Enums\OrderType;
use App\Enums\UserRole;
use App\Models\Order;
use App\Models\OrderStatusLog;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\InteractsWithWorkspaces;
use Tests\TestCase;

class RiderOrdersTest extends TestCase
{
    use InteractsWithWorkspaces, RefreshDatabase;

    protected bool $seed = true;

    public function test_rider_queue_includes_branch_address_and_the_audit_trail_without_ip_addresses(): void
    {
        $order = $this->readyDeliveryOrder();
        $this->actingAsStaff('burger-lab', UserRole::Rider);

        $response = $this->getJson('/api/rider/orders')->assertOk();

        $job = collect($response->json('data.available'))->firstWhere('id', $order->id);

        $this->assertNotNull($job);
        $this->assertSame($order->branch->address, $job['branch']['address']);
        $this->assertSame(['preparing', 'ready'], collect($job['status_logs'])->pluck('to')->all());
        $this->assertSame($this->staffUser('burger-lab', UserRole::Kitchen)->name, $job['status_logs'][1]['user']['name']);
        $this->assertSame('kitchen', $job['status_logs'][1]['user']['role']);
        $this->assertNull($job['status_logs'][1]['ip_address']);
    }

    public function test_dispatched_orders_show_the_rider_as_the_actor(): void
    {
        $order = $this->readyDeliveryOrder();
        $rider = $this->actingAsStaff('burger-lab', UserRole::Rider);

        $this->patchJson("/api/orders/{$order->id}/status", ['status' => 'dispatched'])->assertOk();

        $log = collect($this->getJson('/api/rider/orders')->assertOk()->json('data.assigned'))->firstWhere('id', $order->id)['status_logs'][2];

        $this->assertSame('dispatched', $log['to']);
        $this->assertSame($rider->id, $log['user']['id']);
        $this->assertSame('rider', $log['user']['role']);
        $this->assertNull($log['ip_address']);
    }

    public function test_delivered_today_starts_at_midnight_where_the_restaurant_is(): void
    {
        // 21:00 on 14 January in New York, which is already 15 January in UTC.
        $this->travelTo('2027-01-15 02:00:00');
        $rider = $this->actingAsStaff('burger-lab', UserRole::Rider);
        $branch = $this->tenant('burger-lab')->branches()->first();

        foreach (['2027-01-14 04:30:00', '2027-01-14 05:30:00', '2027-01-15 01:00:00'] as $deliveredAt) {
            Order::factory()->delivery()->status(OrderStatus::Delivered)->create(['branch_id' => $branch->id, 'rider_id' => $rider->id, 'delivered_at' => $deliveredAt]);
        }

        $this->getJson('/api/rider/orders')->assertOk()->assertJsonPath('meta.delivered_today', 2);
    }

    private function readyDeliveryOrder(): Order
    {
        $order = $this->orderFor('burger-lab', OrderStatus::Pending);
        $kitchen = $this->staffUser('burger-lab', UserRole::Kitchen);

        $order->update([
            'type' => OrderType::Delivery,
            'delivery_address' => '1 Test St',
            'status' => OrderStatus::Ready,
            'preparing_started_at' => now()->subMinutes(10),
            'ready_at' => now(),
            'rider_id' => null,
        ]);
        OrderStatusLog::query()->where('order_id', $order->id)->delete();
        OrderStatusLog::query()->create(['tenant_id' => $order->tenant_id, 'order_id' => $order->id, 'from_status' => 'pending', 'to_status' => 'preparing', 'user_id' => $kitchen->id, 'ip_address' => '10.20.0.21']);
        OrderStatusLog::query()->create(['tenant_id' => $order->tenant_id, 'order_id' => $order->id, 'from_status' => 'preparing', 'to_status' => 'ready', 'user_id' => $kitchen->id, 'ip_address' => '10.20.0.21']);

        return $order;
    }
}
