<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('tenants', function (Blueprint $table) {
            $table->id();
            $table->string('name', 120);
            $table->string('slug', 80)->unique();
            $table->enum('plan', ['starter', 'pro'])->default('starter');
            $table->string('primary_color', 7)->default('#111827');
            $table->string('logo_url', 500)->nullable();
            $table->string('currency', 3)->default('GBP');
            $table->string('timezone', 64)->default('UTC');
            $table->decimal('tax_rate', 5, 2)->default(0);
            $table->decimal('delivery_fee', 8, 2)->default(0);
            $table->enum('subscription_status', ['trialing', 'active', 'past_due', 'cancelled'])->default('trialing');
            $table->timestamps();

            $table->index('subscription_status');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('tenants');
    }
};
