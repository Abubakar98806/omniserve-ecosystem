<?php

namespace Database\Factories;

use App\Enums\OrderStatus;
use App\Enums\OrderType;
use App\Models\Branch;
use App\Models\Order;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Order>
 */
class OrderFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $subtotal = fake()->randomFloat(2, 5, 60);

        return [
            'branch_id' => Branch::factory(),
            'tenant_id' => fn (array $attributes): int => Branch::withoutGlobalScopes()->findOrFail($attributes['branch_id'])->tenant_id,
            'order_number' => 'T-'.fake()->unique()->bothify('??####'),
            'type' => OrderType::Pickup,
            'status' => OrderStatus::Pending,
            'customer_name' => fake()->name(),
            'customer_phone' => fake()->phoneNumber(),
            'subtotal' => $subtotal,
            'tax' => 0,
            'delivery_fee' => 0,
            'total' => $subtotal,
            'estimated_prep_mins' => 10,
        ];
    }

    public function status(OrderStatus $status): static
    {
        return $this->state(fn (): array => ['status' => $status]);
    }

    public function delivery(): static
    {
        return $this->state(fn (): array => [
            'type' => OrderType::Delivery,
            'delivery_address' => fake()->streetAddress(),
        ]);
    }
}
