<?php

namespace App\Support;

use App\Models\Tenant;
use App\Models\User;
use Carbon\CarbonInterface;

/**
 * A new bearer token, whose it is and where they work. The plain token is only
 * known at this moment; the database keeps a hash of it.
 */
final readonly class IssuedSession
{
    public function __construct(
        public User $user,
        public ?Tenant $tenant,
        public string $token,
        public int $tokenId,
        public CarbonInterface $expiresAt,
        public ?User $impersonator = null,
    ) {}
}
