<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Category;
use App\Models\PersonalAccessToken;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Notification;
use Tests\Concerns\InteractsWithWorkspaces;
use Tests\TestCase;

class AuthenticationTest extends TestCase
{
    use InteractsWithWorkspaces, RefreshDatabase;

    protected bool $seed = true;

    public function test_every_role_signs_in_with_email_and_password(): void
    {
        $accounts = [
            'owner@burger-lab.example' => ['owner', 'burger-lab'],
            'kitchen@burger-lab.example' => ['kitchen', 'burger-lab'],
            'rider@artisan-roasters.example' => ['rider', 'artisan-roasters'],
            'admin@omniserve.example' => ['super_admin', null],
        ];

        foreach ($accounts as $email => [$role, $slug]) {
            $token = $this->postJson('/api/login', ['email' => strtoupper($email), 'password' => 'password'])
                ->assertOk()
                ->assertJsonPath('token_type', 'Bearer')
                ->assertJsonPath('user.role', $role)
                ->assertJsonPath('tenant.slug', $slug)
                ->assertJsonPath('impersonation', null)
                ->assertJsonStructure(['token', 'expires_at', 'realtime' => ['driver', 'channel', 'events']])
                ->json('token');

            $this->usingToken($token)->getJson('/api/me')
                ->assertOk()
                ->assertJsonPath('user.email', $email)
                ->assertJsonPath('impersonation', null);
        }
    }

    public function test_wrong_credentials_give_one_message_for_known_and_unknown_emails(): void
    {
        foreach (['owner@burger-lab.example', 'nobody@burger-lab.example'] as $email) {
            $this->postJson('/api/login', ['email' => $email, 'password' => 'wrong-password'])
                ->assertUnprocessable()
                ->assertJsonPath('errors.email.0', 'Incorrect email or password.');
        }

        $this->assertSame(0, PersonalAccessToken::query()->count());
    }

    public function test_sign_in_attempts_are_limited_per_account(): void
    {
        for ($attempt = 0; $attempt < 10; $attempt++) {
            $this->withServerVariables(['REMOTE_ADDR' => "203.0.113.{$attempt}"])
                ->postJson('/api/login', ['email' => 'owner@burger-lab.example', 'password' => 'wrong'])
                ->assertUnprocessable();
        }

        $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.99'])
            ->postJson('/api/login', ['email' => 'owner@burger-lab.example', 'password' => 'password'])
            ->assertTooManyRequests()
            ->assertHeader('Retry-After');
    }

    public function test_remember_me_extends_the_token(): void
    {
        $this->freezeSecond();
        $credentials = ['email' => 'owner@burger-lab.example', 'password' => 'password'];

        $short = $this->postJson('/api/login', $credentials)->json('expires_at');
        $long = $this->postJson('/api/login', [...$credentials, 'remember' => true])->json('expires_at');

        $this->assertTrue(Carbon::parse($short)->equalTo(now()->addHours(12)));
        $this->assertTrue(Carbon::parse($long)->equalTo(now()->addDays(30)));
    }

    public function test_cancelled_workspaces_cannot_sign_in(): void
    {
        $this->tenant('burger-lab')->update(['subscription_status' => 'cancelled']);

        $this->postJson('/api/login', ['email' => 'owner@burger-lab.example', 'password' => 'password'])->assertStatus(402);
    }

    public function test_logout_revokes_only_the_current_token(): void
    {
        $first = $this->signIn('kitchen@burger-lab.example');
        $second = $this->signIn('kitchen@burger-lab.example');

        $this->usingToken($first)->postJson('/api/logout')->assertOk();

        $this->usingToken($first)->getJson('/api/me')->assertUnauthorized();
        $this->usingToken($second)->getJson('/api/me')->assertOk();
    }

    public function test_passwordless_and_reset_endpoints_are_gone(): void
    {
        $this->postJson('/api/demo-login', ['tenant_slug' => 'burger-lab', 'role' => 'owner'])->assertNotFound();
        $this->postJson('/api/demo/reset')->assertNotFound();
    }

