<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\ListAuditLogsRequest;
use App\Http\Resources\AuditLogResource;
use App\Http\Resources\PlatformTenantResource;
use App\Services\AuditService;
use App\Services\WorkspaceService;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class AdminController extends Controller
{
    public function __construct(
        private WorkspaceService $workspaces,
        private AuditService $audit,
    ) {}

    /**
     * Every workspace with its members, for the platform console.
     */
    public function tenants(): AnonymousResourceCollection
    {
        return PlatformTenantResource::collection($this->workspaces->allWithMembers());
    }

    /**
     * Security events across the platform, newest first.
     */
    public function auditLogs(ListAuditLogsRequest $request): AnonymousResourceCollection
    {
        return AuditLogResource::collection($this->audit->list($request->validated('per_page')));
    }
}
