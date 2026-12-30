<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Enums\OrderType;
use App\Events\OrderCreated;
use App\Models\MenuItem;
use App\Models\Order;
use App\Models\Tenant;
use App\Repositories\Contracts\MenuItemRepositoryInterface;
use App\Repositories\Contracts\OrderRepositoryInterface;
use App\Support\Money;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Creates an order from a storefront checkout. All prices are calculated on
 * the server from the tenant's own menu; client-sent prices are never trusted.
 */
class CheckoutService
{
    private const ORDER_NUMBER_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

    public function __construct(
        private OrderRepositoryInterface $orders,
        private MenuItemRepositoryInterface $menuItems,
    ) {}

    /**
     * @param array{
     *     branch_id: int,
     *     type: string,
     *     customer_name: string,
     *     customer_phone?: string|null,
     *     customer_email?: string|null,
     *     delivery_address?: string|null,
     *     table_number?: string|null,
     *     notes?: string|null,
     *     items: list<array{menu_item_id: int, quantity: int, notes?: string|null, modifiers?: list<array{group: string, option: string}>|null}>
     * } $data
     *
     * @throws ValidationException
     */
    public function placeOrder(Tenant $tenant, array $data, ?string $ipAddress = null): Order
    {
        $type = OrderType::from($data['type']);
        $lines = $this->priceLines($data['items']);

        $subtotalCents = array_sum(array_column($lines, 'line_total_cents'));
        $taxCents = (int) round($subtotalCents * ((float) $tenant->tax_rate) / 100);
        $deliveryFeeCents = $type === OrderType::Delivery ? Money::toCents($tenant->delivery_fee) : 0;

        $order = DB::transaction(function () use ($tenant, $data, $type, $lines, $subtotalCents, $taxCents, $deliveryFeeCents, $ipAddress): Order {
            $order = $this->orders->create([
                'tenant_id' => $tenant->getKey(),
                'branch_id' => $data['branch_id'],
                'order_number' => $this->generateOrderNumber($tenant),
                'type' => $type,
                'status' => OrderStatus::Pending,
                'customer_name' => $data['customer_name'],
                'customer_phone' => $data['customer_phone'] ?? null,
                'customer_email' => $data['customer_email'] ?? null,
                'delivery_address' => $type === OrderType::Delivery ? ($data['delivery_address'] ?? null) : null,
                'table_number' => $type === OrderType::DineIn ? ($data['table_number'] ?? null) : null,
                'notes' => $data['notes'] ?? null,
                'subtotal' => Money::fromCents($subtotalCents),
                'tax' => Money::fromCents($taxCents),
                'delivery_fee' => Money::fromCents($deliveryFeeCents),
                'total' => Money::fromCents($subtotalCents + $taxCents + $deliveryFeeCents),
                'estimated_prep_mins' => max(array_column($lines, 'prep_time_mins')),
                'tracking_token' => Str::random(40),
            ], array_map(fn (array $line): array => [
                'menu_item_id' => $line['menu_item_id'],
                'name' => $line['name'],
                'unit_price' => Money::fromCents($line['unit_price_cents']),
                'quantity' => $line['quantity'],
                'modifiers' => $line['modifiers'],
                'line_total' => Money::fromCents($line['line_total_cents']),
                'prep_time_mins' => $line['prep_time_mins'],
                'notes' => $line['notes'],
            ], $lines));

            $this->orders->addStatusLog($order, [
                'from_status' => null,
                'to_status' => OrderStatus::Pending,
                'note' => 'Order placed via storefront.',
                'ip_address' => $ipAddress,
            ]);

            return $order;
        });

        OrderCreated::dispatch($order);

        return $order;
    }

    /**
     * @param  list<array{menu_item_id: int, quantity: int, notes?: string|null, modifiers?: list<array{group: string, option: string}>|null}>  $items
     * @return list<array{menu_item_id: int, name: string, quantity: int, unit_price_cents: int, line_total_cents: int, prep_time_mins: int, notes: string|null, modifiers: list<array{group: string, option: string, price: float}>}>
     *
     * @throws ValidationException
     */
    private function priceLines(array $items): array
    {
        $menuItems = $this->menuItems->availableByIds(array_unique(array_column($items, 'menu_item_id')));
        $lines = [];

        foreach ($items as $index => $item) {
            $menuItem = $menuItems->get($item['menu_item_id']);

            if ($menuItem === null) {
                throw ValidationException::withMessages([
                    "items.{$index}.menu_item_id" => 'This menu item does not exist or is not available.',
                ]);
            }

            [$modifiers, $modifierCents] = $this->resolveModifiers($menuItem, $item['modifiers'] ?? [], $index);

            $unitPriceCents = Money::toCents($menuItem->price) + $modifierCents;

            $lines[] = [
                'menu_item_id' => $menuItem->getKey(),
                'name' => $menuItem->name,
                'quantity' => (int) $item['quantity'],
                'unit_price_cents' => $unitPriceCents,
                'line_total_cents' => $unitPriceCents * (int) $item['quantity'],
                'prep_time_mins' => $menuItem->prep_time_mins,
                'notes' => $item['notes'] ?? null,
                'modifiers' => $modifiers,
            ];
        }

        return $lines;
    }

    /**
     * Validate the selected options against the item's modifier groups.
     *
     * @param  list<array{group: string, option: string}>  $selected
     * @return array{0: list<array{group: string, option: string, price: float}>, 1: int}
     *
     * @throws ValidationException
     */
    private function resolveModifiers(MenuItem $menuItem, array $selected, int $index): array
    {
        $groups = collect($menuItem->modifiers ?? [])->keyBy('group');
        $resolved = [];
        $countPerGroup = [];
        $totalCents = 0;

        foreach ($selected as $choice) {
            $group = $groups->get($choice['group']);
            $option = collect($group['options'] ?? [])->firstWhere('name', $choice['option']);

            if ($group === null || $option === null) {
                throw ValidationException::withMessages([
                    "items.{$index}.modifiers" => "\"{$choice['option']}\" is not a valid {$choice['group']} option for {$menuItem->name}.",
                ]);
            }

            $countPerGroup[$group['group']] = ($countPerGroup[$group['group']] ?? 0) + 1;

            if ($countPerGroup[$group['group']] > (int) ($group['max'] ?? 1)) {
                throw ValidationException::withMessages([
                    "items.{$index}.modifiers" => "Choose at most {$group['max']} {$group['group']} option(s) for {$menuItem->name}.",
                ]);
            }

            $priceCents = Money::toCents($option['price'] ?? 0);
            $totalCents += $priceCents;
            $resolved[] = ['group' => $group['group'], 'option' => $option['name'], 'price' => Money::fromCents($priceCents)];
        }

        foreach ($groups as $group) {
            if (($group['required'] ?? false) && ! isset($countPerGroup[$group['group']])) {
                throw ValidationException::withMessages([
                    "items.{$index}.modifiers" => "Please choose a {$group['group']} option for {$menuItem->name}.",
                ]);
            }
        }

        return [$resolved, $totalCents];
    }

    private function generateOrderNumber(Tenant $tenant): string
    {
        do {
            $suffix = '';

            for ($i = 0; $i < 6; $i++) {
                $suffix .= self::ORDER_NUMBER_ALPHABET[random_int(0, strlen(self::ORDER_NUMBER_ALPHABET) - 1)];
            }

            $orderNumber = "{$tenant->orderPrefix()}-{$suffix}";
        } while ($this->orders->numberExists($orderNumber));

        return $orderNumber;
    }
}
