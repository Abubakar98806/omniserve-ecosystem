<?php

namespace App\Http\Resources;

use App\Models\Tenant;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Tenant
 */
class TenantResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'plan' => $this->plan->value,
            'subscription_status' => $this->subscription_status->value,
            'branding' => [
                'primary_color' => $this->primary_color,
                'logo_url' => $this->logo_url,
            ],
            'currency' => $this->currency,
            'timezone' => $this->timezone,
            'tax_rate' => (float) $this->tax_rate,
            'delivery_fee' => (float) $this->delivery_fee,
            'branches' => BranchResource::collection($this->whenLoaded('branches')),
        ];
    }
}
