<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateOrderStatusRequest;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Services\OrderStatusService;

class OrderStatusController extends Controller
{
    public function __construct(private OrderStatusService $orderStatuses) {}

    /**
     * Move an order to a new status. The route-bound order is tenant-scoped,
     * so another tenant's order id resolves to a 404.
     */
    public function __invoke(UpdateOrderStatusRequest $request, Order $order): OrderResource
    {
        return new OrderResource($this->orderStatuses->change(
            order: $order,
            target: $request->targetStatus(),
            actor: $request->user(),
            riderId: $request->validated('rider_id'),
            note: $request->validated('note'),
            ipAddress: $request->ip(),
        ));
    }
}
