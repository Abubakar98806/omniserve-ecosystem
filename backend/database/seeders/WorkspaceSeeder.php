<?php

namespace Database\Seeders;

use App\Enums\OrderStatus;
use App\Enums\OrderType;
use App\Enums\UserRole;
use App\Models\Branch;
use App\Models\Category;
use App\Models\MenuItem;
use App\Models\Tenant;
use App\Models\User;
use App\Support\TenantContext;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Random\Engine\Mt19937;
use Random\Randomizer;

/**
 * Initial data: 2 restaurants, each with 2 branches, 3 staff accounts, 15 menu
 * items, 60 days of order history and 9 live orders, plus 1 platform super admin.
 *
 * Runs in production images, so it must not use Faker (a dev dependency).
 * Randomness is seeded for repeatable data and orders are bulk-inserted to
 * stay fast on remote databases.
 */
class WorkspaceSeeder extends Seeder
{
    /** Covers the longest dashboard period (30 days) and the one it is compared with. */
    private const HISTORY_DAYS = 60;

    /** How much quieter each day further back is, so the trends point upwards. */
    private const DAILY_GROWTH = 0.004;

    /**
     * In-flight orders: type, then how many minutes ago each was placed, started,
     * ready and picked up. Multiplied by the restaurant's kitchen_pace.
     */
    private const LIVE_ORDERS = [
        ['pickup', 1],
        ['delivery', 3],
        ['dine_in', 4],
        ['delivery', 9, 7],
        ['dine_in', 12, 9],
        ['pickup', 20, 16],
        ['delivery', 22, 19, 4],
        ['pickup', 18, 15, 2],
        ['delivery', 34, 31, 19, 11],
    ];

    private const ORDER_NUMBER_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

    private Randomizer $random;

    /**
     * How often each menu item is ordered, so some dishes sell better than others.
     *
     * @var array<int, int>
     */
    private array $demand = [];

    /**
     * The restaurant's main category. Every order has something from it.
     *
     * @var array<int, int>
     */
    private array $mains = [];

    private string $passwordHash;

    /**
     * @var list<string>
     */
    private array $customerNames = [
        'Olivia Bennett', 'Liam Carter', 'Ava Thompson', 'Noah Patel', 'Isla Murphy', 'Ethan Brooks',
        'Sophia Nguyen', 'Mason Rivera', 'Amelia Clarke', 'Lucas Kim', 'Mia Hughes', 'James O\'Connor',
        'Harper Diaz', 'Benjamin Shah', 'Ella Foster', 'Henry Walsh', 'Grace Ibrahim', 'Jack Turner',
        'Chloe Martin', 'Oscar Lewis', 'Zoe Campbell', 'Leo Fischer', 'Aria Gupta', 'Theo Ward',
        'Priya Sharma', 'Daniel Okoye', 'Hana Suzuki', 'Mateo Alvarez', 'Ruby Collins', 'Yusuf Demir',
        'Nina Petrova', 'Caleb Morgan', 'Fatima Noor', 'Owen Gallagher', 'Lena Hoffmann', 'Samuel Reed',
        'Imani Johnson', 'Felix Laurent', 'Tara Singh', 'Miles Cooper', 'Elena Ricci', 'Adam Kowalski',
        'Jade Whitaker', 'Omar Haddad', 'Sienna Blake', 'Victor Mendes', 'Alice Hartley', 'Kai Anders',
    ];

    public function run(): void
    {
        $context = app(TenantContext::class);
        $context->bypass();

        try {
            $this->passwordHash = Hash::make($this->accountPassword());

            User::query()->create([
                'tenant_id' => null,
                'name' => 'Alex Morgan',
                'email' => 'admin@omniserve.example',
                'phone' => '+1 555 0100',
                'role' => UserRole::SuperAdmin,
                'password' => $this->passwordHash,
            ]);

            foreach ($this->tenantBlueprints() as $index => $blueprint) {
                $this->random = new Randomizer(new Mt19937(20261228 + $index));
                $this->seedTenant($blueprint);
            }
        } finally {
            $context->clear();
        }
    }

    private function accountPassword(): string
    {
        $password = config('omniserve.seed_password');

        if (filled($password)) {
            return $password;
        }

        if (! app()->isProduction()) {
            return 'password';
        }

        $password = Str::password(20, symbols: false);
        $this->command?->warn("SEED_USER_PASSWORD is not set. Seeded accounts use this password: {$password}");

        return $password;
    }

