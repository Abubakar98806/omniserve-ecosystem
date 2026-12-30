<?php

namespace App\Models\Concerns;

use App\Models\Scopes\TenantScope;
use App\Models\Tenant;
use App\Support\TenantContext;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use LogicException;

/**
 * Isolates a model's rows per tenant via a global scope and stamps the
 * current tenant onto new rows.
 *
 * @mixin Model
 */
trait BelongsToTenant
{
    public static function bootBelongsToTenant(): void
    {
        static::addGlobalScope(new TenantScope);

        static::creating(function (Model $model): void {
            $context = app(TenantContext::class);

            if (! $context->hasTenant()) {
                return;
            }

            if ($model->getAttribute('tenant_id') === null) {
                $model->setAttribute('tenant_id', $context->id());

                return;
            }

            if ((int) $model->getAttribute('tenant_id') !== $context->id()) {
                throw new LogicException(sprintf(
                    'Refusing to create %s for tenant %s while acting as tenant %s.',
                    $model::class,
                    $model->getAttribute('tenant_id'),
                    $context->id(),
                ));
            }
        });
    }

    /**
     * @return BelongsTo<Tenant, $this>
     */
    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }
}
