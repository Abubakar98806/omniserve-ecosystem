<?php

namespace App\Repositories\Contracts;

use App\Models\Tenant;
use Illuminate\Database\Eloquent\Collection;

interface TenantRepositoryInterface
{
    public function any(): bool;

    /**
     * In the order they joined.
     *
     * @return Collection<int, Tenant>
     */
    public function all(): Collection;

    /**
     * By name, each with its active users.
     *
     * @return Collection<int, Tenant>
     */
    public function allWithUsers(): Collection;

    public function findBySlug(string $slug): ?Tenant;

    /**
     * Read again from the database, with its branches.
     */
    public function findWithBranches(int $id): ?Tenant;

    public function slugExists(string $slug): bool;

    public function loadBranches(Tenant $tenant): Tenant;

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function create(array $attributes): Tenant;

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function update(Tenant $tenant, array $attributes): void;
}
