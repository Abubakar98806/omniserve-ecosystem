<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class HealthCheckTest extends TestCase
{
    public function test_ping_returns_ok_without_touching_the_database(): void
    {
        $queries = 0;
        DB::listen(function () use (&$queries): void {
            $queries++;
        });

        $this->getJson('/api/ping')
            ->assertOk()
            ->assertJsonPath('status', 'ok')
            ->assertJsonStructure(['status', 'timestamp'])
            ->assertHeader('Cache-Control', 'max-age=0, no-store, private');

        $this->assertSame(0, $queries);
    }

    public function test_ping_answers_head_requests_for_uptime_monitors(): void
    {
        $this->call('HEAD', '/api/ping')->assertOk();
    }
}
