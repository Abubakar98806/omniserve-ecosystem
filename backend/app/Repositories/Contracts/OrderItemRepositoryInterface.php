<?php

namespace App\Repositories\Contracts;

use Carbon\CarbonInterface;
use Illuminate\Support\Collection;

/**
 * Order lines, limited to the current tenant through their order.
 */
interface OrderItemRepositoryInterface
{
    /**
     * The items sold most since this moment, leaving out cancelled orders.
     *
     * @return Collection<int, object{name: string, quantity: int|string, revenue: float|string}>
     */
    public function bestSellersSince(CarbonInterface $since, ?int $branchId, int $limit): Collection;

    /**
     * Ids of the menu items sold most since this moment, leaving out cancelled
     * orders and items sold fewer than $minimumSold times.
     *
     * @return Collection<int, int>
     */
    public function popularMenuItemIds(CarbonInterface $since, int $minimumSold, int $limit): Collection;
}
