<?php

namespace App\Repositories\Contracts;

use App\Models\Branch;
use Illuminate\Database\Eloquent\Collection;

/**
 * Branches of the current tenant.
 */
interface BranchRepositoryInterface
{
    /**
     * Every branch, or only the one named.
     *
     * @return Collection<int, Branch>
     */
    public function all(?int $branchId = null): Collection;

    /**
     * Branches that take orders.
     *
     * @return Collection<int, Branch>
     */
    public function active(): Collection;

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function create(array $attributes): Branch;

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function update(Branch $branch, array $attributes): void;
}
