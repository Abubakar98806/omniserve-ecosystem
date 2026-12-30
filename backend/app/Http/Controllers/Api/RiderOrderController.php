<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\OrderResource;
use App\Services\OrderService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RiderOrderController extends Controller
{
    public function __construct(private OrderService $orders) {}

    /**
     * Delivery jobs for the rider app: ready orders waiting for pickup and the
     * orders currently out with this rider (owners see every rider's jobs).
     * Each order carries its status audit trail for the rider's detail screen.
     */
    public function __invoke(Request $request): JsonResponse
    {
        $jobs = $this->orders->deliveryJobs($request->user());

        return response()->json([
            'data' => [
                'available' => OrderResource::collection($jobs['available'])->resolve($request),
                'assigned' => OrderResource::collection($jobs['assigned'])->resolve($request),
            ],
            'meta' => [
                'available_count' => $jobs['available']->count(),
                'assigned_count' => $jobs['assigned']->count(),
                'delivered_today' => $jobs['delivered_today'],
                'server_time' => now()->toIso8601String(),
            ],
        ]);
    }
}
