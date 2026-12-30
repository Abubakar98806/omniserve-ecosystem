<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class UpdateMenuItemRequest extends FormRequest
{
    /**
     * Role checks happen in the route middleware.
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'is_available' => ['sometimes', 'boolean'],
            'price' => ['sometimes', 'numeric', 'min:0', 'max:9999.99', 'decimal:0,2'],
            'prep_time_mins' => ['sometimes', 'integer', 'min:1', 'max:240'],
        ];
    }

    /**
     * An update has to change something.
     *
     * @return list<callable(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if (! $this->hasAny(array_keys($this->rules()))) {
                    $validator->errors()->add('is_available', 'Send at least one of is_available, price or prep_time_mins.');
                }
            },
        ];
    }
}
