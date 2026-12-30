<?php

namespace App\Repositories\Contracts;

use App\Enums\UserRole;
use App\Models\User;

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
     * Someone who belongs to a tenant, never a super admin.
     */
    public function findMember(int $id): ?User;

    /**
     * The longest-standing member with this role in the tenant with this slug.
     */
    public function findMemberByRole(string $tenantSlug, UserRole $role): ?User;

    public function isRiderOf(int $userId, int $tenantId): bool;

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function create(array $attributes): User;

    /**
     * Takes the plain password; the model hashes it.
     */
    public function changePassword(User $user, string $password): void;
}
