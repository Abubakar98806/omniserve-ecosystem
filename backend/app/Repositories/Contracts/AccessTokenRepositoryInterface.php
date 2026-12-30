<?php

namespace App\Repositories\Contracts;

use App\Models\PersonalAccessToken;
use App\Models\User;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Collection;
use Laravel\Sanctum\NewAccessToken;

interface AccessTokenRepositoryInterface
{
    /**
     * A token with the rights of the user's role. With an impersonator it is
     * marked as opened by that super admin.
     */
    public function issue(User $user, CarbonInterface $expiresAt, ?User $impersonator = null): NewAccessToken;

    /**
     * The impersonation tokens a super admin has open (one, or all of them),
     * each with the user it belongs to.
     *
     * @return Collection<int, PersonalAccessToken>
     */
    public function openedBy(User $impersonator, ?int $tokenId = null): Collection;

    public function delete(PersonalAccessToken $token): void;

    /**
     * Signs the user out on every device.
     */
    public function deleteAllOf(User $user): void;
}