    public function test_registration_creates_a_ready_to_use_workspace(): void
    {
        $response = $this->postJson('/api/register', $this->registration())
            ->assertCreated()
            ->assertJsonPath('user.role', 'owner')
            ->assertJsonPath('user.email', 'dana@harbour.example')
            ->assertJsonPath('tenant.slug', 'harbour-kitchen')
            ->assertJsonPath('tenant.plan', 'pro')
            ->assertJsonPath('tenant.currency', 'GBP')
            ->assertJsonPath('tenant.timezone', 'Europe/London')
            ->assertJsonPath('tenant.subscription_status', 'trialing')
            ->assertJsonCount(1, 'tenant.branches');

        $tenantId = $response->json('tenant.id');
        $this->assertSame(1, Branch::withoutGlobalScopes()->where('tenant_id', $tenantId)->count());
        $this->assertSame(5, Category::withoutGlobalScopes()->where('tenant_id', $tenantId)->count());
        $this->assertDatabaseHas('audit_logs', ['event' => 'workspace.registered', 'tenant_id' => $tenantId]);

        $token = $response->json('token');
        $this->usingToken($token)->getJson('/api/analytics/overview')->assertOk()->assertJsonPath('summary.orders', 0);
        $this->usingToken($token)->getJson('/api/orders')->assertOk()->assertJsonPath('meta.total', 0);
        $this->usingToken($token)->getJson('/api/kds/orders', ['X-Tenant-Slug' => 'burger-lab'])->assertForbidden();

        $this->signIn('dana@harbour.example', 'anchor2026');
    }

    public function test_registration_gives_same_named_restaurants_their_own_slug(): void
    {
        $this->postJson('/api/register', $this->registration(['restaurant_name' => 'Burger Lab']))
            ->assertCreated()
            ->assertJsonPath('tenant.slug', 'burger-lab-2');

        $this->postJson('/api/register', $this->registration(['restaurant_name' => '寿司', 'email' => 'sushi@harbour.example']))
            ->assertCreated();
    }

    public function test_registration_is_validated_and_cannot_choose_a_role(): void
    {
        $this->postJson('/api/register', $this->registration(['email' => 'owner@burger-lab.example', 'password' => 'short', 'currency' => 'XXX', 'plan' => 'free']))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email', 'password', 'currency', 'plan']);

        $this->assertSame(2, Tenant::query()->count());

        $this->postJson('/api/register', $this->registration(['role' => 'super_admin', 'tenant_id' => 1]))
            ->assertCreated()
            ->assertJsonPath('user.role', 'owner')
            ->assertJsonPath('tenant.slug', 'harbour-kitchen');
    }

    public function test_forgotten_passwords_can_be_reset_and_sign_out_other_devices(): void
    {
        Notification::fake();
        $oldToken = $this->signIn('owner@burger-lab.example');
        $user = User::query()->where('email', 'owner@burger-lab.example')->firstOrFail();

        $known = $this->postJson('/api/forgot-password', ['email' => $user->email])->assertOk()->json();
        $unknown = $this->postJson('/api/forgot-password', ['email' => 'nobody@burger-lab.example'])->assertOk()->json();
        $this->assertSame($known, $unknown);

        $resetToken = '';
        Notification::assertSentTo($user, ResetPassword::class, function (ResetPassword $mail) use (&$resetToken, $user): bool {
            $resetToken = $mail->token;

            return str_starts_with($mail->toMail($user)->actionUrl, config('omniserve.frontend_url').'/reset-password?token=');
        });

        $this->postJson('/api/reset-password', ['email' => $user->email, 'token' => 'forged', 'password' => 'brand-new-1'])->assertUnprocessable();
        $this->postJson('/api/reset-password', ['email' => $user->email, 'token' => $resetToken, 'password' => 'brand-new-1'])->assertOk();

        $this->usingToken($oldToken)->getJson('/api/me')->assertUnauthorized();
        $this->signIn($user->email, 'brand-new-1');
    }

    /**
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function registration(array $overrides = []): array
    {
        return [
            'restaurant_name' => 'Harbour Kitchen',
            'name' => 'Dana Price',
            'email' => 'dana@harbour.example',
            'password' => 'anchor2026',
            'currency' => 'GBP',
            'plan' => 'pro',
            'timezone' => 'Europe/London',
            ...$overrides,
        ];
    }
}
