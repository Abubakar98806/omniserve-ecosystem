<?php

namespace App\Services;

use App\Enums\UserRole;
use App\Models\Tenant;
use App\Models\User;
use App\Repositories\Contracts\AccessTokenRepositoryInterface;
use App\Repositories\Contracts\UserRepositoryInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * The people who work in a workspace: what they may do, and whether they can
 * still sign in.
 */
class TeamService
{
    public function __construct(
        private UserRepositoryInterface $users,
        private AccessTokenRepositoryInterface $tokens,
        private AuditService $audit,
    ) {}

    /**
     * @return Collection<int, User>
     */
    public function members(Tenant $tenant): Collection
    {
        return $this->users->membersOf($tenant->getKey());
    }

    /**
     * @param  array{name: string, email: string, phone?: string|null, role: string, password: string}  $data
     */
    public function add(Tenant $tenant, array $data, User $actor): User
    {
        $member = $this->users->create([...$data, 'tenant_id' => $tenant->getKey()]);

        $this->audit->record('team.member-added', $actor, ['member' => $member->name, 'role' => $member->role->value], tenantId: $tenant->getKey());

        return $member;
    }

    /**
     * A new role or a deactivation signs the member out everywhere, because open
     * sessions still carry the old rights.
     *
     * @param  array{name?: string, phone?: string|null, role?: string, is_active?: bool}  $changes
     *
     * @throws ValidationException
     */
    public function update(Tenant $tenant, int $memberId, array $changes, User $actor): User
    {
        return DB::transaction(function () use ($tenant, $memberId, $changes, $actor): User {
            $owners = $this->users->lockActiveOwnerIds($tenant->getKey());
            $member = $this->users->findMemberOf($tenant->getKey(), $memberId);

            $role = UserRole::from($changes['role'] ?? $member->role->value);
            $isActive = $changes['is_active'] ?? $member->isActive();
            $losesAccess = $role !== $member->role || ($member->isActive() && ! $isActive);

            if ($owners->contains($memberId) && $owners->count() === 1 && $losesAccess) {
                throw ValidationException::withMessages([
                    $role !== $member->role ? 'role' : 'is_active' => 'A workspace needs at least one active owner.',
                ]);
            }

            $this->users->update($member, [
                ...Arr::except($changes, 'is_active'),
                'deactivated_at' => $isActive ? null : ($member->deactivated_at ?? now()),
            ]);

            if ($losesAccess) {
                $this->tokens->deleteAllOf($member);
            }

            $this->audit->record('team.member-updated', $actor, ['member' => $member->name, 'fields' => array_keys($changes)], tenantId: $tenant->getKey());

            return $member;
        });
    }
}
