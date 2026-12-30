<?php

namespace App\Console\Commands;

use App\Repositories\Contracts\TenantRepositoryInterface;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Schema;

#[Signature('omniserve:seed-if-empty')]
#[Description('Seed the initial workspaces when the database has none (safe to run on every boot).')]
class SeedIfEmpty extends Command
{
    /**
     * Execute the console command.
     */
    public function handle(TenantRepositoryInterface $tenants): int
    {
        if (! Schema::hasTable('tenants')) {
            $this->components->error('The tenants table does not exist. Run the migrations first.');

            return self::FAILURE;
        }

        if ($tenants->any()) {
            $this->components->info('Workspaces already present; nothing to do.');

            return self::SUCCESS;
        }

        $this->components->info('No workspaces found; seeding...');

        return $this->call('db:seed', ['--force' => true]);
    }
}
