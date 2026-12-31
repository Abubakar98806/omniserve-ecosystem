<?php

use App\Http\Controllers\Api\AdminController;
use App\Http\Controllers\Api\AnalyticsController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\HealthController;
use App\Http\Controllers\Api\ImpersonationController;
use App\Http\Controllers\Api\KdsController;
use App\Http\Controllers\Api\MenuController;
use App\Http\Controllers\Api\OrderController;
use App\Http\Controllers\Api\OrderStatusController;
use App\Http\Controllers\Api\PasswordResetController;
use App\Http\Controllers\Api\RiderOrderController;
use App\Http\Controllers\Api\StorefrontController;
use App\Http\Controllers\Api\TeamController;
use App\Http\Controllers\Api\WorkspaceController;
use Illuminate\Support\Facades\Route;

/*
| Keep-alive / health check. No auth, no database, no cache: safe for an
| UptimeRobot monitor every few minutes (GET and HEAD).
*/
Route::get('/ping', HealthController::class)->name('ping');

/*
|--------------------------------------------------------------------------
| Sign-in, onboarding and password recovery.
|--------------------------------------------------------------------------
*/
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:login')->name('login');
Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:onboarding')->name('register');
Route::post('/forgot-password', [PasswordResetController::class, 'sendLink'])->middleware('throttle:onboarding')->name('password.email');
Route::post('/reset-password', [PasswordResetController::class, 'reset'])->middleware('throttle:onboarding')->name('password.update');

// Outside the tenant group, so staff of a cancelled workspace can still sign out.
Route::post('/logout', [AuthController::class, 'logout'])->middleware('auth:sanctum')->name('logout');

/*
| Public storefront. The tenant comes from the URL.
*/
Route::prefix('storefront/{tenant_slug}')
    ->middleware(['tenant', 'throttle:storefront'])
    ->name('storefront.')
    ->group(function (): void {
        Route::get('/menu', [StorefrontController::class, 'menu'])->name('menu');
        Route::post('/orders', [StorefrontController::class, 'store'])->name('orders.store');
    });

// One order, for the customer holding its tracking token. Own rate limit, as the page polls.
Route::get('/storefront/{tenant_slug}/track/{trackingToken}', [StorefrontController::class, 'track'])
    ->middleware(['tenant', 'throttle:order-tracking'])
    ->where('trackingToken', '[A-Za-z0-9]{40}')
    ->name('storefront.orders.track');

/*
|--------------------------------------------------------------------------
| Platform administration: super admins only, never an impersonation token.
|--------------------------------------------------------------------------
*/
Route::prefix('admin')
    ->middleware(['auth:sanctum', 'role:super_admin', 'throttle:api'])
    ->name('admin.')
    ->group(function (): void {
        Route::get('/tenants', [AdminController::class, 'tenants'])->name('tenants');
        Route::get('/audit-logs', [AdminController::class, 'auditLogs'])->name('audit-logs');
        Route::post('/impersonate', [ImpersonationController::class, 'store'])->name('impersonate');
        Route::post('/stop-impersonation', [ImpersonationController::class, 'destroy'])->name('stop-impersonation');
    });

/*
| Authenticated staff API (Sanctum bearer tokens).
*/
Route::middleware(['auth:sanctum', 'tenant', 'throttle:api'])->group(function (): void {
    Route::get('/me', [AuthController::class, 'me'])->name('me');

    Route::get('/analytics/overview', AnalyticsController::class)
        ->middleware('role:owner')
        ->name('analytics.overview');

    Route::get('/kds/orders', KdsController::class)
        ->middleware('role:owner,kitchen')
        ->name('kds.orders');

    Route::patch('/orders/{order}/status', OrderStatusController::class)
        ->middleware('role:owner,kitchen,rider')
        ->whereNumber('order')
        ->name('orders.status');

    Route::get('/orders', [OrderController::class, 'index'])
        ->middleware('role:owner')
        ->name('orders.index');

    Route::get('/orders/export', [OrderController::class, 'export'])
        ->middleware('role:owner')
        ->name('orders.export');

    Route::get('/orders/{order}', [OrderController::class, 'show'])
        ->middleware('role:owner')
        ->whereNumber('order')
        ->name('orders.show');

    Route::get('/menu', [MenuController::class, 'index'])
        ->middleware('role:owner')
        ->name('menu.index');

    Route::post('/menu-items', [MenuController::class, 'store'])
        ->middleware('role:owner')
        ->name('menu-items.store');

    Route::get('/team', [TeamController::class, 'index'])
        ->middleware('role:owner')
        ->name('team.index');

    Route::post('/team', [TeamController::class, 'store'])
        ->middleware('role:owner')
        ->name('team.store');

    Route::patch('/team/{member}', [TeamController::class, 'update'])
        ->middleware('role:owner')
        ->whereNumber('member')
        ->name('team.update');

    Route::patch('/workspace', [WorkspaceController::class, 'update'])
        ->middleware('role:owner')
        ->name('workspace.update');

    Route::patch('/branches/{branch}', [WorkspaceController::class, 'updateBranch'])
        ->middleware('role:owner')
        ->whereNumber('branch')
        ->name('branches.update');

    Route::patch('/menu-items/{menuItem}', [MenuController::class, 'update'])
        ->middleware('role:owner')
        ->whereNumber('menuItem')
        ->name('menu-items.update');

    Route::get('/rider/orders', RiderOrderController::class)
        ->middleware('role:owner,rider')
        ->name('rider.orders');
});
