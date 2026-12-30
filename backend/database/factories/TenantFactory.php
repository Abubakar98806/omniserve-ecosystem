<?php

namespace Database\Factories;

use App\Enums\SubscriptionStatus;
use App\Enums\TenantPlan;
use App\Models\Tenant;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Tenant>
 */
class TenantFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $name = fake()->unique()->company();

        return [
            'name' => $name,
            'slug' => Str::slug($name).'-'.fake()->unique()->numberBetween(100, 999),
            'plan' => TenantPlan::Starter,
            'primary_color' => fake()->hexColor(),
            'logo_url' => null,
            'currency' => 'USD',
            'timezone' => 'UTC',
            'tax_rate' => 0,
            'delivery_fee' => 0,
            'subscription_status' => SubscriptionStatus::Active,
        ];
    }

    public function cancelled(): static
    {
        return $this->state(fn (): array => ['subscription_status' => SubscriptionStatus::Cancelled]);
    }
}
