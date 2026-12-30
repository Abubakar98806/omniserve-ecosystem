<?php

namespace App\Services;

use App\Enums\SubscriptionStatus;
use App\Enums\TenantPlan;
use App\Enums\UserRole;
use App\Models\Branch;
use App\Models\Tenant;
use App\Models\User;
use App\Repositories\Contracts\BranchRepositoryInterface;
use App\Repositories\Contracts\CategoryRepositoryInterface;
use App\Repositories\Contracts\TenantRepositoryInterface;
use App\Repositories\Contracts\UserRepositoryInterface;
use App\Support\TenantContext;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Opens new workspaces and keeps their settings and branches.
 */
class WorkspaceService
{
    private const STARTER_CATEGORIES = ['Starters', 'Mains', 'Sides', 'Drinks', 'Desserts'];

    /** Order numbers are prefixed with the slug's initials, so the slug stays short. */
    private const SLUG_LENGTH = 40;

    public function __construct(
        private TenantRepositoryInterface $tenants,
        private BranchRepositoryInterface $branches,
        private CategoryRepositoryInterface $categories,
        private UserRepositoryInterface $users,
        private TenantContext $context,
        private AuditService $audit,
    ) {}

    /**
     * The workspace of this request with its branches, or null for a super admin
     * who has not picked one.
     */
    public function current(): ?Tenant
    {
        $tenant = $this->context->tenant();

        return $tenant ? $this->tenants->loadBranches($tenant) : null;
    }

    /**
     * Every workspace with its members.
     *
     * @return Collection<int, Tenant>
     */
    public function allWithMembers(): Collection
    {
        return $this->tenants->allWithUsers();
    }

    /**
     * Branches customers can order from.
     *
     * @return Collection<int, Branch>
     */
    public function openBranches(): Collection
    {
        return $this->branches->active();
    }

    /**
     * Self-serve onboarding: a tenant with its own slug, a first branch, starter
     * menu categories and the owner account, all or nothing. Returns the owner.
     *
     * @param  array{restaurant_name: string, name: string, email: string, password: string, currency: string, plan: string, timezone?: string|null}  $data
     */
    public function register(array $data): User
    {
        return DB::transaction(function () use ($data): User {
            $tenant = $this->tenants->create([
                'name' => $data['restaurant_name'],
                'slug' => $this->uniqueSlug($data['restaurant_name']),
                'plan' => TenantPlan::from($data['plan']),
                'primary_color' => '#4F46E5',
                'currency' => $data['currency'],
                'timezone' => $data['timezone'] ?? 'UTC',
                'subscription_status' => SubscriptionStatus::Trialing,
            ]);

            $this->context->runAs($tenant, function (): void {
                $this->branches->create(['name' => 'Main Branch', 'address' => '', 'is_active' => true]);

                foreach (self::STARTER_CATEGORIES as $sortOrder => $name) {
                    $this->categories->create(['name' => $name, 'slug' => Str::slug($name), 'sort_order' => $sortOrder]);
                }
            });

            return $this->users->create([
                'tenant_id' => $tenant->getKey(),
                'name' => $data['name'],
                'email' => $data['email'],
                'role' => UserRole::Owner,
                'password' => $data['password'],
            ]);
        });
    }

    /**
     * Returns the workspace with its branches.
     *
     * @param  array<string, mixed>  $changes
     */
    public function update(Tenant $tenant, array $changes, User $actor): Tenant
    {
        $this->tenants->update($tenant, $changes);

        $this->audit->record('workspace.updated', $actor, ['fields' => array_keys($changes)], tenantId: $tenant->getKey());

        return $this->tenants->loadBranches($tenant);
    }

    /**
     * @param  array<string, mixed>  $changes
     */
    public function updateBranch(Branch $branch, array $changes, User $actor): Branch
    {
        $this->branches->update($branch, $changes);

        $this->audit->record('branch.updated', $actor, ['branch' => $branch->name, 'fields' => array_keys($changes)], tenantId: $branch->tenant_id);

        return $branch;
    }

    private function uniqueSlug(string $name): string
    {
        $base = trim(Str::limit(Str::slug($name), self::SLUG_LENGTH, ''), '-') ?: 'restaurant';
        $slug = $base;

        for ($suffix = 2; $this->tenants->slugExists($slug); $suffix++) {
            $slug = "{$base}-{$suffix}";
        }

        return $slug;
    }
}