    /**
     * @param  array<string, mixed>  $blueprint
     */
    private function seedTenant(array $blueprint): void
    {
        $tenant = Tenant::query()->create($blueprint['tenant']);

        $branches = collect($blueprint['branches'])
            ->map(fn (array $branch): Branch => Branch::query()->create([...$branch, 'tenant_id' => $tenant->id]));

        $staff = collect($blueprint['users'])->mapWithKeys(fn (array $user, string $role): array => [
            $role => User::query()->create([
                'tenant_id' => $tenant->id,
                'name' => $user['name'],
                'email' => "{$role}@{$tenant->slug}.example",
                'phone' => $user['phone'],
                'role' => UserRole::from($role),
                'password' => $this->passwordHash,
            ]),
        ]);

        $menuItems = collect();
        $this->demand = [];

        foreach ($blueprint['menu'] as $sortOrder => $category) {
            $categoryModel = Category::query()->create([
                'tenant_id' => $tenant->id,
                'name' => $category['name'],
                'slug' => Str::slug($category['name']),
                'sort_order' => $sortOrder,
            ]);

            foreach ($category['items'] as $itemOrder => $item) {
                $menuItems->push(MenuItem::query()->create([
                    'tenant_id' => $tenant->id,
                    'category_id' => $categoryModel->id,
                    'name' => $item['name'],
                    'slug' => Str::slug($item['name']),
                    'description' => $item['description'],
                    'price' => $item['price'],
                    'image_url' => $this->image($item['image']),
                    'modifiers' => $item['modifiers'] ?? $category['modifiers'] ?? null,
                    'prep_time_mins' => $item['prep'],
                    'sort_order' => $itemOrder,
                ]));

                $this->demand[] = $category['demand'] * max(1, 8 - 2 * $itemOrder);
            }

            if ($sortOrder === 0) {
                $this->mains = $this->demand;
            }
        }

        $this->seedOrders($tenant, $branches, $staff, $menuItems, $blueprint);
    }

    /**
     * @param  Collection<int, Branch>  $branches
     * @param  Collection<string, User>  $staff
     * @param  Collection<int, MenuItem>  $menuItems
     * @param  array<string, mixed>  $blueprint
     */
    private function seedOrders(Tenant $tenant, Collection $branches, Collection $staff, Collection $menuItems, array $blueprint): void
    {
        $now = now()->utc()->startOfMinute();
        $orders = [];

        for ($daysAgo = self::HISTORY_DAYS - 1; $daysAgo >= 0; $daysAgo--) {
            $weekday = $now->copy()->setTimezone($tenant->timezone)->subDays($daysAgo)->dayOfWeekIso;
            $count = (int) round($blueprint['orders_per_weekday'][$weekday] * (1 - $daysAgo * self::DAILY_GROWTH));

            for ($i = 0; $i < $count; $i++) {
                $orders[] = $this->historicalOrder($tenant, $branches, $menuItems, $blueprint, $now, $daysAgo, $staff['rider']->id);
            }
        }

        $customers = $this->random->shuffleArray($this->customerNames);

        foreach (self::LIVE_ORDERS as $index => $stages) {
            $orders[] = $this->liveOrder($tenant, $branches, $menuItems, $blueprint, $now, $index, $stages, $staff['rider']->id, $customers[$index]);
        }

        // In the order they were placed, as if they had come in one by one.
        $orders = collect($orders)->filter()->sortBy('row.created_at')->values()->all();

        foreach (array_chunk($orders, 200) as $chunk) {
            DB::table('orders')->insert(array_column($chunk, 'row'));
        }

        $ids = DB::table('orders')->where('tenant_id', $tenant->id)->pluck('id', 'order_number');

        $items = [];
        $logs = [];

        foreach ($orders as $order) {
            $orderId = $ids[$order['row']['order_number']];

            foreach ($order['items'] as $item) {
                $items[] = [...$item, 'order_id' => $orderId];
            }

            foreach ($this->statusLogs($order['row'], $staff) as $log) {
                $logs[] = [...$log, 'order_id' => $orderId, 'tenant_id' => $tenant->id];
            }
        }

        foreach (array_chunk($items, 200) as $chunk) {
            DB::table('order_items')->insert($chunk);
        }

        foreach (array_chunk($logs, 200) as $chunk) {
            DB::table('order_status_logs')->insert($chunk);
        }
    }

