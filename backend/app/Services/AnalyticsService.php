<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Enums\SubscriptionStatus;
use App\Enums\TenantPlan;
use App\Models\Branch;
use App\Models\Tenant;
use App\Repositories\Contracts\BranchRepositoryInterface;
use App\Repositories\Contracts\OrderItemRepositoryInterface;
use App\Repositories\Contracts\OrderRepositoryInterface;
use App\Repositories\Contracts\TenantRepositoryInterface;
use App\Support\Money;
use App\Support\TenantContext;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

/**
 * Owner dashboard metrics. A super admin who has not picked a tenant gets the
 * same metrics across every tenant plus SaaS-level figures (MRR, plans).
 *
 * The window is whole days in the workspace's own time zone, today included. It
 * is compared with the same number of days before it, up to the same time of day,
 * so a morning is never measured against a full day.
 *
 * Orders in the window are read once as plain rows and aggregated in PHP so
 * hour/day buckets respect each tenant's timezone on any SQL engine.
 */
class AnalyticsService
{
    private const DEFAULT_DAYS = 7;

    private const TOP_ITEMS = 5;

    public function __construct(
        private OrderRepositoryInterface $orders,
        private OrderItemRepositoryInterface $orderItems,
        private BranchRepositoryInterface $branches,
        private TenantRepositoryInterface $tenants,
        private TenantContext $context,
    ) {}

    /**
     * @param  array{days?: int|string|null, branch_id?: int|string|null}  $filters
     * @return array<string, mixed>
     */
    public function overview(array $filters): array
    {
        $days = (int) ($filters['days'] ?? self::DEFAULT_DAYS);
        $branchId = $filters['branch_id'] ?? null;
        $now = now()->startOfSecond();
        $crossTenant = $this->context->isBypassed();
        $tenant = $this->context->tenant();

        /** @var Collection<int, Tenant> $tenants */
        $tenants = $crossTenant ? $this->tenants->all()->keyBy('id') : collect([$tenant->getKey() => $tenant]);

        $displayTimezone = $crossTenant ? 'UTC' : $tenant->timezone;

        $localNow = $now->copy()->setTimezone($displayTimezone);
        $since = $localNow->copy()->startOfDay()->subDays($days - 1)->utc();
        $previousSince = $localNow->copy()->startOfDay()->subDays($days * 2 - 1)->utc();
        $previousUntil = $localNow->copy()->subDays($days)->utc();

        [$rows, $earlierRows] = $this->orders->reportRowsSince($previousSince, $branchId)
            ->map(fn (object $row): object => $this->normaliseRow($row, $tenants))
            ->partition(fn (object $row): bool => $row->created_at->gte($since));

        $previousRows = $earlierRows->filter(fn (object $row): bool => $row->created_at->lte($previousUntil));
        $revenueRows = $rows->where('status', '!==', OrderStatus::Cancelled->value);

        return [
            'meta' => [
                'scope' => $crossTenant ? 'platform' : 'tenant',
                'tenant' => $tenant?->slug,
                'currency' => $tenant?->currency,
                'timezone' => $displayTimezone,
                'days' => $days,
                'from' => $since->toIso8601String(),
                'to' => $now->toIso8601String(),
                'branch_id' => $branchId,
            ],
            'summary' => $this->summary($rows, $revenueRows),
            'previous' => $this->previousPeriod($previousRows),
            'branches' => $this->branchBreakdown($revenueRows, $branchId),
            'prep_time' => $this->prepTimes($rows),
            'peak_hours' => $this->peakHours($revenueRows),
            'revenue_by_day' => $this->revenueByDay($revenueRows, $earlierRows, $since, $now, $displayTimezone, $days),
            'top_items' => $this->topItems($since, $branchId),
            'active_orders' => $this->activeOrders($branchId),
            'saas' => $crossTenant ? $this->saasMetrics($tenants, $revenueRows) : null,
        ];
    }

    /**
     * Parse timestamps and money once, and attach the tenant-local hour and date.
     *
     * @param  Collection<int, Tenant>  $tenants
     */
    private function normaliseRow(object $row, Collection $tenants): object
    {
        $timezone = $tenants->get($row->tenant_id)?->timezone ?? 'UTC';
        $createdAt = Carbon::parse($row->created_at, 'UTC');
        $local = $createdAt->copy()->setTimezone($timezone);

        return (object) [
            'tenant_id' => (int) $row->tenant_id,
            'branch_id' => (int) $row->branch_id,
            'status' => $row->status,
            'total_cents' => Money::toCents($row->total),
            'created_at' => $createdAt,
            'preparing_started_at' => $row->preparing_started_at ? Carbon::parse($row->preparing_started_at, 'UTC') : null,
            'ready_at' => $row->ready_at ? Carbon::parse($row->ready_at, 'UTC') : null,
            'delivered_at' => $row->delivered_at ? Carbon::parse($row->delivered_at, 'UTC') : null,
            'local_hour' => (int) $local->format('G'),
        ];
    }

