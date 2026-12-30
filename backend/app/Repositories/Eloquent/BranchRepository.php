<?php

namespace App\Repositories\Eloquent;

use App\Models\Branch;
use App\Repositories\Contracts\BranchRepositoryInterface;
use Illuminate\Database\Eloquent\Collection;

class BranchRepository implements BranchRepositoryInterface
{
    public function all(?int $branchId = null): Collection
    {
        return Branch::query()
            ->when($branchId, fn ($query, int $id) => $query->whereKey($id))
            ->orderBy('id')
            ->get();
    }

    public function active(): Collection
    {
        return Branch::query()->where('is_active', true)->orderBy('id')->get();
    }

    public function create(array $attributes): Branch
    {
        return Branch::query()->create($attributes);
    }

    public function update(Branch $branch, array $attributes): void
    {
        $branch->update($attributes);
    }
}
