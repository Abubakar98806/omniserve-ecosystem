<?php

namespace App\Http\Middleware;

use App\Models\Tenant;
use App\Models\User;
use App\Repositories\Contracts\TenantRepositoryInterface;
use App\Support\TenantContext;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Resolves the tenant for the request and stores it in the TenantContext.
 *
 * - Public storefront routes: tenant comes from the {tenant_slug} route parameter.
 * - Authenticated staff: tenant is the user's own tenant. An X-Tenant-Slug
 *   header, when sent, must match it, or the request is rejected.
 * - Super admins: the X-Tenant-Slug header selects a tenant to inspect; without
 *   it the tenant scope is bypassed for cross-tenant SaaS views.
 *
 * Must run after authentication and before route model binding (see the
 * middleware priority in bootstrap/app.php) so bound models are scoped.
 */
class ResolveTenant
{
    public function __construct(
        private TenantContext $context,
        private TenantRepositoryInterface $tenants,
    ) {}

    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $this->context->clear();

        $route = $request->route();
        $routeSlug = $route?->parameter('tenant_slug');
        $headerSlug = $request->header(config('omniserve.tenant_header'));

        if (is_string($routeSlug)) {
            $route->forgetParameter('tenant_slug');
            $tenant = $this->findTenantOrFail($routeSlug);
        } else {
            /** @var User|null $user */
            $user = $request->user();

            abort_if($user === null, Response::HTTP_UNAUTHORIZED, 'Unauthenticated.');

            if ($user->isSuperAdmin()) {
                if (blank($headerSlug)) {
                    $this->context->bypass();

                    return $next($request);
                }

                $this->context->set($this->findTenantOrFail($headerSlug));

                return $next($request);
            }

            $tenant = $user->tenant;

            abort_if($tenant === null, Response::HTTP_FORBIDDEN, 'This account is not attached to a tenant.');
            abort_if(
                filled($headerSlug) && $headerSlug !== $tenant->slug,
                Response::HTTP_FORBIDDEN,
                'The X-Tenant-Slug header does not match the authenticated user\'s tenant.',
            );
        }

        abort_unless(
            $tenant->subscription_status->allowsAccess(),
            Response::HTTP_PAYMENT_REQUIRED,
            'This tenant\'s subscription is inactive.',
        );

        $this->context->set($tenant);

        return $next($request);
    }

    /**
     * Reset the context once the response has been sent.
     */
    public function terminate(Request $request, Response $response): void
    {
        $this->context->clear();
    }

    private function findTenantOrFail(string $slug): Tenant
    {
        $tenant = $this->tenants->findBySlug($slug);

        abort_if($tenant === null, Response::HTTP_NOT_FOUND, 'Tenant not found.');

        return $tenant;
    }
}