    /**
     * A completed (or cancelled) order placed during a realistic trading hour, or
     * null when that hour has yet to come today.
     *
     * @param  Collection<int, Branch>  $branches
     * @param  Collection<int, MenuItem>  $menuItems
     * @param  array<string, mixed>  $blueprint
     * @return array{row: array<string, mixed>, items: list<array<string, mixed>>}|null
     */
    private function historicalOrder(Tenant $tenant, Collection $branches, Collection $menuItems, array $blueprint, Carbon $now, int $daysAgo, int $riderId): ?array
    {
        $hour = $this->weighted($blueprint['peak_hours']);
        $placedAt = $now->copy()->setTimezone($tenant->timezone)->subDays($daysAgo)
            ->setTime($hour, $this->random->getInt(0, 59), $this->random->getInt(0, 59))
            ->utc();

        if ($placedAt->gt($now->copy()->subMinutes(90))) {
            return null;
        }

        $type = OrderType::from($this->weighted($blueprint['order_types']));
        $cancelled = $this->random->getInt(1, 25) === 1;

        $order = $this->buildOrder($tenant, $branches, $menuItems, $type, $placedAt);
        $row = $order['row'];
        $prep = $row['estimated_prep_mins'];

        $preparingAt = $this->later($placedAt, 1, 4);
        $readyAt = $this->later($preparingAt, max(1, $prep - 2), $prep + 4);

        if ($cancelled) {
            $row['status'] = OrderStatus::Cancelled->value;
            $row['cancelled_at'] = $this->ts($this->later($placedAt, 2, 8));
            $row['updated_at'] = $row['cancelled_at'];

            return ['row' => $row, 'items' => $order['items']];
        }

        $row['status'] = OrderStatus::Delivered->value;
        $row['preparing_started_at'] = $this->ts($preparingAt);
        $row['ready_at'] = $this->ts($readyAt);

        if ($type === OrderType::Delivery) {
            $dispatchedAt = $this->later($readyAt, 2, 6);
            $row['dispatched_at'] = $this->ts($dispatchedAt);
            $row['delivered_at'] = $this->ts($this->later($dispatchedAt, 9, 24));
            $row['rider_id'] = $riderId;
        } else {
            $row['delivered_at'] = $this->ts($this->later($readyAt, 1, 6));
        }

        $row['updated_at'] = $row['delivered_at'];

        return ['row' => $row, 'items' => $order['items']];
    }

    /**
     * An in-flight order, so the kitchen and the rider have work right after seeding.
     *
     * @param  Collection<int, Branch>  $branches
     * @param  Collection<int, MenuItem>  $menuItems
     * @param  array<string, mixed>  $blueprint
     * @param  list<string|int>  $stages  One of LIVE_ORDERS
     * @return array{row: array<string, mixed>, items: list<array<string, mixed>>}
     */
    private function liveOrder(Tenant $tenant, Collection $branches, Collection $menuItems, array $blueprint, Carbon $now, int $index, array $stages, int $riderId, string $customer): array
    {
        $type = OrderType::from(array_shift($stages));
        $seconds = $this->random->getInt(0, 59);
        $times = array_map(fn (int $minsAgo): Carbon => $now->copy()->subMinutes(max(1, (int) round($minsAgo * $blueprint['kitchen_pace'])))->subSeconds($seconds), $stages);
        $order = $this->buildOrder($tenant, $branches, $menuItems, $type, array_shift($times), $branches[$index % $branches->count()], $customer);

        foreach ($times as $stage => $at) {
            $status = [OrderStatus::Preparing, OrderStatus::Ready, OrderStatus::Dispatched][$stage];

            $order['row']['status'] = $status->value;
            $order['row'][$status->timestampColumn()] = $this->ts($at);
            $order['row']['updated_at'] = $this->ts($at);
        }

        if ($order['row']['status'] === OrderStatus::Dispatched->value) {
            $order['row']['rider_id'] = $riderId;
        }

        return $order;
    }

