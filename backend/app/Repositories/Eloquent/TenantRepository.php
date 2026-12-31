<?php

namespace App\Repositories\Eloquent;

use App\Models\Tenant;
use App\Repositories\Contracts\TenantRepositoryInterface;
use Illuminate\Database\Eloquent\Collection;

class TenantRepository implements TenantRepositoryInterface
{
    public function any(): bool
    {
        return Tenant::query()->exists();
    }

    public function all(): Collection
    {
        return Tenant::query()->orderBy('id')->get();
    }

    public function allWithUsers(): Collection
    {
        return Tenant::query()
            ->with(['users' => fn ($query) => $query->whereNull('deactivated_at')->orderBy('id')])
            ->orderBy('name')
            ->get();
    }

    public function findBySlug(string $slug): ?Tenant
    {
        return Tenant::query()->where('slug', $slug)->first();
    }

    public function findWithBranches(int $id): ?Tenant
    {
        return Tenant::query()->with('branches')->find($id);
    }

    public function slugExists(string $slug): bool
    {
        return Tenant::query()->where('slug', $slug)->exists();
    }

    public function loadBranches(Tenant $tenant): Tenant
    {
        return $tenant->load('branches');
    }

    public function create(array $attributes): Tenant
    {
        return Tenant::query()->create($attributes);
    }

    public function update(Tenant $tenant, array $attributes): void
    {
        $tenant->update($attributes);
    }
}
