<?php

namespace App\Models;

use App\Enums\SubscriptionStatus;
use App\Enums\TenantPlan;
use Database\Factories\TenantFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable([
    'name', 'slug', 'plan', 'primary_color', 'logo_url', 'currency',
    'timezone', 'tax_rate', 'delivery_fee', 'subscription_status',
])]
class Tenant extends Model
{
    /** @use HasFactory<TenantFactory> */
    use HasFactory;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'plan' => TenantPlan::class,
            'subscription_status' => SubscriptionStatus::class,
            'tax_rate' => 'decimal:2',
            'delivery_fee' => 'decimal:2',
        ];
    }

    /**
     * @return HasMany<User, $this>
     */
    public function users(): HasMany
    {
        return $this->hasMany(User::class);
    }

    /**
     * @return HasMany<Branch, $this>
     */
    public function branches(): HasMany
    {
        return $this->hasMany(Branch::class)->withoutGlobalScopes();
    }

    /**
     * The prefix used for this tenant's order numbers, e.g. "BL" for burger-lab.
     */
    public function orderPrefix(): string
    {
        return collect(explode('-', $this->slug))
            ->map(fn (string $part): string => strtoupper(substr($part, 0, 1)))
            ->implode('');
    }

    /**
     * The private broadcast channel name (without the "private-" prefix).
     */
    public function ordersChannel(): string
    {
        return "tenant.{$this->getKey()}.orders";
    }
}
