<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Laravel\Sanctum\PersonalAccessToken as SanctumPersonalAccessToken;

/**
 * Sanctum token that remembers which super admin opened it when it was issued
 * for impersonation (impersonator_id is null for ordinary sign-ins).
 */
class PersonalAccessToken extends SanctumPersonalAccessToken
{
    public function impersonator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'impersonator_id');
    }
}
