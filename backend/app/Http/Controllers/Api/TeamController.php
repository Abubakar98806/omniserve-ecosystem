<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreTeamMemberRequest;
use App\Http\Requests\UpdateTeamMemberRequest;
use App\Http\Resources\TeamMemberResource;
use App\Models\Tenant;
use App\Services\TeamService;
use App\Support\TenantContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

/**
 * A workspace's staff accounts, for owners.
 */
class TeamController extends Controller
{
    public function __construct(
        private TeamService $team,
        private TenantContext $context,
    ) {}

    public function index(): AnonymousResourceCollection
    {
        return TeamMemberResource::collection($this->team->members($this->workspace()));
    }

    public function store(StoreTeamMemberRequest $request): JsonResponse
    {
        return (new TeamMemberResource($this->team->add($this->workspace(), $request->validated(), $request->user())))
            ->response()
            ->setStatusCode(Response::HTTP_CREATED);
    }

    public function update(UpdateTeamMemberRequest $request, int $member): TeamMemberResource
    {
        return new TeamMemberResource($this->team->update($this->workspace(), $member, $request->validated(), $request->user()));
    }

    /**
     * A super admin has to pick a workspace first.
     */
    private function workspace(): Tenant
    {
        return $this->context->tenant() ?? abort(Response::HTTP_UNPROCESSABLE_ENTITY, 'Select a workspace first.');
    }
}
