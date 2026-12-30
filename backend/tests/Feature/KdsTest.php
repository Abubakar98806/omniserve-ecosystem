<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\InteractsWithWorkspaces;
use Tests\TestCase;

class KdsTest extends TestCase
{
    use InteractsWithWorkspaces, RefreshDatabase;

    protected bool $seed = true;

    public function test_kds_groups_active_orders_with_timers(): void
    {
        $this->actingAsStaff('burger-lab', UserRole::Kitchen);

        $this->getJson('/api/kds/orders')
            ->assertOk()
            ->assertJsonPath('meta.counts', ['pending' => 2, 'preparing' => 2, 'ready' => 0])
            ->assertJsonPath('meta.total', 4)
            ->assertJsonCount(2, 'data.pending')
            ->assertJsonCount(2, 'data.preparing')
            ->assertJsonCount(0, 'data.ready')
            ->assertJsonStructure([
                'data' => ['pending' => [['id', 'order_number', 'status', 'items', 'branch', 'timer' => [
                    'stage_elapsed_seconds', 'total_elapsed_seconds', 'target_seconds', 'is_late',
                ]]]],
                'meta' => ['counts', 'late', 'server_time'],
            ]);
    }

    public function test_kds_can_be_filtered_by_branch(): void
    {
        $this->actingAsStaff('burger-lab', UserRole::Owner);
        $branchId = $this->tenant('burger-lab')->branches()->orderBy('id')->first()->id;

        $orders = collect($this->getJson("/api/kds/orders?branch_id={$branchId}")->assertOk()->json('data'))->flatten(1);

        $this->assertNotEmpty($orders);
        $this->assertSame([$branchId], $orders->pluck('branch.id')->unique()->values()->all());
    }

    public function test_riders_and_guests_cannot_open_the_kds(): void
    {
        $this->getJson('/api/kds/orders')->assertUnauthorized();

        $this->actingAsStaff('burger-lab', UserRole::Rider);
        $this->getJson('/api/kds/orders')->assertForbidden();
    }
}
