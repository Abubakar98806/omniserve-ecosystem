<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\User;
use App\Repositories\Contracts\AuditLogRepositoryInterface;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Str;

/**
 * Writes and reads the log of security and configuration events.
 */
class AuditService
{
    private const PER_PAGE = 25;

    public function __construct(private AuditLogRepositoryInterface $auditLogs) {}

    /**
     * Events across the platform, newest first.
     *
     * @return LengthAwarePaginator<int, AuditLog>
     */
    public function list(?int $perPage = null): LengthAwarePaginator
    {
        return $this->auditLogs->paginate($perPage ?? self::PER_PAGE);
    }

    /**
     * The address and the browser are those of the current request. The event
     * belongs to the actor's tenant unless another one is named.
     *
     * @param  array<string, mixed>  $metadata
     */
    public function record(
        string $event,
        User $actor,
        array $metadata = [],
        ?User $impersonator = null,
        ?int $tenantId = null,
    ): AuditLog {
        return $this->auditLogs->create([
            'tenant_id' => $tenantId ?? $actor->tenant_id,
            'actor_id' => $actor->getKey(),
            'impersonator_id' => $impersonator?->getKey() ?? $actor->impersonatorId(),
            'event' => $event,
            'metadata' => $metadata ?: null,
            'ip_address' => request()->ip(),
            'user_agent' => Str::limit((string) request()->userAgent(), 250, ''),
        ]);
    }
}
