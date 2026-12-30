<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateBranchRequest;
use App\Http\Requests\UpdateWorkspaceRequest;
use App\Http\Resources\BranchResource;
use App\Http\Resources\TenantResource;
use App\Models\Branch;
use App\Services\WorkspaceService;
use App\Support\TenantContext;

/**
 * Workspace settings, for owners.
 */
class WorkspaceController extends Controller
{
    public function __construct(private WorkspaceService $workspaces) {}

    public function update(UpdateWorkspaceRequest $request, TenantContext $context): TenantResource
    {
        return new TenantResource($this->workspaces->update($context->tenant(), $request->validated(), $request->user()));
    }

    public function updateBranch(UpdateBranchRequest $request, Branch $branch): BranchResource
    {
        return new BranchResource($this->workspaces->updateBranch($branch, $request->validated(), $request->user()));
    }
}
