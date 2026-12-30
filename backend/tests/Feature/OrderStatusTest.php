<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Enums\OrderType;
use App\Enums\UserRole;
use App\Events\OrderStatusUpdated;
use App\Models\Order;
use App\Models\OrderStatusLog;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Tests\Concerns\InteractsWithWorkspaces;
use Tests\TestCase;

class OrderStatusTest extends TestCase
{
    use InteractsWithWorkspaces, RefreshDatabase;

    protected bool $seed = true;

    public function test_kitchen_starts_an_order_and_the_change_is_logged_and_broadcast(): void
    {
        Event::fake([OrderStatusUpdated::class]);
        $chef = $this->actingAsStaff('burger-lab', UserRole::Kitchen);
        $order = $this->orderFor('burger-lab', OrderStatus::Pending);

        $this->patchJson("/api/orders/{$order->id}/status", ['status' => 'preparing', 'note' => 'On the grill'])
            ->assertOk()
            ->assertJsonPath('data.status', 'preparing')
            ->assertJsonPath('data.status_logs.1.from', 'pending')
            ->assertJsonPath('data.status_logs.1.to', 'preparing');

        $order->refresh();
        $this->assertSame(OrderStatus::Preparing, $order->status);
        $this->assertNotNull($order->preparing_started_at);

        $this->assertDatabaseHas('order_status_logs', [
            'order_id' => $order->id,
            'tenant_id' => $order->tenant_id,
            'user_id' => $chef->id,
            'from_status' => 'pending',
            'to_status' => 'preparing',
            'note' => 'On the grill',
        ]);

        Event::assertDispatched(OrderStatusUpdated::class, function (OrderStatusUpdated $event) use ($order): bool {
            $channel = $event->broadcastOn()[0];

            return $event->order->is($order)
                && $event->previousStatus === OrderStatus::Pending
                && $channel instanceof PrivateChannel
                && $channel->name === "private-tenant.{$order->tenant_id}.orders"
                && $event->broadcastAs() === 'order.status-updated';
        });
    }

    public function test_invalid_transitions_are_rejected(): void
    {
        $this->actingAsStaff('burger-lab', UserRole::Owner);
        $order = $this->orderFor('burger-lab', OrderStatus::Pending);

        $this->patchJson("/api/orders/{$order->id}/status", ['status' => 'delivered'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('status');

        $this->patchJson("/api/orders/{$order->id}/status", ['status' => 'teleported'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('status');
    }

    public function test_kitchen_cannot_dispatch_and_riders_cannot_cook(): void
    {
        $ready = $this->readyDeliveryOrder();

        $this->actingAsStaff('burger-lab', UserRole::Kitchen);
        $this->patchJson("/api/orders/{$ready->id}/status", ['status' => 'dispatched'])->assertForbidden();

        $pending = $this->orderFor('burger-lab', OrderStatus::Pending);
        $this->actingAsStaff('burger-lab', UserRole::Rider);
        $this->patchJson("/api/orders/{$pending->id}/status", ['status' => 'preparing'])->assertForbidden();
    }

    public function test_rider_dispatch_assigns_the_rider_and_only_they_can_deliver(): void
    {
        $order = $this->readyDeliveryOrder();
        $rider = $this->actingAsStaff('burger-lab', UserRole::Rider);

        $this->patchJson("/api/orders/{$order->id}/status", ['status' => 'dispatched'])
            ->assertOk()
            ->assertJsonPath('data.status', 'dispatched')
            ->assertJsonPath('data.rider.id', $rider->id);

        $this->getJson('/api/rider/orders')
            ->assertOk()
            ->assertJsonPath('meta.assigned_count', 1)
            ->assertJsonPath('data.assigned.0.id', $order->id);

        $otherRider = $this->staffUser('burger-lab', UserRole::Rider)->replicate();
        $otherRider->email = 'rider2@burger-lab.example';
        $otherRider->save();

        $this->actingAs($otherRider, 'sanctum');
        $this->patchJson("/api/orders/{$order->id}/status", ['status' => 'delivered'])->assertForbidden();

        $this->actingAs($rider, 'sanctum');
        $this->patchJson("/api/orders/{$order->id}/status", ['status' => 'delivered'])->assertOk();

        $this->assertSame(5, OrderStatusLog::query()->where('order_id', $order->id)->count());
    }

    public function test_owner_dispatch_requires_a_rider_from_the_same_tenant(): void
    {
        $order = $this->readyDeliveryOrder();
        $this->actingAsStaff('burger-lab', UserRole::Owner);
        $foreignRider = $this->staffUser('artisan-roasters', UserRole::Rider);
        $ownRider = $this->staffUser('burger-lab', UserRole::Rider);

        $this->patchJson("/api/orders/{$order->id}/status", ['status' => 'dispatched'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('rider_id');

        $this->patchJson("/api/orders/{$order->id}/status", ['status' => 'dispatched', 'rider_id' => $foreignRider->id])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('rider_id');

        $this->patchJson("/api/orders/{$order->id}/status", ['status' => 'dispatched', 'rider_id' => $ownRider->id])
            ->assertOk()
            ->assertJsonPath('data.rider.id', $ownRider->id);
    }

    public function test_pickup_orders_cannot_be_dispatched(): void
    {
        $order = $this->orderFor('burger-lab', OrderStatus::Pending);
        $order->update(['type' => OrderType::Pickup, 'status' => OrderStatus::Ready, 'ready_at' => now()]);
        $this->actingAsStaff('burger-lab', UserRole::Kitchen);

        $this->patchJson("/api/orders/{$order->id}/status", ['status' => 'dispatched'])->assertUnprocessable();
        $this->patchJson("/api/orders/{$order->id}/status", ['status' => 'delivered'])->assertOk();
    }

    private function readyDeliveryOrder(): Order
    {
        $order = $this->orderFor('burger-lab', OrderStatus::Pending);
        $order->update([
            'type' => OrderType::Delivery,
            'delivery_address' => '1 Test St',
            'status' => OrderStatus::Ready,
            'preparing_started_at' => now()->subMinutes(10),
            'ready_at' => now(),
        ]);
        OrderStatusLog::query()->create(['tenant_id' => $order->tenant_id, 'order_id' => $order->id, 'from_status' => 'pending', 'to_status' => 'preparing']);
        OrderStatusLog::query()->create(['tenant_id' => $order->tenant_id, 'order_id' => $order->id, 'from_status' => 'preparing', 'to_status' => 'ready']);

        return $order;
    }
}
