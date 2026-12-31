<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Enums\OrderType;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\User;
use App\Repositories\Contracts\OrderRepositoryInterface;
use App\Support\TenantContext;
use Illuminate\Support\Str;

/**
 * Orders as a spreadsheet, for bookkeeping.
 */
class OrderExportService
{
    private const HEADINGS = [
        'Order', 'Placed', 'Status', 'Type', 'Branch', 'Customer', 'Phone', 'Items',
        'Subtotal', 'Tax', 'Delivery fee', 'Total', 'Currency',
    ];

    /** Excel only reads a CSV file as UTF-8 when it starts with this. */
    private const BYTE_ORDER_MARK = "\xEF\xBB\xBF";

    public function __construct(
        private OrderRepositoryInterface $orders,
        private TenantContext $context,
        private AuditService $audit,
    ) {}

    /**
     * Every order that matches the filters, newest first. The file is complete
     * before anything is sent, so a failure is an error and not half a file.
     *
     * @param  array{status?: string|null, branch_id?: int|string|null, search?: string|null}  $filters
     * @return resource
     */
    public function csv(array $filters, User $actor)
    {
        $file = fopen('php://temp', 'r+');
        fwrite($file, self::BYTE_ORDER_MARK);
        fputcsv($file, self::HEADINGS, escape: '');

        $count = 0;

        foreach ($this->orders->eachMatching($filters) as $order) {
            fputcsv($file, array_map($this->cell(...), $this->row($order)), escape: '');
            $count++;
        }

        $this->audit->record('orders.exported', $actor, ['orders' => $count], tenantId: $this->context->id());

        rewind($file);

        return $file;
    }

    public function filename(): string
    {
        $tenant = $this->context->tenant();

        return sprintf('%s-orders-%s.csv', $tenant?->slug ?? 'omniserve', now($tenant?->timezone)->toDateString());
    }

    /**
     * Times are in the workspace's own time zone.
     *
     * @return list<string>
     */
    private function row(Order $order): array
    {
        return [
            $order->order_number,
            $order->created_at->copy()->setTimezone($order->tenant->timezone)->format('Y-m-d H:i:s'),
            $order->status === OrderStatus::Delivered ? 'Completed' : Str::headline($order->status->value),
            $order->type === OrderType::DineIn ? 'Dine-in' : Str::headline($order->type->value),
            $order->branch->name,
            $order->customer_name,
            (string) $order->customer_phone,
            $order->items->map(fn (OrderItem $item): string => "{$item->quantity}x {$item->name}")->implode('; '),
            $order->subtotal,
            $order->tax,
            $order->delivery_fee,
            $order->total,
            $order->tenant->currency,
        ];
    }

    /**
     * Customers type their own name and phone number, and a spreadsheet runs a
     * cell that starts with one of these characters as a formula. A plain phone
     * number is safe as it is.
     */
    private function cell(string $value): string
    {
        $isFormula = preg_match('/^[=+\-@\t\r]/', $value) === 1 && preg_match('/^\+[\d\s().-]+$/', $value) !== 1;

        return $isFormula ? "'{$value}" : $value;
    }
}
