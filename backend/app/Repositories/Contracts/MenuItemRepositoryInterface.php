<?php

namespace App\Repositories\Contracts;

use App\Models\MenuItem;
use Illuminate\Database\Eloquent\Collection;

/**
 * Menu items of the current tenant.
 */
interface MenuItemRepositoryInterface
{
    /**
     * The items with these ids that can be ordered, keyed by id.
     *
     * @param  array<int, int>  $ids
     * @return Collection<int, MenuItem>
     */
    public function availableByIds(array $ids): Collection;

    public function slugExists(string $slug): bool;

    public function countInCategory(int $categoryId): int;

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function create(array $attributes): MenuItem;

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function update(MenuItem $menuItem, array $attributes): void;
}
