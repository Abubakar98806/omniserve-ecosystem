<?php

namespace App\Enums;

enum TenantPlan: string
{
    case Starter = 'starter';
    case Pro = 'pro';

    /**
     * The list price of the plan per month, used for SaaS MRR metrics.
     */
    public function monthlyPrice(): float
    {
        return match ($this) {
            self::Starter => 29.00,
            self::Pro => 79.00,
        };
    }

    /**
     * The maximum number of branches the plan allows.
     */
    public function branchLimit(): int
    {
        return match ($this) {
            self::Starter => 2,
            self::Pro => 25,
        };
    }
}
