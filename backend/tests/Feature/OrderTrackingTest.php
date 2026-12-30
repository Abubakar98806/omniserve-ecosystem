<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\MenuItem;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\Concerns\InteractsWithWorkspaces;
use Tests\TestCase;

class OrderTrackingTest extends TestCase
{
    use InteractsWithWorkspaces, RefreshDatabase;

    protected bool $seed = true;

    public function test_a_customer_follows_their_own_order_with_its_token(): void
    {
        $placed = $this->placeOrder();
        $token = $placed['tracking']['token'];

        $this->getJson("/api/storefront/burger-lab/track/{$token}")
            ->assertOk()
            ->assertJsonPath('data.order_number', $placed['data']['order_number'])
            ->assertJsonPath('data.status', 'pending')
            ->assertJsonPath('data.is_final', false)
            ->assertJsonPath('data.totals.total', $placed['data']['totals']['total'])
            ->assertJsonPath('data.items.0.name', 'Beer-Battered Onion Rings');

        $this->actingAsStaff('burger-lab', UserRole::Kitchen);
        $this->patchJson("/api/orders/{$placed['data']['id']}/status", ['status' => 'preparing'])
            ->assertOk()
            ->assertJsonMissingPath('data.tracking_token');

        $this->getJson("/api/storefront/burger-lab/track/{$token}")->assertJsonPath('data.status', 'preparing');
    }

    public function test_tracking_shows_nothing_internal(): void
    {
        $order = $this->getJson('/api/storefront/burger-lab/track/'.$this->placeOrder()['tracking']['token'])->json('data');

        foreach (['id', 'tenant_id', 'status_logs', 'rider', 'customer', 'tracking_token'] as $key) {
            $this->assertArrayNotHasKey($key, $order);
        }
    }

    public function test_guesses_order_numbers_and_other_stores_find_nothing(): void
    {
        $placed = $this->placeOrder();

        $this->getJson('/api/storefront/burger-lab/track/'.Str::random(40))->assertNotFound();
        $this->getJson("/api/storefront/burger-lab/track/{$placed['data']['order_number']}")->assertNotFound();
        $this->getJson("/api/storefront/burger-lab/track/{$placed['data']['id']}")->assertNotFound();
        $this->getJson("/api/storefront/artisan-roasters/track/{$placed['tracking']['token']}")->assertNotFound();
    }

    /**
     * @return array<string, mixed>
     */
    private function placeOrder(): array
    {
        $tenant = $this->tenant('burger-lab');
        $rings = MenuItem::withoutGlobalScopes()->where('tenant_id', $tenant->id)->where('slug', 'beer-battered-onion-rings')->firstOrFail();

        return $this->postJson('/api/storefront/burger-lab/orders', [
            'branch_id' => $tenant->branches()->first()->id,
            'type' => 'pickup',
            'customer_name' => 'Jamie Doe',
            'items' => [['menu_item_id' => $rings->id, 'quantity' => 1]],
        ])->assertCreated()->json();
    }
}
