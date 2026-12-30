<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Enums\UserRole;
use App\Models\PersonalAccessToken;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\Concerns\InteractsWithWorkspaces;
use Tests\TestCase;

class ImpersonationTest extends TestCase
{
    use InteractsWithWorkspaces, RefreshDatabase;

    protected bool $seed = true;

    public function test_only_super_admins_reach_the_admin_endpoints(): void
    {
        $this->postJson('/api/admin/impersonate', ['tenant_slug' => 'burger-lab', 'role' => 'owner'])->assertUnauthorized();

        foreach (['owner', 'kitchen', 'rider'] as $role) {
            $token = $this->signIn("{$role}@burger-lab.example");

            $this->usingToken($token)->postJson('/api/admin/impersonate', ['tenant_slug' => 'burger-lab', 'role' => 'kitchen'])->assertForbidden();
            $this->usingToken($token)->postJson('/api/admin/stop-impersonation')->assertForbidden();
            $this->usingToken($token)->getJson('/api/admin/tenants')->assertForbidden();
            $this->usingToken($token)->getJson('/api/admin/audit-logs')->assertForbidden();
        }

        $this->assertDatabaseMissing('audit_logs', ['event' => 'impersonation.started']);
    }

    public function test_an_impersonation_token_has_the_target_role_and_expires_within_the_hour(): void
    {
        $this->freezeSecond();
        $admin = $this->staffUser('', UserRole::SuperAdmin);
        $kitchen = $this->staffUser('burger-lab', UserRole::Kitchen);

        $response = $this->usingToken($this->signIn('admin@omniserve.example'))
            ->postJson('/api/admin/impersonate', ['user_id' => $kitchen->id])
            ->assertOk()
            ->assertJsonPath('user.id', $kitchen->id)
            ->assertJsonPath('tenant.slug', 'burger-lab')
            ->assertJsonPath('impersonation.impersonator.id', $admin->id);

        $this->assertTrue(Carbon::parse($response->json('expires_at'))->equalTo(now()->addHour()));
        $this->assertSame(['kitchen', 'impersonated'], PersonalAccessToken::query()->findOrFail($response->json('impersonation.id'))->abilities);
        $this->assertDatabaseHas('audit_logs', [
            'event' => 'impersonation.started',
            'actor_id' => $kitchen->id,
            'impersonator_id' => $admin->id,
            'tenant_id' => $kitchen->tenant_id,
            'ip_address' => '127.0.0.1',
        ]);

        $token = $response->json('token');
        $this->usingToken($token)->getJson('/api/me')->assertOk()->assertJsonPath('impersonation.impersonator.name', $admin->name);
        $this->usingToken($token)->getJson('/api/kds/orders')->assertOk();
        $this->usingToken($token)->getJson('/api/analytics/overview')->assertForbidden();
        $this->usingToken($token)->postJson('/api/admin/impersonate', ['tenant_slug' => 'burger-lab', 'role' => 'owner'])->assertForbidden();
        $this->usingToken($token)->postJson('/api/admin/stop-impersonation')->assertForbidden();
    }

    public function test_changes_made_while_impersonating_name_the_super_admin(): void
    {
        $admin = $this->staffUser('', UserRole::SuperAdmin);
        $owner = $this->staffUser('burger-lab', UserRole::Owner);
        $order = $this->orderFor('burger-lab', OrderStatus::Pending);
        $token = $this->impersonate('burger-lab', 'owner')['token'];

        $this->usingToken($token)->patchJson("/api/orders/{$order->id}/status", ['status' => 'preparing'])->assertOk();
        $this->usingToken($token)->patchJson('/api/workspace', ['delivery_fee' => 4.5])->assertOk();

        $this->assertDatabaseHas('order_status_logs', ['order_id' => $order->id, 'to_status' => 'preparing', 'user_id' => $owner->id, 'impersonator_id' => $admin->id, 'ip_address' => '127.0.0.1']);
        $this->assertDatabaseHas('audit_logs', ['event' => 'workspace.updated', 'actor_id' => $owner->id, 'impersonator_id' => $admin->id]);

        $this->usingToken($this->signIn('owner@burger-lab.example'))
            ->getJson("/api/orders/{$order->id}")
            ->assertJsonPath('data.status_logs.1.impersonator.name', $admin->name);
    }

    public function test_stopping_revokes_the_token_and_is_audited(): void
    {
        $session = $this->impersonate('artisan-roasters', 'rider', $adminToken);

        $this->usingToken($adminToken)
            ->postJson('/api/admin/stop-impersonation', ['impersonation_id' => $session['impersonation']['id']])
            ->assertOk()
            ->assertJsonPath('ended', 1);

        $this->usingToken($session['token'])->getJson('/api/me')->assertUnauthorized();
        $this->usingToken($adminToken)->getJson('/api/admin/audit-logs')
            ->assertOk()
            ->assertJsonPath('data.0.event', 'impersonation.stopped')
            ->assertJsonPath('data.0.impersonator.name', 'Alex Morgan')
            ->assertJsonPath('data.1.event', 'impersonation.started')
            ->assertJsonPath('data.1.ip_address', '127.0.0.1');
    }

    public function test_a_super_admin_signing_out_ends_open_impersonations(): void
    {
        $session = $this->impersonate('burger-lab', 'owner', $adminToken);

        $this->usingToken($adminToken)->postJson('/api/logout')->assertOk();

        $this->usingToken($session['token'])->getJson('/api/me')->assertUnauthorized();
    }

    public function test_invalid_targets_are_refused(): void
    {
        $admin = $this->staffUser('', UserRole::SuperAdmin);
        $token = $this->signIn('admin@omniserve.example');

        $this->usingToken($token)->postJson('/api/admin/impersonate', [])->assertUnprocessable();
        $this->usingToken($token)->postJson('/api/admin/impersonate', ['user_id' => $admin->id])->assertUnprocessable();
        $this->usingToken($token)->postJson('/api/admin/impersonate', ['tenant_slug' => 'burger-lab', 'role' => 'super_admin'])->assertUnprocessable();
        $this->usingToken($token)->postJson('/api/admin/impersonate', ['tenant_slug' => 'nowhere', 'role' => 'owner'])->assertUnprocessable();

        $this->tenant('burger-lab')->update(['subscription_status' => 'cancelled']);
        $this->usingToken($token)->postJson('/api/admin/impersonate', ['tenant_slug' => 'burger-lab', 'role' => 'owner'])->assertStatus(402);
    }

    public function test_super_admins_list_workspaces_with_their_members(): void
    {
        $this->usingToken($this->signIn('admin@omniserve.example'))
            ->getJson('/api/admin/tenants')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.1.slug', 'burger-lab')
            ->assertJsonCount(3, 'data.1.users')
            ->assertJsonMissingPath('data.1.users.0.password');
    }

    /**
     * @return array<string, mixed>
     */
    private function impersonate(string $slug, string $role, ?string &$adminToken = null): array
    {
        $adminToken = $this->signIn('admin@omniserve.example');

        return $this->usingToken($adminToken)
            ->postJson('/api/admin/impersonate', ['tenant_slug' => $slug, 'role' => $role])
            ->assertOk()
            ->json();
    }
}
