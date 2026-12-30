<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreMenuItemRequest;
use App\Http\Requests\UpdateMenuItemRequest;
use App\Http\Resources\CategoryResource;
use App\Http\Resources\MenuItemResource;
use App\Models\MenuItem;
use App\Services\MenuService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

class MenuController extends Controller
{
    public function __construct(private MenuService $menu) {}

    /**
     * The full menu for staff, including items that are switched off.
     */
    public function index(): AnonymousResourceCollection
    {
        return CategoryResource::collection($this->menu->forStaff());
    }

    /**
     * Add an item to one of the workspace's categories.
     */
    public function store(StoreMenuItemRequest $request): JsonResponse
    {
        return (new MenuItemResource($this->menu->addItem($request->validated(), $request->user())))
            ->response()
            ->setStatusCode(Response::HTTP_CREATED);
    }

    /**
     * Toggle availability ("86" an item) or adjust its price / prep time.
     */
    public function update(UpdateMenuItemRequest $request, MenuItem $menuItem): MenuItemResource
    {
        return new MenuItemResource($this->menu->updateItem($menuItem, $request->validated(), $request->user()));
    }
}
