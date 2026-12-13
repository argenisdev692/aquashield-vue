<?php

declare(strict_types=1);

namespace Modules\TaxDocuments\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\ServiceProvider;
use Modules\TaxDocuments\Models\W9Form;
use Modules\TaxDocuments\Policies\W9FormPolicy;

final class TaxDocumentsServiceProvider extends ServiceProvider
{
    /** Signing re-checks the account password: as few tries a minute as a password confirmation. */
    public const string SIGN_LIMITER = 'w9-sign';

    public function boot(): void
    {
        Gate::policy(W9Form::class, W9FormPolicy::class);

        RateLimiter::for(
            self::SIGN_LIMITER,
            static fn (Request $request): Limit => Limit::perMinute(5)->by((string) ($request->user()?->getAuthIdentifier() ?? $request->ip())),
        );

        $this->loadRoutesFrom(__DIR__.'/../Routes/web.php');

        Route::middleware('api')
            ->prefix('api')
            ->group(__DIR__.'/../Routes/api.php');
    }
}
