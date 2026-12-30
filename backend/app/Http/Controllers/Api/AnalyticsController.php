<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\AnalyticsOverviewRequest;
use App\Services\AnalyticsService;
use Illuminate\Http\JsonResponse;

class AnalyticsController extends Controller
{
    public function __construct(private AnalyticsService $analytics) {}

    /**
     * Dashboard metrics for an owner, or for the whole platform when a super
     * admin has not picked a tenant.
     */
    public function __invoke(AnalyticsOverviewRequest $request): JsonResponse
    {
        return response()->json($this->analytics->overview($request->validated()));
    }
}
