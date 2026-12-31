<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Events\OrderCreated;
use App\Models\MenuItem;
use App\Models\Order;
use App\Models\OrderItem;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Tests\Concerns\InteractsWithWorkspaces;
use Tests\TestCase;

class StorefrontOrderTest extends TestCase
{
    use InteractsWithWorkspaces, RefreshDatabase;

    protected bool $seed = true;

    public function test_menu_lists_branding_branches_and_available_items(): void
    {
        $this->getJson('/api/storefront/burger-lab/menu')
            ->assertOk()
            ->assertJsonPath('tenant.slug', 'burger-lab')
            ->assertJsonCount(2, 'branches')
            ->assertJsonCount(5, 'categories')
            ->assertJsonStructure(['categories' => [['id', 'name', 'items' => [['id', 'name', 'price', 'image_url', 'modifiers', 'prep_time_mins']]]]]);

        $this->getJson('/api/storefront/unknown-tenant/menu')->assertNotFound();
    }

    public function test_the_menu_marks_the_dishes_ordered_most(): void
    {
        $tenant = $this->tenant('burger-lab');
        $branch = $tenant->branches()->first();
        OrderItem::query()->whereRelation('order', 'tenant_id', $tenant->id)->delete();

        $sales = ['skinny-fries' => [30, OrderStatus::Delivered], 'lab-power-bowl' => [12, OrderStatus::Pending], 'hot-honey-wings-8-pc' => [9, OrderStatus::Delivered], 'triple-cheese-melt' => [50, OrderStatus::Cancelled]];

        foreach ($sales as $slug => [$quantity, $status]) {
            $item = $this->menuItem('burger-lab', $slug);
            Order::factory()->status($status)->create(['branch_id' => $branch->id])->items()->create([
                'menu_item_id' => $item->id, 'name' => $item->name, 'unit_price' => 1, 'quantity' => $quantity, 'line_total' => $quantity,
            ]);
        }

        $this->getJson('/api/storefront/burger-lab/menu')
            ->assertOk()
            ->assertJsonPath('popular_item_ids', [$this->menuItem('burger-lab', 'skinny-fries')->id, $this->menuItem('burger-lab', 'lab-power-bowl')->id]);
    }

    public function test_checkout_prices_the_order_on_the_server_and_broadcasts_it(): void
    {
        Event::fake([OrderCreated::class]);
        $tenant = $this->tenant('burger-lab');
        $burger = $this->menuItem('burger-lab', 'lab-classic-smash');
        $fries = $this->menuItem('burger-lab', 'skinny-fries');

        $response = $this->postJson('/api/storefront/burger-lab/orders', [
            'branch_id' => $tenant->branches()->first()->id,
            'type' => 'delivery',
            'customer_name' => 'Jamie Doe',
            'customer_phone' => '+1 917 555 0199',
            'delivery_address' => '12 Grand St, Brooklyn',
            'items' => [
                ['menu_item_id' => $burger->id, 'quantity' => 2, 'modifiers' => [
                    ['group' => 'Patty', 'option' => 'Extra patty'],
                    ['group' => 'Extras', 'option' => 'Smoked bacon'],
                ]],
                ['menu_item_id' => $fries->id, 'quantity' => 1, 'modifiers' => [['group' => 'Size', 'option' => 'Large']]],
            ],
        ]);

        // (11.50 + 3.50 + 1.50) x 2 + (4.50 + 2.00) = 39.50; tax 8.88% = 3.51; delivery 3.99.
        $response->assertCreated()
            ->assertJsonPath('data.status', 'pending')
            ->assertJsonPath('data.totals.subtotal', 39.5)
            ->assertJsonPath('data.totals.tax', 3.51)
            ->assertJsonPath('data.totals.delivery_fee', 3.99)
            ->assertJsonPath('data.totals.total', 47)
            ->assertJsonPath('data.items.0.unit_price', 16.5)
            ->assertJsonCount(2, 'data.items');

        $order = Order::withoutGlobalScopes()->findOrFail($response->json('data.id'));
        $this->assertSame($tenant->id, $order->tenant_id);
        $this->assertStringStartsWith('BL-', $order->order_number);
        $this->assertDatabaseHas('order_status_logs', ['order_id' => $order->id, 'from_status' => null, 'to_status' => 'pending']);

        Event::assertDispatched(OrderCreated::class, fn (OrderCreated $event): bool => $event->order->is($order)
            && $event->broadcastOn()[0]->name === "private-tenant.{$tenant->id}.orders"
            && $event->broadcastAs() === 'order.created');
    }

    public function test_checkout_rejects_items_and_branches_of_other_tenants(): void
    {
        $tenant = $this->tenant('burger-lab');
        $foreignItem = $this->menuItem('artisan-roasters', 'cappuccino');
        $foreignBranch = $this->tenant('artisan-roasters')->branches()->first();

        $this->postJson('/api/storefront/burger-lab/orders', $this->pickupPayload($tenant->branches()->first()->id, $foreignItem->id))
            ->assertUnprocessable()
            ->assertJsonValidationErrors('items.0.menu_item_id');

        $fries = $this->menuItem('burger-lab', 'beer-battered-onion-rings');
        $this->postJson('/api/storefront/burger-lab/orders', $this->pickupPayload($foreignBranch->id, $fries->id))
            ->assertUnprocessable()
            ->assertJsonValidationErrors('branch_id');
    }

    public function test_checkout_validates_modifiers_and_delivery_details(): void
    {
        $branchId = $this->tenant('burger-lab')->branches()->first()->id;
        $burger = $this->menuItem('burger-lab', 'lab-classic-smash');

        $this->postJson('/api/storefront/burger-lab/orders', $this->pickupPayload($branchId, $burger->id))
            ->assertUnprocessable()
            ->assertJsonValidationErrors('items.0.modifiers');

        $this->postJson('/api/storefront/burger-lab/orders', $this->pickupPayload($branchId, $burger->id, [
            ['group' => 'Patty', 'option' => 'Quadruple'],
        ]))->assertUnprocessable()->assertJsonValidationErrors('items.0.modifiers');

        $this->postJson('/api/storefront/burger-lab/orders', [
            ...$this->pickupPayload($branchId, $this->menuItem('burger-lab', 'beer-battered-onion-rings')->id),
            'type' => 'delivery',
        ])->assertUnprocessable()->assertJsonValidationErrors(['delivery_address', 'customer_phone']);
    }

    public function test_unavailable_items_cannot_be_ordered(): void
    {
        $rings = $this->menuItem('burger-lab', 'beer-battered-onion-rings');
        $rings->update(['is_available' => false]);

        $this->postJson('/api/storefront/burger-lab/orders', $this->pickupPayload($this->tenant('burger-lab')->branches()->first()->id, $rings->id))
            ->assertUnprocessable()
            ->assertJsonValidationErrors('items.0.menu_item_id');
    }

    private function menuItem(string $tenantSlug, string $slug): MenuItem
    {
        return MenuItem::withoutGlobalScopes()
            ->where('tenant_id', $this->tenant($tenantSlug)->id)
            ->where('slug', $slug)
            ->firstOrFail();
    }

    /**
     * @param  list<array{group: string, option: string}>  $modifiers
     * @return array<string, mixed>
     */
    private function pickupPayload(int $branchId, int $menuItemId, array $modifiers = []): array
    {
        return [
            'branch_id' => $branchId,
            'type' => 'pickup',
            'customer_name' => 'Pat Pickup',
            'items' => [['menu_item_id' => $menuItemId, 'quantity' => 1, 'modifiers' => $modifiers]],
        ];
    }
}
