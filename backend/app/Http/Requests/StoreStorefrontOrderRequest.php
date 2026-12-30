<?php

namespace App\Http\Requests;

use App\Enums\OrderType;
use App\Support\TenantContext;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreStorefrontOrderRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Menu item existence, availability and modifier validity are checked in
     * CheckoutService against the tenant's own menu.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $tenantId = app(TenantContext::class)->id();

        return [
            'branch_id' => [
                'required', 'integer',
                Rule::exists('branches', 'id')->where('tenant_id', $tenantId)->where('is_active', true),
            ],
            'type' => ['required', Rule::enum(OrderType::class)],
            'customer_name' => ['required', 'string', 'max:120'],
            'customer_phone' => ['nullable', 'required_if:type,delivery', 'string', 'max:30'],
            'customer_email' => ['nullable', 'email', 'max:191'],
            'delivery_address' => ['nullable', 'required_if:type,delivery', 'string', 'max:255'],
            'table_number' => ['nullable', 'required_if:type,dine_in', 'string', 'max:10'],
            'notes' => ['nullable', 'string', 'max:500'],
            'items' => ['required', 'array', 'min:1', 'max:50'],
            'items.*.menu_item_id' => ['required', 'integer'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:50'],
            'items.*.notes' => ['nullable', 'string', 'max:255'],
            'items.*.modifiers' => ['nullable', 'array', 'max:20'],
            'items.*.modifiers.*.group' => ['required', 'string', 'max:80'],
            'items.*.modifiers.*.option' => ['required', 'string', 'max:80'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'branch_id.exists' => 'This branch is not open for orders.',
        ];
    }
}
