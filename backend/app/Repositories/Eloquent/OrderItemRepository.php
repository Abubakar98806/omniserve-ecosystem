<?php

namespace App\Repositories\Eloquent;

use App\Enums\OrderStatus;
use App\Models\OrderItem;
use App\Repositories\Contracts\OrderItemRepositoryInterface;
use Carbon\CarbonInterface;
use Illuminate\Support\Collection;

class OrderItemRepository implements OrderItemRepositoryInterface
{
    public function bestSellersSince(CarbonInterface $since, ?int $branchId, int $limit): Collection
    {
        return OrderItem::query()
            ->whereHas('order', fn ($query) => $query
                ->where('created_at', '>=', $since)
                ->where('status', '!=', OrderStatus::Cancelled)
                ->when($branchId, fn ($inner, int $id) => $inner->where('branch_id', $id)))
            ->toBase()
            ->selectRaw('name, SUM(quantity) as quantity, SUM(line_total) as revenue')
            ->groupBy('name')
            ->orderByDesc('quantity')
            ->limit($limit)
            ->get();
    }

    public function popularMenuItemIds(CarbonInterface $since, int $minimumSold, int $limit): Collection
    {
        return OrderItem::query()
            ->whereNotNull('menu_item_id')
            ->whereHas('order', fn ($query) => $query
                ->where('created_at', '>=', $since)
                ->where('status', '!=', OrderStatus::Cancelled))
            ->toBase()
            ->select('menu_item_id')
            ->groupBy('menu_item_id')
            ->havingRaw('SUM(quantity) >= ?', [$minimumSold])
            ->orderByRaw('SUM(quantity) DESC')
            ->limit($limit)
            ->pluck('menu_item_id')
            ->map(fn (int|string $id): int => (int) $id);
    }
}
