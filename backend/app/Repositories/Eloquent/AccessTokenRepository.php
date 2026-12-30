<?php

namespace App\Repositories\Eloquent;

use App\Models\PersonalAccessToken;
use App\Models\User;
use App\Repositories\Contracts\AccessTokenRepositoryInterface;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Collection;
use Laravel\Sanctum\NewAccessToken;

class AccessTokenRepository implements AccessTokenRepositoryInterface
{
    public function issue(User $user, CarbonInterface $expiresAt, ?User $impersonator = null): NewAccessToken
    {
        $token = $user->createToken(
            $impersonator ? 'impersonation' : 'web',
            $impersonator ? [$user->role->value, 'impersonated'] : [$user->role->value],
            $expiresAt,
        );

        if ($impersonator) {
            $token->accessToken->forceFill(['impersonator_id' => $impersonator->getKey()])->save();
        }

        return $token;
    }

    public function openedBy(User $impersonator, ?int $tokenId = null): Collection
    {
        return PersonalAccessToken::query()
            ->where('impersonator_id', $impersonator->getKey())
            ->when($tokenId, fn ($query, int $id) => $query->whereKey($id))
            ->with('tokenable')
            ->get();
    }

    public function delete(PersonalAccessToken $token): void
    {
        $token->delete();
    }

    public function deleteAllOf(User $user): void
    {
        $user->tokens()->delete();
    }
}
