<?php

namespace App\Support;

/**
 * Amounts are added up in whole cents, so no rounding error can build up.
 */
final class Money
{
    public static function toCents(string|float|int $amount): int
    {
        return (int) round(((float) $amount) * 100);
    }

    public static function fromCents(int $cents): float
    {
        return round($cents / 100, 2);
    }
}
