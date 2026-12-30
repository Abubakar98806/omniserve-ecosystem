<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Order lines are only reachable through their (tenant-scoped) order, so they
 * carry no tenant_id of their own. Name and prices are snapshots taken at
 * checkout so later menu edits do not rewrite order history.
 */
#[Fillable([
    'order_id', 'menu_item_id', 'name', 'unit_price', 'quantity',
    'modifiers', 'line_total', 'prep_time_mins', 'notes',
])]
class OrderItem extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'unit_price' => 'decimal:2',
            'line_total' => 'decimal:2',
            'quantity' => 'integer',
            'prep_time_mins' => 'integer',
            'modifiers' => 'array',
        ];
    }

    /**
     * @return BelongsTo<Order, $this>
     */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    /**
     * @return BelongsTo<MenuItem, $this>
     */
    public function menuItem(): BelongsTo
    {
        return $this->belongsTo(MenuItem::class);
    }
}
