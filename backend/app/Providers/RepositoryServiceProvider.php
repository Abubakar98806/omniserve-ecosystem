<?php

namespace App\Providers;

use App\Repositories\Contracts\AccessTokenRepositoryInterface;
use App\Repositories\Contracts\AuditLogRepositoryInterface;
use App\Repositories\Contracts\BranchRepositoryInterface;
use App\Repositories\Contracts\CategoryRepositoryInterface;
use App\Repositories\Contracts\MenuItemRepositoryInterface;
use App\Repositories\Contracts\OrderItemRepositoryInterface;
use App\Repositories\Contracts\OrderRepositoryInterface;
use App\Repositories\Contracts\TenantRepositoryInterface;
use App\Repositories\Contracts\UserRepositoryInterface;
use App\Repositories\Eloquent\AccessTokenRepository;
use App\Repositories\Eloquent\AuditLogRepository;
use App\Repositories\Eloquent\BranchRepository;
use App\Repositories\Eloquent\CategoryRepository;
use App\Repositories\Eloquent\MenuItemRepository;
use App\Repositories\Eloquent\OrderItemRepository;
use App\Repositories\Eloquent\OrderRepository;
use App\Repositories\Eloquent\TenantRepository;
use App\Repositories\Eloquent\UserRepository;
use Illuminate\Support\ServiceProvider;

/**
 * Ties each repository interface to the class that implements it.
 */
class RepositoryServiceProvider extends ServiceProvider
{
    /**
     * @var array<class-string, class-string>
     */
    public array $bindings = [
        AccessTokenRepositoryInterface::class => AccessTokenRepository::class,
        AuditLogRepositoryInterface::class => AuditLogRepository::class,
        BranchRepositoryInterface::class => BranchRepository::class,
        CategoryRepositoryInterface::class => CategoryRepository::class,
        MenuItemRepositoryInterface::class => MenuItemRepository::class,
        OrderItemRepositoryInterface::class => OrderItemRepository::class,
        OrderRepositoryInterface::class => OrderRepository::class,
        TenantRepositoryInterface::class => TenantRepository::class,
        UserRepositoryInterface::class => UserRepository::class,
    ];
}
