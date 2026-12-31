<?php

namespace App\Repositories\Eloquent;

use App\Enums\UserRole;
use App\Models\User;
use App\Repositories\Contracts\UserRepositoryInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Collection as BaseCollection;

class UserRepository implements UserRepositoryInterface
{
    public function find(int $id): ?User
    {
        return User::query()->find($id);
    }

    public function findByEmail(string $email): ?User
    {
        return User::query()->where('email', $email)->with('tenant')->first();
    }

    public function findMember(int $id): ?User
    {
        return $this->firstMember(User::query()->whereKey($id));
    }

    public function findMemberByRole(string $tenantSlug, UserRole $role): ?User
    {
        return $this->firstMember(User::query()
            ->where('role', $role)
            ->whereRelation('tenant', 'slug', $tenantSlug));
    }

    public function membersOf(int $tenantId): Collection
    {
        return User::query()->where('tenant_id', $tenantId)->orderBy('id')->get();
    }

    public function findMemberOf(int $tenantId, int $id): User
    {
        return User::query()->where('tenant_id', $tenantId)->findOrFail($id);
    }

    public function lockActiveOwnerIds(int $tenantId): BaseCollection
    {
        return User::query()
            ->where('tenant_id', $tenantId)
            ->where('role', UserRole::Owner)
            ->whereNull('deactivated_at')
            ->lockForUpdate()
            ->pluck('id');
    }

    public function isRiderOf(int $userId, int $tenantId): bool
    {
        return User::query()
            ->whereKey($userId)
            ->where('tenant_id', $tenantId)
            ->where('role', UserRole::Rider)
            ->whereNull('deactivated_at')
            ->exists();
    }

    public function create(array $attributes): User
    {
        return User::query()->create($attributes);
    }

    public function update(User $user, array $attributes): void
    {
        $user->update($attributes);
    }

    public function changePassword(User $user, string $password): void
    {
        $user->update(['password' => $password]);
    }

    /**
     * @param  Builder<User>  $query
     */
    private function firstMember(Builder $query): ?User
    {
        return $query
            ->where('role', '!=', UserRole::SuperAdmin)
            ->whereNotNull('tenant_id')
            ->whereNull('deactivated_at')
            ->with('tenant')
            ->orderBy('id')
            ->first();
    }
}
