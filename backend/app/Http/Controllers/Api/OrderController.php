<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\ExportOrdersRequest;
use App\Http\Requests\ListOrdersRequest;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Services\OrderExportService;
use App\Services\OrderService;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Symfony\Component\HttpFoundation\StreamedResponse;

class OrderController extends Controller
{
    public function __construct(private OrderService $orders) {}

    /**
     * Recent orders for the dashboard order log, newest first.
     */
    public function index(ListOrdersRequest $request): AnonymousResourceCollection
    {
        return OrderResource::collection($this->orders->list($request->validated())->withQueryString());
    }

    /**
     * The order log as a CSV file.
     */
    public function export(ExportOrdersRequest $request, OrderExportService $exports): StreamedResponse
    {
        $file = $exports->csv($request->validated(), $request->user());

        return response()->streamDownload(fn () => fpassthru($file), $exports->filename(), ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    /**
     * One order with its full audit trail (who changed what, when, from where).
     */
    public function show(Order $order): OrderResource
    {
        return new OrderResource($this->orders->detail($order));
    }
}
