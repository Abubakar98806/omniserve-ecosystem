<?php

namespace App\Services;

use App\Models\User;
use App\Repositories\Contracts\AccessTokenRepositoryInterface;
use App\Repositories\Contracts\TenantRepositoryInterface;
use App\Support\IssuedSession;
use Carbon\CarbonInterface;

/**
 * Opens the token session shared by sign-in, registration and impersonation.
 */
class SessionService
{
    public function __construct(
        private AccessTokenRepositoryInterface $tokens,
        private TenantRepositoryInterface $tenants,
    ) {}

    public function open(User $user, CarbonInterface $expiresAt, ?User $impersonator = null): IssuedSession
    {
        $token = $this->tokens->issue($user, $expiresAt, $impersonator);

        return new IssuedSession(
            user: $user,
            tenant: $user->tenant_id ? $this->tenants->findWithBranches($user->tenant_id) : null,
            token: $token->plainTextToken,
            tokenId: $token->accessToken->getKey(),
            expiresAt: $expiresAt,
            impersonator: $impersonator,
        );
    }
}
