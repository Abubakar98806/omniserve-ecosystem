<?php

namespace App\Repositories\Eloquent;

use App\Models\AuditLog;
use App\Repositories\Contracts\AuditLogRepositoryInterface;
use Illuminate\Pagination\LengthAwarePaginator;

class AuditLogRepository implements AuditLogRepositoryInterface
{
    public function paginate(int $perPage): LengthAwarePaginator
    {
        return AuditLog::query()
            ->with(['actor', 'impersonator', 'tenant'])
            ->latest('id')
            ->paginate($perPage);
    }

    public function create(array $attributes): AuditLog
    {
        return AuditLog::query()->create($attributes);
    }
}
