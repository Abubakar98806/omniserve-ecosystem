<?php

namespace App\Http\Resources;

use App\Models\User;
use App\Support\IssuedSession;
use App\Support\RealtimeConnection;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * The answer to a sign-in, a registration or a started impersonation.
 *
 * @mixin IssuedSession
 */
class SessionResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'token' => $this->token,
            'token_type' => 'Bearer',
            'expires_at' => $this->expiresAt->toIso8601String(),
            'user' => new UserResource($this->user),
            'tenant' => $this->tenant ? new TenantResource($this->tenant) : null,
            'headers' => array_filter([config('omniserve.tenant_header') => $this->tenant?->slug]),
            'realtime' => RealtimeConnection::for($this->tenant),
            'impersonation' => $this->impersonator ? self::impersonation($this->impersonator, $this->tokenId) : null,
        ];
    }

    /**
     * Who is really working, and the id that ends it.
     *
     * @return array{id: int|null, impersonator: array{id: int, name: string, email: string}}
     */
    public static function impersonation(User $impersonator, ?int $tokenId): array
    {
        return [
            'id' => $tokenId,
            'impersonator' => [
                'id' => $impersonator->getKey(),
                'name' => $impersonator->name,
                'email' => $impersonator->email,
            ],
        ];
    }
}