    /**
     * Pick 1-4 menu lines with valid modifiers and price the order like CheckoutService does.
     *
     * @param  Collection<int, Branch>  $branches
     * @param  Collection<int, MenuItem>  $menuItems
     * @return array{row: array<string, mixed>, items: list<array<string, mixed>>}
     */
    private function buildOrder(Tenant $tenant, Collection $branches, Collection $menuItems, OrderType $type, Carbon $placedAt, ?Branch $branch = null, ?string $customer = null): array
    {
        $branch ??= $branches[$this->weighted([0 => 58, 1 => 42])];
        $picked = $this->pickItems($this->weighted([1 => 30, 2 => 40, 3 => 20, 4 => 10]));
        $items = [];
        $subtotalCents = 0;
        $prep = 1;

        foreach ($picked as $key) {
            /** @var MenuItem $menuItem */
            $menuItem = $menuItems[$key];
            $quantity = $this->weighted([1 => 75, 2 => 20, 3 => 5]);
            [$modifiers, $modifierCents] = $this->pickModifiers($menuItem->modifiers ?? []);
            $unitCents = (int) round(((float) $menuItem->price) * 100) + $modifierCents;
            $subtotalCents += $unitCents * $quantity;
            $prep = max($prep, $menuItem->prep_time_mins);

            $items[] = [
                'menu_item_id' => $menuItem->id,
                'name' => $menuItem->name,
                'unit_price' => $unitCents / 100,
                'quantity' => $quantity,
                'modifiers' => json_encode($modifiers),
                'line_total' => $unitCents * $quantity / 100,
                'prep_time_mins' => $menuItem->prep_time_mins,
                'notes' => null,
                'created_at' => $this->ts($placedAt),
                'updated_at' => $this->ts($placedAt),
            ];
        }

        $taxCents = (int) round($subtotalCents * ((float) $tenant->tax_rate) / 100);
        $deliveryCents = $type === OrderType::Delivery ? (int) round(((float) $tenant->delivery_fee) * 100) : 0;
        $customer ??= $this->customerNames[$this->random->getInt(0, count($this->customerNames) - 1)];

        return [
            'row' => [
                'tenant_id' => $tenant->id,
                'branch_id' => $branch->id,
                'rider_id' => null,
                'order_number' => $this->orderNumber($tenant),
                'type' => $type->value,
                'status' => OrderStatus::Pending->value,
                'customer_name' => $customer,
                'customer_phone' => $tenant->currency === 'USD' ? sprintf('+1 917 555 %04d', $this->random->getInt(0, 9999)) : sprintf('+44 7700 9%05d', $this->random->getInt(0, 99999)),
                'customer_email' => Str::slug($customer, '.').'@example.com',
                'delivery_address' => $type === OrderType::Delivery ? $this->random->getInt(2, 180).' '.$this->pick($tenant->slug === 'burger-lab'
                    ? ['Bedford Ave, Brooklyn, NY', 'Spring St, New York, NY', 'Grand St, Brooklyn, NY', 'Prince St, New York, NY']
                    : ['Curtain Rd, London EC2A', 'Redchurch St, London E2', 'Union St, London SE1', 'Great Eastern St, London EC2A']) : null,
                'table_number' => $type === OrderType::DineIn ? (string) $this->random->getInt(1, 18) : null,
                'notes' => $this->random->getInt(1, 6) === 1 ? $this->pick($type === OrderType::Delivery
                    ? ['Ring the bell please', 'No cutlery needed', 'Allergy: sesame', 'Leave it at the front desk']
                    : ['Allergy: sesame', 'Extra napkins please', 'No onions, please']) : null,
                'subtotal' => $subtotalCents / 100,
                'tax' => $taxCents / 100,
                'delivery_fee' => $deliveryCents / 100,
                'total' => ($subtotalCents + $taxCents + $deliveryCents) / 100,
                'estimated_prep_mins' => $prep,
                'preparing_started_at' => null,
                'ready_at' => null,
                'dispatched_at' => null,
                'delivered_at' => null,
                'cancelled_at' => null,
                'created_at' => $this->ts($placedAt),
                'updated_at' => $this->ts($placedAt),
            ],
            'items' => $items,
        ];
    }

    /**
     * Keys of $count different menu items, starting with a main.
     *
     * @return list<int>
     */
    private function pickItems(int $count): array
    {
        $picked = [$this->weighted($this->mains)];

        while (count($picked) < $count) {
            $picked[] = $this->weighted(array_diff_key($this->demand, array_flip($picked)));
        }

        return $picked;
    }

    /**
     * Audit trail rows matching the order's timestamps.
     *
     * @param  array<string, mixed>  $row
     * @param  Collection<string, User>  $staff
     * @return list<array<string, mixed>>
     */
    private function statusLogs(array $row, Collection $staff): array
    {
        $kitchen = $staff['kitchen']->id;
        $rider = $staff['rider']->id;

        $logs = [['from_status' => null, 'to_status' => 'pending', 'user_id' => null, 'note' => 'Order placed via storefront.', 'ip_address' => '203.0.113.'.$this->random->getInt(2, 254), 'created_at' => $row['created_at']]];
        $previous = 'pending';

        $steps = [
            'preparing' => [$row['preparing_started_at'], $kitchen],
            'ready' => [$row['ready_at'], $kitchen],
            'dispatched' => [$row['dispatched_at'], $rider],
            'delivered' => [$row['delivered_at'], $row['type'] === OrderType::Delivery->value ? $rider : $kitchen],
            'cancelled' => [$row['cancelled_at'], $staff['owner']->id],
        ];

        foreach ($steps as $status => [$at, $userId]) {
            if ($at === null) {
                continue;
            }

            $logs[] = [
                'from_status' => $previous,
                'to_status' => $status,
                'user_id' => $userId,
                'note' => $status === 'cancelled' ? 'Customer requested cancellation.' : null,
                'ip_address' => $userId === $rider ? '198.51.100.'.$this->random->getInt(2, 254) : '10.20.0.'.($userId === $kitchen ? 21 : 10),
                'created_at' => $at,
            ];
            $previous = $status;
        }

        return $logs;
    }

