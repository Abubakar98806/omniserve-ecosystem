<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreStorefrontOrderRequest;
use App\Http\Resources\BranchResource;
use App\Http\Resources\CategoryResource;
use App\Http\Resources\OrderResource;
use App\Http\Resources\TenantResource;
use App\Http\Resources\TrackedOrderResource;
use App\Services\CheckoutService;
use App\Services\MenuService;
use App\Services\OrderService;
use App\Services\WorkspaceService;
use App\Support\TenantContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;

class StorefrontController extends Controller
{
    /**
     * The tenant's public menu, branding and open branches.
     */
    public function menu(TenantContext $context, MenuService $menu, WorkspaceService $workspaces): JsonResponse
    {
        return response()->json([
            'tenant' => new TenantResource($context->tenant()),
            'branches' => BranchResource::collection($workspaces->openBranches()),
            'categories' => CategoryResource::collection($menu->forCustomers()),
            'popular_item_ids' => $menu->popularItemIds(),
        ]);
    }

    /**
     * Public checkout: create the order and broadcast it to the tenant's KDS.
     */
    public function store(StoreStorefrontOrderRequest $request, TenantContext $context, CheckoutService $checkout): JsonResponse
    {
        $order = $checkout->placeOrder($context->tenant(), $request->validated(), $request->ip());

        return (new OrderResource($order))
            ->additional(['tracking' => ['token' => $order->tracking_token]])
            ->response()
            ->setStatusCode(Response::HTTP_CREATED);
    }

    /**
     * Status of one order for the customer who placed it. The unguessable token
     * from checkout is the only key; order numbers and ids are not accepted.
     */
    public function track(string $trackingToken, OrderService $orders): TrackedOrderResource
    {
        return new TrackedOrderResource($orders->track($trackingToken));
    }
}
