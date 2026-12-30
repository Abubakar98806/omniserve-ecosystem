<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class HealthController extends Controller
{
    /**
     * Lightweight keep-alive endpoint: touches no database, cache or session.
     */
    public function __invoke(): JsonResponse
    {
        return response()
            ->json([
                'status' => 'ok',
                'timestamp' => now()->toIso8601String(),
            ])
            ->header('Cache-Control', 'no-store, max-age=0');
    }
}
