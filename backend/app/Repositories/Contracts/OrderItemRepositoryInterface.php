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
}
