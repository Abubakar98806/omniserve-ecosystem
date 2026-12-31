<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\MenuItem;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Concerns\InteractsWithWorkspaces;
use Tests\TestCase;

class RequestValidationTest extends TestCase
{
    use InteractsWithWorkspaces, RefreshDatabase;

    protected bool $seed = true;

    /**
     * @return array<string, array{string, string}>
     */
    public static function invalidFilters(): array
    {
        return [
            'analytics period' => ['/api/analytics/overview?days=91', 'days'],
            'analytics branch' => ['/api/analytics/overview?branch_id=abc', 'branch_id'],
            'kitchen branch' => ['/api/kds/orders?branch_id=abc', 'branch_id'],
            'order status' => ['/api/orders?status=lost', 'status'],
            'order page size' => ['/api/orders?per_page=101', 'per_page'],
            'export status' => ['/api/orders/export?status=lost', 'status'],
            'audit log page size' => ['/api/admin/audit-logs?per_page=0', 'per_page'],
        ];
    }

    #[DataProvider('invalidFilters')]
    public function test_invalid_list_filters_are_refused(string $url, string $field): void
    {
        $this->actingAsStaff('burger-lab', UserRole::SuperAdmin);

        $this->getJson($url)->assertUnprocessable()->assertJsonValidationErrorFor($field);
    }

    public function test_a_menu_item_update_has_to_change_something(): void
    {
        $this->actingAsStaff('burger-lab', UserRole::Owner);
        $menuItem = MenuItem::query()->where('tenant_id', $this->tenant('burger-lab')->id)->firstOrFail();

        $this->patchJson("/api/menu-items/{$menuItem->id}", ['name' => 'Not editable here'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['is_available' => 'Send at least one of']);
    }

    public function test_a_super_admin_has_to_pick_a_workspace_before_seeing_its_team(): void
    {
        $this->actingAsStaff('burger-lab', UserRole::SuperAdmin);

        $this->getJson('/api/team')->assertUnprocessable()->assertJsonPath('message', 'Select a workspace first.');
        $this->getJson('/api/team', ['X-Tenant-Slug' => 'burger-lab'])->assertOk()->assertJsonCount(3, 'data');
    }

    public function test_a_super_admin_has_to_pick_a_workspace_before_changing_its_settings(): void
    {
        $this->actingAsStaff('burger-lab', UserRole::SuperAdmin);

        $this->patchJson('/api/workspace', ['name' => 'Renamed'])
            ->assertUnprocessable()
            ->assertJsonPath('message', 'Select a workspace first.');

        $this->patchJson('/api/workspace', ['name' => 'Renamed'], ['X-Tenant-Slug' => 'burger-lab'])
            ->assertOk()
            ->assertJsonPath('data.name', 'Renamed');
    }
}
