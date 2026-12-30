<?php

namespace App\Repositories\Contracts;

use App\Models\Category;
use Illuminate\Database\Eloquent\Collection;

/**
 * Menu categories of the current tenant.
 */
interface CategoryRepositoryInterface
{
    /**
     * In menu order with every item, including items that are switched off.
     *
     * @return Collection<int, Category>
     */
    public function allWithItems(): Collection;

    /**
     * In menu order with only the items that can be ordered.
     *
     * @return Collection<int, Category>
     */
    public function allWithAvailableItems(): Collection;

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function create(array $attributes): Category;
}
