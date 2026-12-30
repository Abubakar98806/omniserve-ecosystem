<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\LoginRequest;
use App\Http\Requests\RegisterRequest;
use App\Http\Resources\SessionResource;
use App\Http\Resources\TenantResource;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Services\AuthService;
use App\Services\WorkspaceService;
use App\Support\RealtimeConnection;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class AuthController extends Controller
{
    public function __construct(private AuthService $auth) {}

    /**
     * Email + password sign-in for every role. Returns a Sanctum bearer token.
     */
    public function login(LoginRequest $request): SessionResource
    {
        return new SessionResource($this->auth->login(
            $request->validated('email'),
            $request->validated('password'),
            $request->boolean('remember'),
        ));
    }

    /**
     * Self-serve onboarding: creates the workspace and signs its owner in.
     */
    public function register(RegisterRequest $request): JsonResponse
    {
        return (new SessionResource($this->auth->register($request->validated())))
            ->response()
            ->setStatusCode(Response::HTTP_CREATED);
    }

    /**
     * The authenticated user and the tenant they are acting on.
     */
    public function me(Request $request, WorkspaceService $workspaces): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $tenant = $workspaces->current();
        $impersonator = $this->auth->impersonatorOf($user);

        return response()->json([
            'user' => new UserResource($user),
            'tenant' => $tenant ? new TenantResource($tenant) : null,
            'cross_tenant' => $tenant === null,
            'realtime' => RealtimeConnection::for($tenant),
            'impersonation' => $impersonator
                ? SessionResource::impersonation($impersonator, $user->currentAccessToken()->getKey())
                : null,
        ]);
    }

    /**
     * Revokes the current token. A super admin's open impersonations end with it.
     */
    public function logout(Request $request): JsonResponse
    {
        $this->auth->logout($request->user());

        return response()->json(['status' => 'signed_out']);
    }
}
