<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Enums\UserRole;
use App\Models\Order;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\InteractsWithWorkspaces;
use Tests\TestCase;

class OrderExportTest extends TestCase
{
    use InteractsWithWorkspaces, RefreshDatabase;

    protected bool $seed = true;

    public function test_an_owner_downloads_every_order_of_the_workspace(): void
    {
        $this->travelTo('2027-01-16 02:00:00');
        $this->actingAsStaff('burger-lab', UserRole::Owner);
        $tenant = $this->tenant('burger-lab');
        $order = Order::factory()->status(OrderStatus::Delivered)->create([
            'branch_id' => $tenant->branches()->first()->id,
            'customer_name' => 'Zoë "Zee" Ångström, Jr',
            'customer_phone' => '+1 917 555 0100',
            'subtotal' => 23, 'tax' => 2.04, 'delivery_fee' => 0, 'total' => 25.04,
        ]);
        $order->items()->create(['name' => 'Skinny Fries', 'unit_price' => 4.5, 'quantity' => 2, 'line_total' => 9]);
        $order->items()->create(['name' => 'BBQ Bacon Deluxe', 'unit_price' => 14, 'quantity' => 1, 'line_total' => 14]);

        $response = $this->get('/api/orders/export')->assertOk()->assertDownload('burger-lab-orders-2027-01-15.csv');
        $rows = $this->rows($response->streamedContent());

        $this->assertStringStartsWith('text/csv', $response->headers->get('Content-Type'));
        $this->assertCount(Order::withoutGlobalScopes()->where('tenant_id', $tenant->id)->count(), $rows);
        $this->assertSame([
            'Order' => $order->order_number,
            'Placed' => '2027-01-15 21:00:00',
            'Status' => 'Completed',
            'Type' => 'Pickup',
            'Branch' => 'Burger Lab SoHo',
            'Customer' => 'Zoë "Zee" Ångström, Jr',
            'Phone' => '+1 917 555 0100',
            'Items' => '2x Skinny Fries; 1x BBQ Bacon Deluxe',
            'Subtotal' => '23.00',
            'Tax' => '2.04',
            'Delivery fee' => '0.00',
            'Total' => '25.04',
            'Currency' => 'USD',
        ], $rows[0]);
        $this->assertDatabaseHas('audit_logs', ['event' => 'orders.exported', 'tenant_id' => $tenant->id]);
    }

    public function test_the_export_follows_the_filters(): void
    {
        $this->actingAsStaff('burger-lab', UserRole::Owner);
        $branch = $this->tenant('burger-lab')->branches()->first();

        $rows = $this->rows($this->get("/api/orders/export?status=cancelled&branch_id={$branch->id}")->assertOk()->streamedContent());

        $this->assertNotEmpty($rows);
        $this->assertSame(['Cancelled'], array_values(array_unique(array_column($rows, 'Status'))));
        $this->assertSame([$branch->name], array_values(array_unique(array_column($rows, 'Branch'))));
    }

    public function test_a_customer_cannot_put_a_formula_in_the_spreadsheet(): void
    {
        $this->actingAsStaff('burger-lab', UserRole::Owner);
        Order::factory()->create([
            'branch_id' => $this->tenant('burger-lab')->branches()->first()->id,
            'customer_name' => '=HYPERLINK("https://example.com","Click")',
            'customer_phone' => '+1+cmd|calc',
        ]);

        $row = $this->rows($this->get('/api/orders/export?search=HYPERLINK')->streamedContent())[0];

        $this->assertStringStartsWith("'=HYPERLINK", $row['Customer']);
        $this->assertStringStartsWith("'+1+cmd", $row['Phone']);
    }

    public function test_only_owners_download_orders(): void
    {
        $this->getJson('/api/orders/export')->assertUnauthorized();

        foreach ([UserRole::Kitchen, UserRole::Rider] as $role) {
            $this->actingAsStaff('burger-lab', $role);
            $this->getJson('/api/orders/export')->assertForbidden();
        }
    }

    /**
     * @return list<array<string, string>>
     */
    private function rows(string $csv): array
    {
        $this->assertStringStartsWith("\xEF\xBB\xBF", $csv);

        $file = fopen('php://temp', 'r+');
        fwrite($file, substr($csv, 3));
        rewind($file);

        $headings = fgetcsv($file, escape: '');
        $rows = [];

        while ($row = fgetcsv($file, escape: '')) {
            $rows[] = array_combine($headings, $row);
        }

        return $rows;
    }
}
