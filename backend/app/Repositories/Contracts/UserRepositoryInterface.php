<?php

namespace App\Repositories\Contracts;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Collection as BaseCollection;

/**
 * Users are not limited to the current tenant: sign-in happens before one is
 * known, and super admins have none.
 */
interface UserRepositoryInterface
{
    public function find(int $id): ?User;

    /**
     * With their tenant.
     */
    public function findByEmail(string $email): ?User;

    /**
     * An active member of any tenant, never a super admin.
     */
    public function findMember(int $id): ?User;

    /**
     * The longest-standing active member with this role in the tenant with this slug.
     */
    public function findMemberByRole(string $tenantSlug, UserRole $role): ?User;

    /**
     * Everyone in the tenant, in the order they were added.
     *
     * @return Collection<int, User>
     */
    public function membersOf(int $tenantId): Collection;

    /**
     * @throws ModelNotFoundException when they are not in this tenant
     */
    public function findMemberOf(int $tenantId, int $id): User;

    /**
     * Holds the rows until the transaction ends, so two owners cannot switch
     * each other off at the same moment.
     *
     * @return BaseCollection<int, int>
     */
    public function lockActiveOwnerIds(int $tenantId): BaseCollection;

    /**
     * Whether this is an active rider of the tenant.
     */
    public function isRiderOf(int $userId, int $tenantId): bool;

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function create(array $attributes): User;

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function update(User $user, array $attributes): void;

    /**
     * Takes the plain password; the model hashes it.
     */
    public function changePassword(User $user, string $password): void;
}
