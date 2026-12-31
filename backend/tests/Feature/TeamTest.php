<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Enums\UserRole;
use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\InteractsWithWorkspaces;
use Tests\TestCase;

class TeamTest extends TestCase
{
    use InteractsWithWorkspaces, RefreshDatabase;

    protected bool $seed = true;

    /**
     * @var array<string, string>
     */
    private array $newMember = ['name' => 'Ines Duarte', 'email' => 'Ines@Burger-Lab.example', 'phone' => '+1 212 555 0104', 'role' => 'kitchen', 'password' => 'griddle42'];

    public function test_an_owner_adds_a_member_who_can_then_sign_in(): void
    {
        $owner = $this->actingAsStaff('burger-lab', UserRole::Owner);

        $this->postJson('/api/team', [...$this->newMember, 'tenant_id' => $this->tenant('artisan-roasters')->id])
            ->assertCreated()
            ->assertJsonPath('data.email', 'ines@burger-lab.example')
            ->assertJsonPath('data.role', 'kitchen')
            ->assertJsonPath('data.is_active', true)
            ->assertJsonMissingPath('data.password');

        $this->getJson('/api/team')->assertOk()->assertJsonCount(4, 'data');

        $event = AuditLog::query()->where('event', 'team.member-added')->firstOrFail();
        $this->assertSame($owner->id, $event->actor_id);
        $this->assertSame(['member' => 'Ines Duarte', 'role' => 'kitchen'], $event->metadata);

        $token = $this->signIn('ines@burger-lab.example', 'griddle42');
        $this->usingToken($token)->getJson('/api/kds/orders')->assertOk();
        $this->usingToken($token)->getJson('/api/team')->assertForbidden();
    }

    public function test_new_members_are_validated(): void
    {
        $this->actingAsStaff('burger-lab', UserRole::Owner);

        $this->postJson('/api/team', ['name' => '', 'email' => 'owner@artisan-roasters.example', 'role' => 'super_admin', 'password' => 'short'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['name', 'email' => 'already exists', 'role', 'password']);
    }

    public function test_switching_a_member_off_signs_them_out_and_keeps_them_out(): void
    {
        $rider = $this->staffUser('burger-lab', UserRole::Rider);
        $riderToken = $this->signIn($rider->email);
        $ownerToken = $this->signIn('owner@burger-lab.example');

        $this->usingToken($ownerToken)->patchJson("/api/team/{$rider->id}", ['is_active' => false])
            ->assertOk()
            ->assertJsonPath('data.is_active', false);

        $this->usingToken($riderToken)->getJson('/api/me')->assertUnauthorized();
        $this->postJson('/api/login', ['email' => $rider->email, 'password' => 'password'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email' => 'switched off']);
        $this->postJson('/api/login', ['email' => $rider->email, 'password' => 'wrong-password'])
            ->assertJsonPath('errors.email.0', 'Incorrect email or password.');

        // Their name stays on past orders, but they get no new ones.
        $order = $this->orderFor('burger-lab', OrderStatus::Ready);
        $this->usingToken($ownerToken)->patchJson("/api/orders/{$order->id}/status", ['status' => 'dispatched', 'rider_id' => $rider->id])->assertUnprocessable();

        $this->usingToken($ownerToken)->patchJson("/api/team/{$rider->id}", ['is_active' => true])->assertOk();
        $this->signIn($rider->email);
    }

    public function test_a_new_role_ends_the_sessions_opened_with_the_old_one(): void
    {
        $kitchen = $this->staffUser('burger-lab', UserRole::Kitchen);
        $kitchenToken = $this->signIn($kitchen->email);
        $ownerToken = $this->signIn('owner@burger-lab.example');

        $this->usingToken($ownerToken)->patchJson("/api/team/{$kitchen->id}", ['name' => 'Marco R.', 'phone' => null])->assertOk()->assertJsonPath('data.phone', null);
        $this->usingToken($kitchenToken)->getJson('/api/me')->assertOk()->assertJsonPath('user.name', 'Marco R.');

        $this->usingToken($ownerToken)->patchJson("/api/team/{$kitchen->id}", ['role' => 'rider'])->assertOk()->assertJsonPath('data.role', 'rider');
        $this->usingToken($kitchenToken)->getJson('/api/me')->assertUnauthorized();
    }

    public function test_a_workspace_always_keeps_an_active_owner(): void
    {
        $owner = $this->actingAsStaff('burger-lab', UserRole::Owner);

        $this->patchJson("/api/team/{$owner->id}", ['is_active' => false])->assertUnprocessable()->assertJsonValidationErrors('is_active');
        $this->patchJson("/api/team/{$owner->id}", ['role' => 'rider'])->assertUnprocessable()->assertJsonValidationErrors('role');
        $this->patchJson("/api/team/{$owner->id}", ['name' => 'Maya C.', 'role' => 'owner', 'is_active' => true])->assertOk();

        $secondOwner = User::factory()->create(['tenant_id' => $owner->tenant_id]);
        $this->patchJson("/api/team/{$secondOwner->id}", ['is_active' => false])->assertOk();
        $this->patchJson("/api/team/{$owner->id}", ['is_active' => false])->assertUnprocessable();
    }

    public function test_the_team_is_private_to_the_workspace_and_its_owners(): void
    {
        $foreigner = $this->staffUser('artisan-roasters', UserRole::Kitchen);
        $admin = $this->staffUser('', UserRole::SuperAdmin);

        $this->getJson('/api/team')->assertUnauthorized();

        $this->actingAsStaff('burger-lab', UserRole::Owner);
        $this->patchJson("/api/team/{$foreigner->id}", ['is_active' => false])->assertNotFound();
        $this->patchJson("/api/team/{$admin->id}", ['name' => 'Taken'])->assertNotFound();
        $this->patchJson("/api/team/{$foreigner->id}", [])->assertUnprocessable();

        foreach ([UserRole::Kitchen, UserRole::Rider] as $role) {
            $member = $this->actingAsStaff('burger-lab', $role);
            $this->getJson('/api/team')->assertForbidden();
            $this->postJson('/api/team', $this->newMember)->assertForbidden();
            $this->patchJson("/api/team/{$member->id}", ['role' => 'owner'])->assertForbidden();
        }
    }

    public function test_super_admins_cannot_impersonate_a_member_who_is_switched_off(): void
    {
        $rider = $this->staffUser('burger-lab', UserRole::Rider);
        $rider->update(['deactivated_at' => now()]);

        $token = $this->signIn('admin@omniserve.example');
        $this->usingToken($token)->getJson('/api/admin/tenants')->assertJsonCount(2, 'data.1.users');
        $this->usingToken($token)->postJson('/api/admin/impersonate', ['user_id' => $rider->id])->assertUnprocessable();
    }
}