    /**
     * @param  Collection<int, object>  $rows
     * @param  Collection<int, object>  $revenueRows
     * @return array<string, int|float>
     */
    private function summary(Collection $rows, Collection $revenueRows): array
    {
        $revenueCents = $revenueRows->sum('total_cents');
        $cancelled = $rows->where('status', OrderStatus::Cancelled->value)->count();

        return [
            'revenue' => Money::fromCents($revenueCents),
            'orders' => $rows->count(),
            'completed_orders' => $rows->where('status', OrderStatus::Delivered->value)->count(),
            'cancelled_orders' => $cancelled,
            'cancellation_rate' => $rows->isEmpty() ? 0.0 : round($cancelled / $rows->count() * 100, 1),
            'average_order_value' => $revenueRows->isEmpty() ? 0.0 : Money::fromCents(intdiv($revenueCents, $revenueRows->count())),
        ];
    }

    /**
     * The figures the dashboard compares against.
     *
     * @param  Collection<int, object>  $rows
     * @return array{revenue: float, orders: int, average_order_value: float, average_prep_mins: float|null}
     */
    private function previousPeriod(Collection $rows): array
    {
        $summary = $this->summary($rows, $rows->where('status', '!==', OrderStatus::Cancelled->value));

        return [
            'revenue' => $summary['revenue'],
            'orders' => $summary['orders'],
            'average_order_value' => $summary['average_order_value'],
            'average_prep_mins' => $this->prepTimes($rows)['average_prep_mins'],
        ];
    }

    /**
     * @param  Collection<int, object>  $revenueRows
     * @return list<array<string, mixed>>
     */
    private function branchBreakdown(Collection $revenueRows, ?int $branchId): array
    {
        $byBranch = $revenueRows->groupBy('branch_id');

        return $this->branches->all($branchId)
            ->map(function (Branch $branch) use ($byBranch): array {
                $rows = $byBranch->get($branch->id, collect());
                $revenueCents = $rows->sum('total_cents');

                return [
                    'branch_id' => $branch->id,
                    'tenant_id' => $branch->tenant_id,
                    'name' => $branch->name,
                    'revenue' => Money::fromCents($revenueCents),
                    'orders' => $rows->count(),
                    'average_order_value' => $rows->isEmpty() ? 0.0 : Money::fromCents(intdiv($revenueCents, $rows->count())),
                ];
            })
            ->sortByDesc('revenue')
            ->values()
            ->all();
    }

    /**
     * @param  Collection<int, object>  $rows
     * @return array<string, int|float|null>
     */
    private function prepTimes(Collection $rows): array
    {
        $averageMinutes = function (Collection $pairs): ?float {
            return $pairs->isEmpty() ? null : round($pairs->avg() / 60, 1);
        };

        $prep = $rows->filter(fn (object $row): bool => $row->preparing_started_at && $row->ready_at)
            ->map(fn (object $row): float => $row->preparing_started_at->diffInSeconds($row->ready_at));

        $wait = $rows->filter(fn (object $row): bool => $row->preparing_started_at !== null)
            ->map(fn (object $row): float => $row->created_at->diffInSeconds($row->preparing_started_at));

        $fulfilment = $rows->filter(fn (object $row): bool => $row->delivered_at !== null)
            ->map(fn (object $row): float => $row->created_at->diffInSeconds($row->delivered_at));

        return [
            'average_prep_mins' => $averageMinutes($prep),
            'average_queue_wait_mins' => $averageMinutes($wait),
            'average_fulfilment_mins' => $averageMinutes($fulfilment),
            'sample_size' => $prep->count(),
        ];
    }

