<?php

namespace App\Services;

use App\Models\User;
use App\Repositories\Contracts\AccessTokenRepositoryInterface;
use App\Repositories\Contracts\UserRepositoryInterface;
use App\Support\IssuedSession;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

/**
 * Signs people in and out.
 */
class AuthService
{
    private const TOKEN_TTL_HOURS = 12;

    private const REMEMBER_TTL_DAYS = 30;

    /** Compared when the email is unknown, so both failures take equally long. */
    private const UNKNOWN_USER_HASH = '$2y$12$NCW0cXX/0CgOs3o/x7pa8uEIAerq//FSqgYMYdkJS9CMgQ8yZqZSS';

    public function __construct(
        private UserRepositoryInterface $users,
        private AccessTokenRepositoryInterface $tokens,
        private WorkspaceService $workspaces,
        private ImpersonationService $impersonations,
        private SessionService $sessions,
        private AuditService $audit,
    ) {}

    /**
     * @throws ValidationException
     */
    public function login(string $email, string $password, bool $remember = false): IssuedSession
    {
        $user = $this->users->findByEmail($email);

        if (! Hash::check($password, $user?->password ?? self::UNKNOWN_USER_HASH) || $user === null) {
            throw ValidationException::withMessages(['email' => 'Incorrect email or password.']);
        }

        if (! $user->isActive()) {
            throw ValidationException::withMessages(['email' => 'This account has been switched off. Ask the workspace owner to turn it back on.']);
        }

        abort_if(
            $user->tenant !== null && ! $user->tenant->subscription_status->allowsAccess(),
            Response::HTTP_PAYMENT_REQUIRED,
            'This workspace\'s subscription is inactive.',
        );

        return $this->sessions->open(
            $user,
            $remember ? now()->addDays(self::REMEMBER_TTL_DAYS) : now()->addHours(self::TOKEN_TTL_HOURS),
        );
    }

    /**
     * Creates the workspace and signs its owner in.
     *
     * @param  array{restaurant_name: string, name: string, email: string, password: string, currency: string, plan: string, timezone?: string|null}  $data
     */
    public function register(array $data): IssuedSession
    {
        $owner = $this->workspaces->register($data);

        $this->audit->record('workspace.registered', $owner);

        return $this->sessions->open($owner, now()->addHours(self::TOKEN_TTL_HOURS));
    }

    /**
     * The super admin behind the user's current token, if any.
     */
    public function impersonatorOf(User $user): ?User
    {
        $impersonatorId = $user->impersonatorId();

        return $impersonatorId ? $this->users->find($impersonatorId) : null;
    }

    /**
     * Revokes the current token. A super admin's open impersonations end with it.
     */
    public function logout(User $user): void
    {
        if ($user->impersonatorId() !== null) {
            $this->audit->record('impersonation.stopped', $user);
        }

        if ($user->isSuperAdmin()) {
            $this->impersonations->stop($user);
        }

        $this->tokens->delete($user->currentAccessToken());
    }
}
