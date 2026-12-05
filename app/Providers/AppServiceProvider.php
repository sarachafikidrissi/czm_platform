<?php

namespace App\Providers;

use App\Models\Bill;
use App\Models\Proposition;
use App\Models\Rdv;
use App\Models\RdvFeedback;
use App\Models\User;
use App\Models\UserSubscription;
use App\Observers\StatsObserver;
use App\Policies\BillPolicy;
use App\Policies\PropositionPolicy;
use App\Policies\RdvPolicy;
use App\Policies\SubscriptionPolicy;
use App\Policies\UserActivityPolicy;
use Illuminate\Auth\Events\Login;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Session;
use Illuminate\Support\ServiceProvider;
use Inertia\Inertia;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Gate::policy(Bill::class, BillPolicy::class);
        Gate::policy(Proposition::class, PropositionPolicy::class);
        Gate::policy(Rdv::class, RdvPolicy::class);
        Gate::policy(RdvFeedback::class, RdvPolicy::class);
        Gate::policy(UserSubscription::class, SubscriptionPolicy::class);

        User::observe(StatsObserver::class);
        Proposition::observe(StatsObserver::class);
        Rdv::observe(StatsObserver::class);

        Gate::define('viewUserActivities', [UserActivityPolicy::class, 'viewAny']);

        // AuthenticateSession compares this hash on every request: a login always starts with the new user's own,
        // whatever an earlier login left in the session. A stale "remember me" cookie is still refused by its own check.
        Event::listen(Login::class, function (Login $event) {
            if (request()->hasSession()) {
                request()->session()->put('password_hash_'.$event->guard, $event->user->getAuthPassword());
            }
        });

        Inertia::share([
            'flash' => function () {
                return [
                    'success' => Session::get('success'),
                    'error' => Session::get('error'),
                    'status' => Session::get('status'),
                    // Shown in an alert modal / a toast, not in the layout banner.
                    'credentials_email_error' => Session::get('credentials_email_error'),
                    'credentials_sent' => Session::get('credentials_sent'),
                ];
            },
        ]);
    }
}
