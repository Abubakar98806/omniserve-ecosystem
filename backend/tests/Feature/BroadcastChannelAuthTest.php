<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\InteractsWithWorkspaces;
use Tests\TestCase;

/**
 * Channel callbacks only run on a real broadcaster, so this test boots the
 * application with the Pusher driver (fake credentials; signing is local).
 */
class BroadcastChannelAuthTest extends TestCase
{
    use InteractsWithWorkspaces, RefreshDatabase;

    protected bool $seed = true;

    /**
     * @var array<string, string>
     */
    private array $pusherEnv = [
        'BROADCAST_CONNECTION' => 'pusher',
        'PUSHER_APP_ID' => '123456',
        'PUSHER_APP_KEY' => 'test-key',
        'PUSHER_APP_SECRET' => 'test-secret',
        'PUSHER_APP_CLUSTER' => 'mt1',
    ];

    protected function setUp(): void
    {
        foreach ($this->pusherEnv as $key => $value) {
            putenv("{$key}={$value}");
            $_ENV[$key] = $_SERVER[$key] = $value;
        }

        parent::setUp();
    }

    protected function tearDown(): void
    {
        parent::tearDown();

        foreach (array_keys($this->pusherEnv) as $key) {
            putenv($key);
            unset($_ENV[$key], $_SERVER[$key]);
        }

        putenv('BROADCAST_CONNECTION=null');
        $_ENV['BROADCAST_CONNECTION'] = $_SERVER['BROADCAST_CONNECTION'] = 'null';
    }

    public function test_staff_can_only_subscribe_to_their_own_tenant_channel(): void
    {
        $this->actingAsStaff('burger-lab', UserRole::Kitchen);
        $own = $this->tenant('burger-lab')->id;
        $other = $this->tenant('artisan-roasters')->id;

        $this->postJson('/api/broadcasting/auth', ['socket_id' => '1234.5678', 'channel_name' => "private-tenant.{$own}.orders"])
            ->assertOk()
            ->assertJsonStructure(['auth']);

        $this->postJson('/api/broadcasting/auth', ['socket_id' => '1234.5678', 'channel_name' => "private-tenant.{$other}.orders"])
            ->assertForbidden();
    }

    public function test_super_admin_can_subscribe_to_any_tenant_channel(): void
    {
        $this->actingAsStaff('', UserRole::SuperAdmin);

        $this->postJson('/api/broadcasting/auth', [
            'socket_id' => '1234.5678',
            'channel_name' => 'private-tenant.'.$this->tenant('artisan-roasters')->id.'.orders',
        ])->assertOk();
    }

    public function test_guests_cannot_authorize_channels(): void
    {
        $this->postJson('/api/broadcasting/auth', ['socket_id' => '1234.5678', 'channel_name' => 'private-tenant.1.orders'])
            ->assertUnauthorized();
    }
}
