<?php

namespace App\Support;

use App\Models\Tenant;

/**
 * What a client needs to listen for live order events over Pusher (or a
 * Pusher-compatible server).
 */
final class RealtimeConnection
{
    /**
     * @return array<string, mixed>
     */
    public static function for(?Tenant $tenant): array
    {
        $pusher = config('broadcasting.connections.pusher');

        return [
            'driver' => config('broadcasting.default'),
            'key' => $pusher['key'] ?? null,
            'cluster' => $pusher['options']['cluster'] ?? null,
            'host' => $pusher['options']['host'] ?? null,
            'port' => isset($pusher['options']['port']) ? (int) $pusher['options']['port'] : null,
            'scheme' => $pusher['options']['scheme'] ?? null,
            'auth_endpoint' => url('/api/broadcasting/auth'),
            'channel' => $tenant ? 'private-'.$tenant->ordersChannel() : null,
            'events' => ['order.created', 'order.status-updated'],
        ];
    }
}
