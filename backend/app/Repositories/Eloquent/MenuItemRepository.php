<?php

namespace App\Repositories\Eloquent;

use App\Models\MenuItem;
use App\Repositories\Contracts\MenuItemRepositoryInterface;
use Illuminate\Database\Eloquent\Collection;

class MenuItemRepository implements MenuItemRepositoryInterface
{
    public function availableByIds(array $ids): Collection
    {
        return MenuItem::query()
            ->whereKey($ids)
            ->where('is_available', true)
            ->get()
            ->keyBy('id');
    }

    public function slugExists(string $slug): bool
    {
        return MenuItem::query()->where('slug', $slug)->exists();
    }

    public function countInCategory(int $categoryId): int
    {
        return MenuItem::query()->where('category_id', $categoryId)->count();
    }

    public function create(array $attributes): MenuItem
    {
        return MenuItem::query()->create($attributes);
    }

    public function update(MenuItem $menuItem, array $attributes): void
    {
        $menuItem->update($attributes);
    }
}
