<?php

namespace App\Services;

use App\Enums\UserRole;
use App\Models\User;
use App\Repositories\Contracts\AccessTokenRepositoryInterface;
use App\Repositories\Contracts\UserRepositoryInterface;
use App\Support\IssuedSession;
use Illuminate\Http\Response;
use Illuminate\Validation\ValidationException;

/**
 * Lets a super admin work as a member of a workspace. The token belongs to the
 * member, so it carries that person's rights and nothing more.
 */
class ImpersonationService
{
    private const TOKEN_TTL_MINUTES = 60;

    public function __construct(
        private UserRepositoryInterface $users,
        private AccessTokenRepositoryInterface $tokens,
        private SessionService $sessions,
        private AuditService $audit,
    ) {}

    /**
     * @param  array{user_id?: int|string, tenant_slug?: string, role?: string}  $data
     *
     * @throws ValidationException
     */
    public function start(array $data, User $admin): IssuedSession
    {
        $member = $this->findMember($data);

        abort_unless(
            $member->tenant->subscription_status->allowsAccess(),
            Response::HTTP_PAYMENT_REQUIRED,
            'This workspace\'s subscription is inactive.',
        );

        $session = $this->sessions->open($member, now()->addMinutes(self::TOKEN_TTL_MINUTES), $admin);

        $this->audit->record('impersonation.started', $member, ['role' => $member->role->value], $admin);

        return $session;
    }

    /**
     * Revokes the impersonation tokens a super admin opened (one, or all of them)
     * and writes an audit entry for each. Returns how many ended.
     */
    public function stop(User $admin, ?int $tokenId = null): int
    {
        $tokens = $this->tokens->openedBy($admin, $tokenId);

        foreach ($tokens as $token) {
            $this->tokens->delete($token);

            if ($token->tokenable instanceof User) {
                $this->audit->record('impersonation.stopped', $token->tokenable, impersonator: $admin);
            }
        }

        return $tokens->count();
    }

    /**
     * By user_id, or else by tenant_slug and role.
     *
     * @param  array{user_id?: int|string, tenant_slug?: string, role?: string}  $data
     *
     * @throws ValidationException
     */
    private function findMember(array $data): User
    {
        $byId = isset($data['user_id']);

        $member = $byId
            ? $this->users->findMember($data['user_id'])
            : $this->users->findMemberByRole($data['tenant_slug'], UserRole::from($data['role']));

        return $member ?? throw ValidationException::withMessages([
            $byId ? 'user_id' : 'role' => 'No workspace member matches this request.',
        ]);
    }
}
