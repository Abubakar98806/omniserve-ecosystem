<?php

namespace App\Support;

use App\Models\Tenant;

/**
 * Holds the tenant the current request (or job) is operating on.
 *
 * The TenantScope reads this to constrain every tenant-owned query. When the
 * context is "enforcing" and no tenant has been resolved, tenant-owned queries
 * fail closed and return no rows instead of leaking cross-tenant data.
 */
class TenantContext
{
    private ?Tenant $tenant = null;

    private bool $bypassed = false;

    public function __construct(private bool $enforcing = false) {}

    public function set(Tenant $tenant): void
    {
        $this->tenant = $tenant;
        $this->bypassed = false;
    }

    /**
     * Disable tenant filtering, e.g. for a super admin viewing SaaS-wide metrics.
     */
    public function bypass(): void
    {
        $this->tenant = null;
        $this->bypassed = true;
    }

    public function clear(): void
    {
        $this->tenant = null;
        $this->bypassed = false;
    }

    public function tenant(): ?Tenant
    {
        return $this->tenant;
    }

    public function id(): ?int
    {
        return $this->tenant?->getKey();
    }

    public function hasTenant(): bool
    {
        return $this->tenant !== null;
    }

    public function isBypassed(): bool
    {
        return $this->bypassed;
    }

    public function isEnforcing(): bool
    {
        return $this->enforcing;
    }

    public function enforce(bool $enforcing = true): void
    {
        $this->enforcing = $enforcing;
    }

    /**
     * Run the callback as the given tenant, restoring the previous state after.
     *
     * @template TReturn
     *
     * @param  callable(): TReturn  $callback
     * @return TReturn
     */
    public function runAs(Tenant $tenant, callable $callback): mixed
    {
        [$previousTenant, $previousBypass] = [$this->tenant, $this->bypassed];

        $this->set($tenant);

        try {
            return $callback();
        } finally {
            $this->tenant = $previousTenant;
            $this->bypassed = $previousBypass;
        }
    }
}