    /**
     * @param  Collection<int, object>  $revenueRows
     * @return array{peak_hour: int|null, hours: list<array{hour: int, label: string, orders: int, revenue: float}>}
     */
    private function peakHours(Collection $revenueRows): array
    {
        $byHour = $revenueRows->groupBy('local_hour');

        $hours = collect(range(0, 23))->map(fn (int $hour): array => [
            'hour' => $hour,
            'label' => sprintf('%02d:00', $hour),
            'orders' => $byHour->get($hour, collect())->count(),
            'revenue' => Money::fromCents($byHour->get($hour, collect())->sum('total_cents')),
        ]);

        $peak = $hours->sortByDesc('orders')->first();

        return [
            'peak_hour' => $peak && $peak['orders'] > 0 ? $peak['hour'] : null,
            'hours' => $hours->all(),
        ];
    }

    /**
     * previous_revenue is that of the same day one period earlier, all of it.
     *
     * @param  Collection<int, object>  $revenueRows
     * @param  Collection<int, object>  $earlierRows
     * @return list<array{date: string, orders: int, revenue: float, previous_revenue: float}>
     */
    private function revenueByDay(Collection $revenueRows, Collection $earlierRows, Carbon $since, Carbon $now, string $timezone, int $days): array
    {
        $localDate = fn (object $row): string => $row->created_at->copy()->setTimezone($timezone)->toDateString();
        $byDate = $revenueRows->groupBy($localDate);
        $earlierByDate = $earlierRows->where('status', '!==', OrderStatus::Cancelled->value)->groupBy($localDate);

        $result = [];
        $cursor = $since->copy()->setTimezone($timezone)->startOfDay();
        $end = $now->copy()->setTimezone($timezone)->startOfDay();

        while ($cursor->lte($end)) {
            $date = $cursor->toDateString();
            $rows = $byDate->get($date, collect());
            $earlierRowsOfDay = $earlierByDate->get($cursor->copy()->subDays($days)->toDateString(), collect());

            $result[] = [
                'date' => $date,
                'orders' => $rows->count(),
                'revenue' => Money::fromCents($rows->sum('total_cents')),
                'previous_revenue' => Money::fromCents($earlierRowsOfDay->sum('total_cents')),
            ];
            $cursor->addDay();
        }

        return $result;
    }

    /**
     * @return list<array{name: string, quantity: int, revenue: float}>
     */
    private function topItems(Carbon $since, ?int $branchId): array
    {
        return $this->orderItems->bestSellersSince($since, $branchId, self::TOP_ITEMS)
            ->map(fn (object $row): array => [
                'name' => $row->name,
                'quantity' => (int) $row->quantity,
                'revenue' => round((float) $row->revenue, 2),
            ])
            ->all();
    }

    /**
     * @return array<string, int>
     */
    private function activeOrders(?int $branchId): array
    {
        $counts = $this->orders->countActiveByStatus($branchId);

        $result = [];

        foreach (OrderStatus::active() as $status) {
            $result[$status->value] = (int) ($counts[$status->value] ?? 0);
        }

        $result['total'] = array_sum($result);

        return $result;
    }

    /**
     * @param  Collection<int, Tenant>  $tenants
     * @param  Collection<int, object>  $revenueRows
     * @return array<string, mixed>
     */
    private function saasMetrics(Collection $tenants, Collection $revenueRows): array
    {
        $byTenant = $revenueRows->groupBy('tenant_id');
        $paying = $tenants->filter(fn (Tenant $tenant): bool => in_array(
            $tenant->subscription_status,
            [SubscriptionStatus::Active, SubscriptionStatus::PastDue],
            true,
        ));

        return [
            'tenants_total' => $tenants->count(),
            'by_plan' => collect(TenantPlan::cases())
                ->mapWithKeys(fn (TenantPlan $plan): array => [$plan->value => $tenants->where('plan', $plan)->count()])
                ->all(),
            'by_subscription_status' => collect(SubscriptionStatus::cases())
                ->mapWithKeys(fn (SubscriptionStatus $status): array => [$status->value => $tenants->where('subscription_status', $status)->count()])
                ->all(),
            'mrr' => round($paying->sum(fn (Tenant $tenant): float => $tenant->plan->monthlyPrice()), 2),
            'tenants' => $tenants->values()->map(fn (Tenant $tenant): array => [
                'id' => $tenant->id,
                'name' => $tenant->name,
                'slug' => $tenant->slug,
                'plan' => $tenant->plan->value,
                'subscription_status' => $tenant->subscription_status->value,
                'primary_color' => $tenant->primary_color,
                'logo_url' => $tenant->logo_url,
                'currency' => $tenant->currency,
                'revenue' => Money::fromCents($byTenant->get($tenant->id, collect())->sum('total_cents')),
                'orders' => $byTenant->get($tenant->id, collect())->count(),
            ])->all(),
        ];
    }
}