    /**
     * Choose required modifier options and, sometimes, an optional extra.
     *
     * @param  list<array{group: string, required?: bool, max?: int, options: list<array{name: string, price: float|int}>}>  $groups
     * @return array{0: list<array{group: string, option: string, price: float}>, 1: int}
     */
    private function pickModifiers(array $groups): array
    {
        $selected = [];
        $cents = 0;

        foreach ($groups as $group) {
            if (! ($group['required'] ?? false) && $this->random->getInt(1, 10) > 3) {
                continue;
            }

            $option = $group['options'][$this->random->getInt(0, count($group['options']) - 1)];
            $selected[] = ['group' => $group['group'], 'option' => $option['name'], 'price' => (float) $option['price']];
            $cents += (int) round($option['price'] * 100);
        }

        return [$selected, $cents];
    }

    private function orderNumber(Tenant $tenant): string
    {
        $suffix = '';

        for ($i = 0; $i < 6; $i++) {
            $suffix .= self::ORDER_NUMBER_ALPHABET[$this->random->getInt(0, strlen(self::ORDER_NUMBER_ALPHABET) - 1)];
        }

        return "{$tenant->orderPrefix()}-{$suffix}";
    }

    /**
     * @template TKey of array-key
     *
     * @param  array<TKey, int>  $weights
     * @return TKey
     */
    private function weighted(array $weights): int|string
    {
        $roll = $this->random->getInt(1, array_sum($weights));

        foreach ($weights as $value => $weight) {
            $roll -= $weight;

            if ($roll <= 0) {
                return $value;
            }
        }

        return array_key_last($weights);
    }

    /**
     * @param  list<string>  $values
     */
    private function pick(array $values): string
    {
        return $values[$this->random->getInt(0, count($values) - 1)];
    }

    /**
     * Some seconds into one of the minutes between $minMins and $maxMins later.
     */
    private function later(Carbon $time, int $minMins, int $maxMins): Carbon
    {
        return $time->copy()->addSeconds($this->random->getInt($minMins * 60, $maxMins * 60 + 59));
    }

    private function ts(Carbon $time): string
    {
        return $time->copy()->utc()->format('Y-m-d H:i:s');
    }

