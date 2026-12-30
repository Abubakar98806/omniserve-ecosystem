<?php

namespace App\Models\Scopes;

use App\Support\TenantContext;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Scope;

class TenantScope implements Scope
{
    /**
     * Constrain the query to the resolved tenant.
     *
     * Bypassed (super admin) contexts see every tenant. An enforcing context
     * without a tenant fails closed and matches no rows.
     */
    public function apply(Builder $builder, Model $model): void
    {
        $context = app(TenantContext::class);

        if ($context->isBypassed()) {
            return;
        }

        if ($context->hasTenant()) {
            $builder->where($model->qualifyColumn('tenant_id'), $context->id());

            return;
        }

        if ($context->isEnforcing()) {
            $builder->whereRaw('1 = 0');
        }
    }
}
