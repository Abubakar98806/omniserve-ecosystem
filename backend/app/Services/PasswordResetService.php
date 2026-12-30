<?php

namespace App\Services;

use App\Models\User;
use App\Repositories\Contracts\AccessTokenRepositoryInterface;
use App\Repositories\Contracts\UserRepositoryInterface;
use Illuminate\Support\Facades\Password;
use Illuminate\Validation\ValidationException;

class PasswordResetService
{
    public function __construct(
        private UserRepositoryInterface $users,
        private AccessTokenRepositoryInterface $tokens,
        private AuditService $audit,
    ) {}

    /**
     * Runs after the response is sent, so its timing does not show whether the
     * address has an account.
     */
    public function sendLink(string $email): void
    {
        defer(fn () => Password::sendResetLink(['email' => $email]));
    }

    /**
     * Sets the new password and signs out every device.
     *
     * @param  array{token: string, email: string, password: string}  $credentials
     *
     * @throws ValidationException
     */
    public function reset(array $credentials): void
    {
        $status = Password::reset($credentials, function (User $user, string $password): void {
            $this->users->changePassword($user, $password);
            $this->tokens->deleteAllOf($user);

            $this->audit->record('password.reset', $user);
        });

        if ($status !== Password::PASSWORD_RESET) {
            throw ValidationException::withMessages(['email' => 'This reset link is invalid or has expired. Request a new one.']);
        }
    }
}
