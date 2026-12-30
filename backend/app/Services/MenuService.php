<?php

namespace App\Services;

use App\Models\Category;
use App\Models\MenuItem;
use App\Models\User;
use App\Repositories\Contracts\CategoryRepositoryInterface;
use App\Repositories\Contracts\MenuItemRepositoryInterface;
use App\Support\TenantContext;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Str;

class MenuService
{
    public function __construct(
        private CategoryRepositoryInterface $categories,
        private MenuItemRepositoryInterface $menuItems,
        private TenantContext $context,
        private AuditService $audit,
    ) {}

    /**
     * The full menu for staff, including items that are switched off.
     *
     * @return Collection<int, Category>
     */
    public function forStaff(): Collection
    {
        return $this->categories->allWithItems();
    }

    /**
     * The menu customers can order from.
     *
     * @return Collection<int, Category>
     */
    public function forCustomers(): Collection
    {
        return $this->categories->allWithAvailableItems();
    }

    /**
     * Adds an item at the end of its category.
     *
     * @param  array{category_id: int, name: string, description?: string|null, price: float|int|string, prep_time_mins: int, image_url?: string|null}  $data
     */
    public function addItem(array $data, User $actor): MenuItem
    {
        $menuItem = $this->menuItems->create([
            ...$data,
            'slug' => $this->uniqueSlug($data['name']),
            'is_available' => true,
            'sort_order' => $this->menuItems->countInCategory($data['category_id']),
        ]);

        $this->audit->record('menu-item.created', $actor, ['item' => $menuItem->name], tenantId: $this->context->id());

        return $menuItem;
    }

    /**
     * Toggles availability ("86" an item) or adjusts its price or prep time.
     *
     * @param  array{is_available?: bool, price?: float|int|string, prep_time_mins?: int}  $changes
     */
    public function updateItem(MenuItem $menuItem, array $changes, User $actor): MenuItem
    {
        $this->menuItems->update($menuItem, $changes);

        $this->audit->record('menu-item.updated', $actor, ['item' => $menuItem->name, 'changes' => $changes], tenantId: $menuItem->tenant_id);

        return $menuItem;
    }

    private function uniqueSlug(string $name): string
    {
        $slug = $base = Str::slug($name) ?: 'item';

        for ($suffix = 2; $this->menuItems->slugExists($slug); $suffix++) {
            $slug = "{$base}-{$suffix}";
        }

        return $slug;
    }
}
