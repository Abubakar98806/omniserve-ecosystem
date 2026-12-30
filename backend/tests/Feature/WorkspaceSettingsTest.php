<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\Category;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\InteractsWithWorkspaces;
use Tests\TestCase;

class WorkspaceSettingsTest extends TestCase
{
    use InteractsWithWorkspaces, RefreshDatabase;

    protected bool $seed = true;

    public function test_owner_updates_workspace_and_branch_details(): void
    {
        $this->actingAsStaff('burger-lab', UserRole::Owner);
        $branch = $this->tenant('burger-lab')->branches()->first();

        $this->patchJson('/api/workspace', ['name' => 'Burger Lab NYC', 'primary_color' => '#112233', 'tax_rate' => 9.25, 'plan' => 'starter'])
            ->assertOk()
            ->assertJsonPath('data.name', 'Burger Lab NYC')
            ->assertJsonPath('data.tax_rate', 9.25)
            ->assertJsonPath('data.plan', 'pro');

        $this->patchJson("/api/branches/{$branch->id}", ['address' => '1 New St', 'is_active' => false])
            ->assertOk()
            ->assertJsonPath('data.address', '1 New St');

        $this->getJson('/api/storefront/burger-lab/menu')->assertJsonCount(1, 'branches');
    }

    public function test_settings_are_validated_scoped_and_owner_only(): void
    {
        $foreignBranch = $this->tenant('artisan-roasters')->branches()->first();

        $this->actingAsStaff('burger-lab', UserRole::Owner);
        $this->patchJson('/api/workspace', ['primary_color' => 'red', 'tax_rate' => 101, 'timezone' => 'Mars/Base'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['primary_color', 'tax_rate', 'timezone']);
        $this->patchJson("/api/branches/{$foreignBranch->id}", ['name' => 'Taken'])->assertNotFound();

        foreach ([UserRole::Kitchen, UserRole::Rider] as $role) {
            $this->actingAsStaff('burger-lab', $role);
            $this->patchJson('/api/workspace', ['name' => 'Taken'])->assertForbidden();
            $this->postJson('/api/menu-items', [])->assertForbidden();
        }
    }

    public function test_owner_adds_a_menu_item_that_goes_live_on_the_storefront(): void
    {
        $this->actingAsStaff('burger-lab', UserRole::Owner);
        $category = $this->category('burger-lab');
        $item = ['category_id' => $category->id, 'name' => 'Skinny Fries', 'price' => 5.25, 'prep_time_mins' => 6];

        $this->postJson('/api/menu-items', $item)
            ->assertCreated()
            ->assertJsonPath('data.slug', 'skinny-fries-2')
            ->assertJsonPath('data.is_available', true);

        $names = collect($this->getJson('/api/storefront/burger-lab/menu')->json('categories.0.items'))->pluck('name');
        $this->assertTrue($names->contains('Skinny Fries'));

        $this->postJson('/api/menu-items', [...$item, 'category_id' => $this->category('artisan-roasters')->id])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('category_id');
    }

    private function category(string $slug): Category
    {
        return Category::withoutGlobalScopes()->where('tenant_id', $this->tenant($slug)->id)->orderBy('sort_order')->firstOrFail();
    }
}
