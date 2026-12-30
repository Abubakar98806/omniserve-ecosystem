<?php

namespace App\Enums;

enum OrderStatus: string
{
    case Pending = 'pending';
    case Preparing = 'preparing';
    case Ready = 'ready';
    case Dispatched = 'dispatched';
    case Delivered = 'delivered';
    case Cancelled = 'cancelled';

    /**
     * Statuses that are still in flight (shown on live dashboards).
     *
     * @return list<self>
     */
    public static function active(): array
    {
        return [self::Pending, self::Preparing, self::Ready, self::Dispatched];
    }

    /**
     * Statuses shown on the Kitchen Display System.
     *
     * @return list<self>
     */
    public static function kitchen(): array
    {
        return [self::Pending, self::Preparing, self::Ready];
    }

    /**
     * The statuses this status may move to, for an order of the given type.
     *
     * @return list<self>
     */
    public function nextStatuses(OrderType $type): array
    {
        return match ($this) {
            self::Pending => [self::Preparing, self::Cancelled],
            self::Preparing => [self::Ready, self::Cancelled],
            self::Ready => $type === OrderType::Delivery
                ? [self::Dispatched, self::Cancelled]
                : [self::Delivered, self::Cancelled],
            self::Dispatched => [self::Delivered],
            self::Delivered, self::Cancelled => [],
        };
    }

    /**
     * Whether a user with the given role may perform the transition to $target.
     */
    public function roleMayTransitionTo(self $target, UserRole $role): bool
    {
        return match ($role) {
            UserRole::SuperAdmin, UserRole::Owner => true,
            UserRole::Kitchen => in_array([$this, $target], [
                [self::Pending, self::Preparing],
                [self::Preparing, self::Ready],
                [self::Pending, self::Cancelled],
                [self::Preparing, self::Cancelled],
                [self::Ready, self::Delivered],
            ], true),
            UserRole::Rider => in_array([$this, $target], [
                [self::Ready, self::Dispatched],
                [self::Dispatched, self::Delivered],
            ], true),
        };
    }

    /**
     * The order column that records when the order reached this status.
     */
    public function timestampColumn(): ?string
    {
        return match ($this) {
            self::Pending => null,
            self::Preparing => 'preparing_started_at',
            self::Ready => 'ready_at',
            self::Dispatched => 'dispatched_at',
            self::Delivered => 'delivered_at',
            self::Cancelled => 'cancelled_at',
        };
    }

    public function isTerminal(): bool
    {
        return in_array($this, [self::Delivered, self::Cancelled], true);
    }
}
