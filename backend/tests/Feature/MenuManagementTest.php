<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\MenuItem;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\InteractsWithWorkspaces;
use Tests\TestCase;

class MenuManagementTest extends TestCase
{
    use InteractsWithWorkspaces, RefreshDatabase;

    protected bool $seed = true;

    public function test_owner_sees_the_full_menu_including_unavailable_items(): void
    {
        $item = $this->item('burger-lab', 'skinny-fries');
        $item->update(['is_available' => false]);
        $this->actingAsStaff('burger-lab', UserRole::Owner);

        $items = collect($this->getJson('/api/menu')->assertOk()->assertJsonCount(5, 'data')->json('data'))
            ->flatMap(fn (array $category): array => $category['items']);

        $this->assertCount(15, $items);
        $this->assertFalse($items->firstWhere('id', $item->id)['is_available']);

        $this->getJson('/api/storefront/burger-lab/menu')->assertOk();
        $storefrontItems = collect($this->getJson('/api/storefront/burger-lab/menu')->json('categories'))->flatMap(fn (array $c): array => $c['items']);
        $this->assertNull($storefrontItems->firstWhere('id', $item->id));
    }

    public function test_owner_can_86_an_item_and_adjust_price_and_prep_time(): void
    {
        $item = $this->item('burger-lab', 'skinny-fries');
        $this->actingAsStaff('burger-lab', UserRole::Owner);

        $this->patchJson("/api/menu-items/{$item->id}", ['is_available' => false, 'price' => 4.95, 'prep_time_mins' => 6])
            ->assertOk()
            ->assertJsonPath('data.is_available', false)
            ->assertJsonPath('data.price', 4.95)
            ->assertJsonPath('data.prep_time_mins', 6);

        $this->assertFalse($item->fresh()->is_available);
    }

    public function test_menu_updates_are_validated_scoped_and_owner_only(): void
    {
        $item = $this->item('burger-lab', 'skinny-fries');
        $foreign = $this->item('artisan-roasters', 'cappuccino');

        $this->actingAsStaff('burger-lab', UserRole::Owner);
        $this->patchJson("/api/menu-items/{$item->id}", [])->assertUnprocessable();
        $this->patchJson("/api/menu-items/{$item->id}", ['price' => -1])->assertUnprocessable();
        $this->patchJson("/api/menu-items/{$foreign->id}", ['is_available' => false])->assertNotFound();
        $this->assertTrue($foreign->fresh()->is_available);

        $this->actingAsStaff('burger-lab', UserRole::Kitchen);
        $this->patchJson("/api/menu-items/{$item->id}", ['is_available' => false])->assertForbidden();
        $this->getJson('/api/menu')->assertForbidden();
    }

    private function item(string $tenantSlug, string $slug): MenuItem
    {
        return MenuItem::withoutGlobalScopes()
            ->where('tenant_id', $this->tenant($tenantSlug)->id)
            ->where('slug', $slug)
            ->firstOrFail();
    }
}
