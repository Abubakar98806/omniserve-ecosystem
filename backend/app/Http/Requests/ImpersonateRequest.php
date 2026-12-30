<?php

namespace App\Http\Requests;

use App\Enums\UserRole;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ImpersonateRequest extends FormRequest
{
    /**
     * The route only admits super admins.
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
            'user_id' => ['required_without:tenant_slug', 'integer'],
            'tenant_slug' => ['required_without:user_id', 'string', 'max:80'],
            'role' => ['required_with:tenant_slug', Rule::enum(UserRole::class)->except(UserRole::SuperAdmin)],
        ];
    }
}
