<?php

namespace App\Repositories\Contracts;

use App\Models\AuditLog;
use Illuminate\Pagination\LengthAwarePaginator;

/**
 * Entries can be added but never changed or removed.
 */
interface AuditLogRepositoryInterface
{
    /**
     * Newest first, with the people and the workspace involved.
     *
     * @return LengthAwarePaginator<int, AuditLog>
     */
    public function paginate(int $perPage): LengthAwarePaginator;

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function create(array $attributes): AuditLog;
}
