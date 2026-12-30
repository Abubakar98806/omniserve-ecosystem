<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\ListKitchenOrdersRequest;
use App\Http\Resources\OrderResource;
use App\Services\OrderService;
use Illuminate\Http\JsonResponse;

class KdsController extends Controller
{
    public function __construct(private OrderService $orders) {}

    /**
     * Active kitchen orders grouped into pending / preparing / ready columns,
     * oldest first, each with an elapsed-time timer.
     */
    public function __invoke(ListKitchenOrdersRequest $request): JsonResponse
    {
        $columns = [];
        $counts = [];

        foreach ($this->orders->kitchenBoard($request->validated('branch_id')) as $status => $orders) {
            $columns[$status] = OrderResource::collection($orders)->resolve($request);
            $counts[$status] = $orders->count();
        }

        return response()->json([
            'data' => $columns,
            'meta' => [
                'counts' => $counts,
                'total' => array_sum($counts),
                'late' => collect($columns)->flatten(1)->where('timer.is_late', true)->count(),
                'server_time' => now()->toIso8601String(),
            ],
        ]);
    }
}
