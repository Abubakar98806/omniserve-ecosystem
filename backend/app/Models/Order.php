<?php

namespace App\Models;

use App\Enums\OrderStatus;
use App\Enums\OrderType;
use App\Models\Concerns\BelongsToTenant;
use Database\Factories\OrderFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

#[Fillable([
    'tenant_id', 'branch_id', 'rider_id', 'order_number', 'type', 'status',
    'customer_name', 'customer_phone', 'customer_email', 'delivery_address',
    'table_number', 'notes', 'subtotal', 'tax', 'delivery_fee', 'total',
    'estimated_prep_mins', 'preparing_started_at', 'ready_at', 'dispatched_at',
    'delivered_at', 'cancelled_at', 'tracking_token',
])]
#[Hidden(['tracking_token'])]
class Order extends Model
{
    /** @use HasFactory<OrderFactory> */
    use BelongsToTenant, HasFactory;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'type' => OrderType::class,
            'status' => OrderStatus::class,
            'subtotal' => 'decimal:2',
            'tax' => 'decimal:2',
            'delivery_fee' => 'decimal:2',
            'total' => 'decimal:2',
            'estimated_prep_mins' => 'integer',
            'preparing_started_at' => 'datetime',
            'ready_at' => 'datetime',
            'dispatched_at' => 'datetime',
            'delivered_at' => 'datetime',
            'cancelled_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<Branch, $this>
     */
    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function rider(): BelongsTo
    {
        return $this->belongsTo(User::class, 'rider_id');
    }

    /**
     * @return HasMany<OrderItem, $this>
     */
    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    /**
     * @return HasMany<OrderStatusLog, $this>
     */
    public function statusLogs(): HasMany
    {
        return $this->hasMany(OrderStatusLog::class)->orderBy('created_at')->orderBy('id');
    }

    /**
     * @param  Builder<Order>  $query
     */
    public function scopeActive(Builder $query): void
    {
        $query->whereIn('status', OrderStatus::active());
    }

    /**
     * Seconds the order has spent in its current kitchen stage.
     *
     * Pending orders count from placement, preparing orders from when the
     * kitchen started, and ready orders from when they became ready.
     */
    public function stageElapsedSeconds(?Carbon $now = null): int
    {
        $now ??= now();

        $since = match ($this->status) {
            OrderStatus::Preparing => $this->preparing_started_at,
            OrderStatus::Ready => $this->ready_at,
            default => $this->created_at,
        } ?? $this->created_at;

        return max(0, (int) $since->diffInSeconds($now));
    }

    /**
     * Seconds since the order was placed.
     */
    public function totalElapsedSeconds(?Carbon $now = null): int
    {
        return max(0, (int) $this->created_at->diffInSeconds($now ?? now()));
    }
}
