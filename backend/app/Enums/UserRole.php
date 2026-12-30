<?php

namespace App\Enums;

enum UserRole: string
{
    case SuperAdmin = 'super_admin';
    case Owner = 'owner';
    case Kitchen = 'kitchen';
    case Rider = 'rider';

    /**
     * Whether the role belongs to a single tenant.
     */
    public function isTenantScoped(): bool
    {
        return $this !== self::SuperAdmin;
    }

    /**
     * A human readable label.
     */
    public function label(): string
    {
        return match ($this) {
            self::SuperAdmin => 'Super Admin',
            self::Owner => 'Owner',
            self::Kitchen => 'Kitchen Chef',
            self::Rider => 'Rider',
        };
    }
}