    private function image(string $photoId): string
    {
        return "https://images.unsplash.com/photo-{$photoId}?w=800&q=80&auto=format&fit=crop";
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function tenantBlueprints(): array
    {
        $patty = ['group' => 'Patty', 'required' => true, 'max' => 1, 'options' => [
            ['name' => 'Beef', 'price' => 0], ['name' => 'Extra patty', 'price' => 3.50], ['name' => 'Plant-based', 'price' => 1.00],
        ]];
        $burgerExtras = ['group' => 'Extras', 'required' => false, 'max' => 3, 'options' => [
            ['name' => 'Smoked bacon', 'price' => 1.50], ['name' => 'Extra cheese', 'price' => 1.00],
            ['name' => 'Avocado', 'price' => 2.00], ['name' => 'Pickled jalapeños', 'price' => 0.75],
        ]];
        $burgerModifiers = [$patty, $burgerExtras];
        $wingSauce = [
            ['group' => 'Sauce', 'required' => true, 'max' => 1, 'options' => [
                ['name' => 'Classic Buffalo', 'price' => 0], ['name' => 'Smoky BBQ', 'price' => 0], ['name' => 'Garlic Parmesan', 'price' => 0.50],
            ]],
            ['group' => 'Dip', 'required' => false, 'max' => 1, 'options' => [
                ['name' => 'Ranch', 'price' => 0.75], ['name' => 'Blue cheese', 'price' => 0.75],
            ]],
        ];
        $fryModifiers = [['group' => 'Size', 'required' => true, 'max' => 1, 'options' => [
            ['name' => 'Regular', 'price' => 0], ['name' => 'Large', 'price' => 2.00],
        ]]];
        $coffeeModifiers = [
            ['group' => 'Size', 'required' => true, 'max' => 1, 'options' => [
                ['name' => 'Regular 8oz', 'price' => 0], ['name' => 'Large 12oz', 'price' => 0.60],
            ]],
            ['group' => 'Milk', 'required' => true, 'max' => 1, 'options' => [
                ['name' => 'Whole', 'price' => 0], ['name' => 'Oat', 'price' => 0.40], ['name' => 'Almond', 'price' => 0.40], ['name' => 'Skimmed', 'price' => 0],
            ]],
            ['group' => 'Extras', 'required' => false, 'max' => 2, 'options' => [
                ['name' => 'Extra shot', 'price' => 0.70], ['name' => 'Vanilla syrup', 'price' => 0.50], ['name' => 'Caramel syrup', 'price' => 0.50],
            ]],
        ];

        return [
            [
                'tenant' => [
                    'name' => 'Burger Lab',
                    'slug' => 'burger-lab',
                    'plan' => 'pro',
                    'primary_color' => '#E63946',
                    'logo_url' => 'https://ui-avatars.com/api/?name=Burger+Lab&background=E63946&color=ffffff&size=256&bold=true',
                    'currency' => 'USD',
                    'timezone' => 'America/New_York',
                    'tax_rate' => 8.88,
                    'delivery_fee' => 3.99,
                    'subscription_status' => 'active',
                ],
                'branches' => [
                    ['name' => 'Burger Lab SoHo', 'address' => '148 Spring St, New York, NY 10012', 'phone' => '+1 212 555 0142', 'latitude' => 40.7245, 'longitude' => -74.0012],
                    ['name' => 'Burger Lab Williamsburg', 'address' => '211 Bedford Ave, Brooklyn, NY 11211', 'phone' => '+1 718 555 0198', 'latitude' => 40.7172, 'longitude' => -73.9575],
                ],
                'users' => [
                    'owner' => ['name' => 'Maya Chen', 'phone' => '+1 212 555 0101'],
                    'kitchen' => ['name' => 'Marco Rossi', 'phone' => '+1 212 555 0102'],
                    'rider' => ['name' => 'Leo Martins', 'phone' => '+1 212 555 0103'],
                ],
                'order_types' => ['delivery' => 50, 'pickup' => 30, 'dine_in' => 20],
                'orders_per_weekday' => [1 => 18, 2 => 19, 3 => 21, 4 => 24, 5 => 33, 6 => 36, 7 => 28],
                'kitchen_pace' => 1,
                'peak_hours' => [11 => 6, 12 => 16, 13 => 14, 14 => 5, 15 => 2, 16 => 3, 17 => 6, 18 => 14, 19 => 17, 20 => 11, 21 => 5],
                'menu' => [
                    ['name' => 'Burgers', 'demand' => 1, 'modifiers' => $burgerModifiers, 'items' => [
                        ['name' => 'Lab Classic Smash', 'price' => 11.50, 'prep' => 9, 'image' => '1568901346375-23c9450c58cd', 'description' => 'Two smashed chuck patties, American cheese, house pickles and Lab sauce on a potato bun.'],
                        ['name' => 'Bacon Stack Double', 'price' => 14.90, 'prep' => 11, 'image' => '1553979459-d2229ba7433b', 'description' => 'Double patty, crispy maple bacon, cheddar and caramelised onions.'],
                        ['name' => 'Garden Fresh Cheeseburger', 'price' => 12.50, 'prep' => 9, 'image' => '1571091718767-18b5b1457add', 'description' => 'Sesame bun, beef patty, Swiss cheese, heirloom tomato, crisp lettuce and red onion.'],
                        ['name' => 'BBQ Bacon Deluxe', 'price' => 13.90, 'prep' => 10, 'image' => '1586190848861-99aa4a171e90', 'description' => 'Hickory BBQ glaze, smoked bacon, cheddar and crunchy onion strings.'],
                        ['name' => 'Triple Cheese Melt', 'price' => 13.50, 'prep' => 10, 'image' => '1572802419224-296b0aeee0d9', 'description' => 'Cheddar, Monterey Jack and American cheese melted over a double patty.'],
                        ['name' => 'Lab Combo Meal', 'price' => 16.90, 'prep' => 12, 'image' => '1594212699903-ec8a3eca50f5', 'description' => 'Any classic burger with skinny fries and a soft drink.', 'modifiers' => [
                            $patty,
                            ['group' => 'Drink', 'required' => true, 'max' => 1, 'options' => [
                                ['name' => 'Cola', 'price' => 0], ['name' => 'Diet cola', 'price' => 0], ['name' => 'Pink lemonade', 'price' => 0.50],
                            ]],
                        ]],
                    ]],
                    ['name' => 'Sides', 'demand' => 4, 'items' => [
                        ['name' => 'Truffle Parmesan Fries', 'price' => 6.50, 'prep' => 6, 'image' => '1573080496219-bb080dd4f877', 'description' => 'Hand-cut fries tossed in truffle oil, parmesan and parsley.', 'modifiers' => $fryModifiers],
                        ['name' => 'Skinny Fries', 'price' => 4.50, 'prep' => 5, 'image' => '1630384060421-cb20d0e0649d', 'description' => 'Crispy shoestring fries with sea salt.', 'modifiers' => $fryModifiers],
                        ['name' => 'Beer-Battered Onion Rings', 'price' => 5.90, 'prep' => 7, 'image' => '1639024471283-03518883512d', 'description' => 'Thick-cut sweet onions in a golden lager batter.'],
                    ]],
                    ['name' => 'Chicken', 'demand' => 2, 'items' => [
                        ['name' => 'Buffalo Wings (8 pc)', 'price' => 10.90, 'prep' => 12, 'image' => '1567620832903-9fc6debc209f', 'description' => 'Crispy wings tossed in your choice of sauce, with celery sticks.', 'modifiers' => $wingSauce],
                        ['name' => 'Hot Honey Wings (8 pc)', 'price' => 11.50, 'prep' => 12, 'image' => '1608039755401-742074f0548d', 'description' => 'Chilli-infused honey glaze, sesame and spring onion.'],
                        ['name' => 'Crispy Chicken Tenders', 'price' => 9.90, 'prep' => 10, 'image' => '1626082927389-6cd097cdc6ec', 'description' => 'Buttermilk-brined tenders with honey mustard.'],
                    ]],
                    ['name' => 'Bowls', 'demand' => 1, 'items' => [
                        ['name' => 'Lab Power Bowl', 'price' => 11.90, 'prep' => 7, 'image' => '1512621776951-a57141f2eefd', 'description' => 'Avocado, roasted chickpeas, sweet potato, cherry tomatoes and greens with tahini.', 'modifiers' => [
                            ['group' => 'Protein', 'required' => false, 'max' => 1, 'options' => [
                                ['name' => 'Grilled chicken', 'price' => 3.00], ['name' => 'Halloumi', 'price' => 3.00],
                            ]],
                        ]],
                    ]],
                    ['name' => 'Shakes & Drinks', 'demand' => 3, 'items' => [
                        ['name' => 'Oreo Cookie Shake', 'price' => 6.90, 'prep' => 4, 'image' => '1572490122747-3968b75cc699', 'description' => 'Vanilla custard shake blended with Oreo cookies and whipped cream.'],
                        ['name' => 'House Pink Lemonade', 'price' => 3.90, 'prep' => 2, 'image' => '1497534446932-c925b458314e', 'description' => 'Fresh-squeezed lemons, raspberry and mint.'],
                    ]],
                ],
            ],
            [
                'tenant' => [
                    'name' => 'Artisan Roasters',
                    'slug' => 'artisan-roasters',
                    'plan' => 'starter',
                    'primary_color' => '#6F4E37',
                    'logo_url' => 'https://ui-avatars.com/api/?name=Artisan+Roasters&background=6F4E37&color=ffffff&size=256&bold=true',
                    'currency' => 'GBP',
                    'timezone' => 'Europe/London',
                    'tax_rate' => 0,
                    'delivery_fee' => 2.50,
                    'subscription_status' => 'trialing',
                ],
                'branches' => [
                    ['name' => 'Shoreditch Roastery', 'address' => '42 Redchurch St, London E2 7DP', 'phone' => '+44 20 7946 0321', 'latitude' => 51.5243, 'longitude' => -0.0753],
                    ['name' => 'Borough Market Kiosk', 'address' => '8 Southwark St, London SE1 1TL', 'phone' => '+44 20 7946 0874', 'latitude' => 51.5054, 'longitude' => -0.0910],
                ],
                'users' => [
                    'owner' => ['name' => 'Hannah Wright', 'phone' => '+44 7700 900101'],
                    'kitchen' => ['name' => 'Tomás Silva', 'phone' => '+44 7700 900102'],
                    'rider' => ['name' => 'Sam Okafor', 'phone' => '+44 7700 900103'],
                ],
                'order_types' => ['pickup' => 50, 'dine_in' => 35, 'delivery' => 15],
                'orders_per_weekday' => [1 => 30, 2 => 31, 3 => 32, 4 => 33, 5 => 36, 6 => 40, 7 => 26],
                'kitchen_pace' => 0.4,
                'peak_hours' => [7 => 12, 8 => 18, 9 => 14, 10 => 8, 11 => 6, 12 => 9, 13 => 8, 14 => 5, 15 => 7, 16 => 4],
                'menu' => [
                    ['name' => 'Espresso Bar', 'demand' => 2, 'modifiers' => $coffeeModifiers, 'items' => [
                        ['name' => 'Cappuccino', 'price' => 3.60, 'prep' => 3, 'image' => '1572442388796-11668a67e53d', 'description' => 'Double shot of our seasonal espresso with velvety foamed milk.'],
                        ['name' => 'Flat White', 'price' => 3.70, 'prep' => 3, 'image' => '1541167760496-1628856ab772', 'description' => 'Ristretto double shot with silky microfoam.'],
                        ['name' => 'Caffè Latte', 'price' => 3.80, 'prep' => 3, 'image' => '1509042239860-f550ce710b93', 'description' => 'Smooth espresso with steamed milk and a thin layer of foam.'],
                        ['name' => 'Batch Brew Filter', 'price' => 2.90, 'prep' => 1, 'image' => '1514432324607-a09d9b4aefdd', 'description' => 'Rotating single-origin filter, brewed fresh every 30 minutes.', 'modifiers' => [
                            ['group' => 'Size', 'required' => true, 'max' => 1, 'options' => [
                                ['name' => 'Regular 8oz', 'price' => 0], ['name' => 'Large 12oz', 'price' => 0.60],
                            ]],
                        ]],
                        ['name' => 'Ceremonial Matcha Latte', 'price' => 4.20, 'prep' => 4, 'image' => '1515823064-d6e0c04616a7', 'description' => 'Stone-ground Uji matcha whisked to order.'],
                        ['name' => 'Chamomile Loose Leaf Tea', 'price' => 2.80, 'prep' => 2, 'image' => '1576092768241-dec231879fc3', 'description' => 'Whole chamomile flowers, steeped for four minutes.', 'modifiers' => []],
                    ]],
                    ['name' => 'Cold Drinks', 'demand' => 1, 'modifiers' => $coffeeModifiers, 'items' => [
                        ['name' => 'Iced Latte', 'price' => 4.10, 'prep' => 2, 'image' => '1461023058943-07fcbe16d735', 'description' => 'Espresso poured over ice and cold milk.'],
                        ['name' => 'Iced Mocha', 'price' => 4.40, 'prep' => 3, 'image' => '1517701604599-bb29b565090c', 'description' => 'Single-origin cacao, espresso and milk over ice.'],
                    ]],
                    ['name' => 'Bakery', 'demand' => 4, 'items' => [
                        ['name' => 'Butter Croissant', 'price' => 2.90, 'prep' => 2, 'image' => '1555507036-ab1f4038808a', 'description' => 'Laminated with French butter, baked every morning.', 'modifiers' => [
                            ['group' => 'Serve', 'required' => false, 'max' => 1, 'options' => [
                                ['name' => 'Warmed', 'price' => 0], ['name' => 'With jam & butter', 'price' => 0.80],
                            ]],
                        ]],
                        ['name' => 'Sea Salt Chocolate Cookie', 'price' => 2.50, 'prep' => 1, 'image' => '1499636136210-6f4ee915583e', 'description' => '70% dark chocolate chunks and Maldon sea salt.'],
                        ['name' => 'Fudge Brownie', 'price' => 3.20, 'prep' => 1, 'image' => '1606313564200-e75d5e30476c', 'description' => 'Dense, gooey and made with brown butter.'],
                        ['name' => 'Strawberry Yogurt Pot', 'price' => 3.50, 'prep' => 1, 'image' => '1488477181946-6428a0291777', 'description' => 'Greek yogurt, strawberry compote and honey granola.'],
                    ]],
                    ['name' => 'Breakfast', 'demand' => 2, 'items' => [
                        ['name' => 'Avocado & Egg Sourdough', 'price' => 7.90, 'prep' => 8, 'image' => '1525351484163-7529414344d8', 'description' => 'Smashed avocado, fried free-range egg and chilli on toasted sourdough.', 'modifiers' => [
                            ['group' => 'Egg', 'required' => true, 'max' => 1, 'options' => [
                                ['name' => 'Fried', 'price' => 0], ['name' => 'Poached', 'price' => 0], ['name' => 'No egg', 'price' => -1.00],
                            ]],
                            ['group' => 'Add', 'required' => false, 'max' => 2, 'options' => [
                                ['name' => 'Streaky bacon', 'price' => 1.80], ['name' => 'Halloumi', 'price' => 1.80],
                            ]],
                        ]],
                    ]],
                    ['name' => 'Retail', 'demand' => 1, 'items' => [
                        ['name' => 'Country Sourdough Loaf', 'price' => 5.50, 'prep' => 1, 'image' => '1509440159596-0249088772ff', 'description' => '48-hour fermented loaf, baked in-house.'],
                        ['name' => 'House Espresso Blend 250g', 'price' => 9.50, 'prep' => 1, 'image' => '1497935586351-b67a49e012bf', 'description' => 'Brazil and Ethiopia blend: milk chocolate, cherry and hazelnut.', 'modifiers' => [
                            ['group' => 'Grind', 'required' => true, 'max' => 1, 'options' => [
                                ['name' => 'Whole bean', 'price' => 0], ['name' => 'Espresso', 'price' => 0], ['name' => 'Filter', 'price' => 0], ['name' => 'Cafetière', 'price' => 0],
                            ]],
                        ]],
                    ]],
                ],
            ],
        ];
    }
}
