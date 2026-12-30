<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Tenant Resolution
    |--------------------------------------------------------------------------
    |
    | The request header the ResolveTenant middleware reads to determine which
    | tenant a request belongs to. Storefront routes use the {tenant_slug}
    | route parameter instead.
    |
    */

    'tenant_header' => env('OMNISERVE_TENANT_HEADER', 'X-Tenant-Slug'),

    /*
    |--------------------------------------------------------------------------
    | Web App
    |--------------------------------------------------------------------------
    |
    | Where the React app lives. Password reset emails link to it.
    |
    */

    'frontend_url' => rtrim(env('FRONTEND_URL', 'http://localhost:5173'), '/'),

    /*
    |--------------------------------------------------------------------------
    | Onboarding
    |--------------------------------------------------------------------------
    |
    | Currencies a new workspace can choose. All of them use two decimals,
    | which the cent-based checkout relies on.
    |
    */

    'currencies' => ['USD', 'GBP', 'EUR', 'CAD', 'AUD', 'NZD', 'AED', 'SAR', 'PKR', 'INR', 'SGD', 'ZAR'],

    /*
    |--------------------------------------------------------------------------
    | Seeded Accounts
    |--------------------------------------------------------------------------
    |
    | Password for the accounts WorkspaceSeeder creates. Outside production it
    | falls back to "password"; in production an unset value makes the seeder
    | generate a random one and print it once.
    |
    */

    'seed_password' => env('SEED_USER_PASSWORD'),

    /*
    |--------------------------------------------------------------------------
    | Kitchen Display System
    |--------------------------------------------------------------------------
    |
    | An order is flagged as late on the KDS once its elapsed time exceeds its
    | target prep time multiplied by this factor.
    |
    */

    'kds' => [
        'late_factor' => (float) env('KDS_LATE_FACTOR', 1.0),
    ],

];
