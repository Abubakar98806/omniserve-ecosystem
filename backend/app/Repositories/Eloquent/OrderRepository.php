<?php

namespace App\Repositories\Eloquent;

use App\Enums\OrderStatus;
use App\Enums\OrderType;
use App\Models\Order;
use App\Repositories\Contracts\OrderRepositoryInterface;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Collection as BaseCollection;
use Illuminate\Support\LazyCollection;

class OrderRepository implements OrderRepositoryInterface
{
    private const SUMMARY = ['items', 'branch', 'rider'];

    public function paginate(array $filters, int $perPage): LengthAwarePaginator
    {
        return $this->matching($filters)
            ->with(self::SUMMARY)
            ->latest()
            ->latest('id')
            ->paginate($perPage);
    }

    public function eachMatching(array $filters): LazyCollection
    {
        return $this->matching($filters)
            ->with(['items', 'branch', 'tenant'])
            ->lazyByIdDesc(500);
    }

    public function inKitchen(?int $branchId = null): Collection
    {
        return Order::query()
            ->whereIn('status', OrderStatus::kitchen())
            ->when($branchId, fn ($query, int $id) => $query->where('branch_id', $id))
            ->with(self::SUMMARY)
            ->oldest()
            ->oldest('id')
            ->get();
    }

    public function awaitingPickup(): Collection
    {
        return Order::query()
            ->where('type', OrderType::Delivery)
            ->where('status', OrderStatus::Ready)
            ->whereNull('rider_id')
            ->with(['items', 'branch', 'statusLogs.user'])
            ->oldest('ready_at')
            ->get();
    }

    public function outForDelivery(?int $riderId = null): Collection
    {
        return Order::query()
            ->where('status', OrderStatus::Dispatched)
            ->when($riderId, fn ($query, int $id) => $query->where('rider_id', $id))
            ->with([...self::SUMMARY, 'statusLogs.user'])
            ->oldest('dispatched_at')
            ->get();
    }

    public function countDeliveredSince(CarbonInterface $since, ?int $riderId = null): int
    {
        return Order::query()
            ->where('status', OrderStatus::Delivered)
            ->where('type', OrderType::Delivery)
            ->where('delivered_at', '>=', $since)
            ->when($riderId, fn ($query, int $id) => $query->where('rider_id', $id))
            ->count();
    }

    public function findByTrackingToken(string $trackingToken): Order
    {
        return Order::query()->where('tracking_token', $trackingToken)->with(['items', 'branch'])->firstOrFail();
    }

    public function findForUpdate(int $id): Order
    {
        return Order::query()->lockForUpdate()->findOrFail($id);
    }

    public function loadSummary(Order $order): Order
    {
        return $order->load(self::SUMMARY);
    }

    public function loadHistory(Order $order): Order
    {
        return $order->load('statusLogs.user');
    }

    public function loadDetail(Order $order): Order
    {
        return $order->load([...self::SUMMARY, 'statusLogs.user', 'statusLogs.impersonator']);
    }

    public function numberExists(string $orderNumber): bool
    {
        return Order::withoutGlobalScopes()->where('order_number', $orderNumber)->exists();
    }

    public function create(array $attributes, array $items): Order
    {
        $order = Order::query()->create($attributes);
        $order->items()->createMany($items);

        return $order->load(['items', 'branch']);
    }

    public function update(Order $order, array $attributes): void
    {
        $order->update($attributes);
    }

    public function addStatusLog(Order $order, array $attributes): void
    {
        $order->statusLogs()->create(['tenant_id' => $order->tenant_id, ...$attributes]);
    }

    public function reportRowsSince(CarbonInterface $since, ?int $branchId = null): BaseCollection
    {
        return Order::query()
            ->where('created_at', '>=', $since)
            ->when($branchId, fn ($query, int $id) => $query->where('branch_id', $id))
            ->toBase()
            ->get(['id', 'tenant_id', 'branch_id', 'status', 'total', 'created_at', 'preparing_started_at', 'ready_at', 'delivered_at']);
    }

    public function countActiveByStatus(?int $branchId = null): BaseCollection
    {
        return Order::query()
            ->active()
            ->when($branchId, fn ($query, int $id) => $query->where('branch_id', $id))
            ->toBase()
            ->selectRaw('status, COUNT(*) as aggregate')
            ->groupBy('status')
            ->pluck('aggregate', 'status');
    }

    /**
     * @param  array{status?: string|null, branch_id?: int|string|null, search?: string|null}  $filters
     * @return Builder<Order>
     */
    private function matching(array $filters): Builder
    {
        return Order::query()
            ->when($filters['status'] ?? null, fn ($query, string $status) => $query->where('status', $status))
            ->when($filters['branch_id'] ?? null, fn ($query, int|string $branchId) => $query->where('branch_id', $branchId))
            ->when($filters['search'] ?? null, fn ($query, string $search) => $query->where(fn ($inner) => $inner
                ->where('order_number', 'like', "%{$search}%")
                ->orWhere('customer_name', 'like', "%{$search}%")));
    }
}
