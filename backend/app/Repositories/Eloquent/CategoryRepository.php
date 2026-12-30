<?php

namespace App\Repositories\Eloquent;

use App\Models\Category;
use App\Repositories\Contracts\CategoryRepositoryInterface;
use Illuminate\Database\Eloquent\Collection;

class CategoryRepository implements CategoryRepositoryInterface
{
    public function allWithItems(): Collection
    {
        return Category::query()
            ->orderBy('tenant_id')
            ->orderBy('sort_order')
            ->with(['menuItems' => fn ($query) => $query->orderBy('sort_order')])
            ->get();
    }

    public function allWithAvailableItems(): Collection
    {
        return Category::query()
            ->orderBy('sort_order')
            ->with(['menuItems' => fn ($query) => $query->where('is_available', true)->orderBy('sort_order')])
            ->get();
    }

    public function create(array $attributes): Category
    {
        return Category::query()->create($attributes);
    }
}
