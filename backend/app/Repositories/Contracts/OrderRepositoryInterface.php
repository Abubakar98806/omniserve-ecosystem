<?php

namespace App\Repositories\Contracts;

use App\Models\Order;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Collection as BaseCollection;
use Illuminate\Support\LazyCollection;

/**
 * Orders of the current tenant, or of every tenant for a super admin who has
 * not picked one.
 */
interface OrderRepositoryInterface
{
    /**
     * Newest first. search looks in the order number and the customer's name.
     *
     * @param  array{status?: string|null, branch_id?: int|string|null, search?: string|null}  $filters
     * @return LengthAwarePaginator<int, Order>
     */
    public function paginate(array $filters, int $perPage): LengthAwarePaginator;

    /**
     * The same orders without pages, read in chunks: newest first, each with its
     * items, branch and tenant.
     *
     * @param  array{status?: string|null, branch_id?: int|string|null, search?: string|null}  $filters
     * @return LazyCollection<int, Order>
     */
    public function eachMatching(array $filters): LazyCollection;

    /**
     * Orders the kitchen still has to deal with, oldest first.
     *
     * @return Collection<int, Order>
     */
    public function inKitchen(?int $branchId = null): Collection;

    /**
     * Delivery orders that are ready and have no rider yet, longest waiting first.
     *
     * @return Collection<int, Order>
     */
    public function awaitingPickup(): Collection;

    /**
     * Orders on their way to the customer, with one rider or with any.
     *
     * @return Collection<int, Order>
     */
    public function outForDelivery(?int $riderId = null): Collection;

    /**
     * Delivery orders completed since this moment, by one rider or by any.
     */
    public function countDeliveredSince(CarbonInterface $since, ?int $riderId = null): int;

    /**
     * With its items and branch.
     *
     * @throws ModelNotFoundException
     */
    public function findByTrackingToken(string $trackingToken): Order;

    /**
     * The current row, locked until the transaction ends.
     *
     * @throws ModelNotFoundException
     */
    public function findForUpdate(int $id): Order;

    /**
     * Loads the items, the branch and the rider.
     */
    public function loadSummary(Order $order): Order;

    /**
     * Loads the status history with the people behind it.
     */
    public function loadHistory(Order $order): Order;

    /**
     * Loads the summary, the status history and any impersonators in it.
     */
    public function loadDetail(Order $order): Order;

    /**
     * Whether any tenant already uses this order number.
     */
    public function numberExists(string $orderNumber): bool;

    /**
     * Returns the order with its items and branch.
     *
     * @param  array<string, mixed>  $attributes
     * @param  list<array<string, mixed>>  $items
     */
    public function create(array $attributes, array $items): Order;

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function update(Order $order, array $attributes): void;

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function addStatusLog(Order $order, array $attributes): void;

    /**
     * Plain rows for reporting: tenant, branch, status, total and the times of
     * each stage.
     *
     * @return BaseCollection<int, object>
     */
    public function reportRowsSince(CarbonInterface $since, ?int $branchId = null): BaseCollection;

    /**
     * How many orders are in flight, keyed by status.
     *
     * @return BaseCollection<string, int|string>
     */
    public function countActiveByStatus(?int $branchId = null): BaseCollection;
}
