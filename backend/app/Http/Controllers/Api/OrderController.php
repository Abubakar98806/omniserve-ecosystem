<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\ListOrdersRequest;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Services\OrderService;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class OrderController extends Controller
{
    public function __construct(private OrderService $orders) {}

    /**
     * Recent orders for the dashboard order log, newest first.
     */
    public function index(ListOrdersRequest $request): AnonymousResourceCollection
    {
        return OrderResource::collection($this->orders->list($request->validated())->withQueryString());
    }

    /**
     * One order with its full audit trail (who changed what, when, from where).
     */
    public function show(Order $order): OrderResource
    {
        return new OrderResource($this->orders->detail($order));
    }
}
