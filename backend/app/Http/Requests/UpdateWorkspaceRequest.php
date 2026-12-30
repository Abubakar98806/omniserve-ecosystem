<?php

namespace App\Http\Requests;

use App\Support\TenantContext;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\Response;

class UpdateWorkspaceRequest extends FormRequest
{
    /**
     * Role checks happen in the route middleware.
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * A super admin has to pick a workspace before there is anything to change.
     */
    protected function prepareForValidation(): void
    {
        abort_unless(app(TenantContext::class)->hasTenant(), Response::HTTP_UNPROCESSABLE_ENTITY, 'Select a workspace first.');
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'name' => ['sometimes', 'required', 'string', 'min:2', 'max:120'],
            'primary_color' => ['sometimes', 'required', 'string', 'regex:/^#[0-9a-f]{6}$/i'],
            'timezone' => ['sometimes', 'required', 'string', 'timezone'],
            'tax_rate' => ['sometimes', 'required', 'numeric', 'min:0', 'max:100', 'decimal:0,2'],
            'delivery_fee' => ['sometimes', 'required', 'numeric', 'min:0', 'max:9999.99', 'decimal:0,2'],
        ];
    }
}
