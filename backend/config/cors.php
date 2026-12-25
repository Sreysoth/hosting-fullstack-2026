<?php

return [
    'paths' => ['api/*', 'login', 'sanctum/csrf-cookie'],

    'allowed_methods' => ['*'],

    'allowed_origins' => [
        'https://sreymom-restuarant.vercel.app',
        'https://hosting-fullstack-2026.vercel.app',
        'https://restuarant-frontend-rho.vercel.app',
        'http://localhost:5173',
    ],

    'allowed_origins_patterns' => ['https://*.vercel.app'],

    'allowed_headers' => ['*'],

    'exposed_headers' => [],

    'max_age' => 0,

    'supports_credentials' => false, // Set to true only if you use cookies/Sanctum sessions
];
