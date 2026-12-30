<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\ImpersonateRequest;
use App\Http\Requests\StopImpersonationRequest;
use App\Http\Resources\SessionResource;
use App\Services\ImpersonationService;
use Illuminate\Http\JsonResponse;

/**
 * Super admins only (role:super_admin). An impersonation token belongs to the
 * impersonated user, so it carries that user's rights and nothing more: it can
 * never reach these routes or open another impersonation.
 */
class ImpersonationController extends Controller
{
    public function __construct(private ImpersonationService $impersonations) {}

    public function store(ImpersonateRequest $request): SessionResource
    {
        return new SessionResource($this->impersonations->start($request->validated(), $request->user()));
    }

    /**
     * Called with the super admin's own token. Ends one impersonation
     * (impersonation_id) or every one this admin has open.
     */
    public function destroy(StopImpersonationRequest $request): JsonResponse
    {
        return response()->json([
            'status' => 'stopped',
            'ended' => $this->impersonations->stop($request->user(), $request->validated('impersonation_id')),
        ]);
    }
}
