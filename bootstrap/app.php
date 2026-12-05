<?php

use App\Http\Middleware\CheckProfileComplete;
use App\Http\Middleware\HandleAppearance;
use App\Http\Middleware\HandleInertiaRequests;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Session\Middleware\AuthenticateSession;
use Spatie\Permission\Middleware\PermissionMiddleware;
use Spatie\Permission\Middleware\RoleMiddleware;
use Spatie\Permission\Middleware\RoleOrPermissionMiddleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware) {
        $middleware->encryptCookies(except: ['appearance']);

        $middleware->web(append: [
            HandleAppearance::class,
            HandleInertiaRequests::class,
            AddLinkHeadersForPreloadedAssets::class,
            // Logs out every other session (and "remember me" login) of a user whose password changed.
            AuthenticateSession::class,
            \App\Http\Middleware\CheckAccountStatus::class,
            \App\Http\Middleware\EnsureStaffIsApproved::class,
        ]);
        $middleware->alias([
            'isComplete' => CheckProfileComplete::class,
            'role' => RoleMiddleware::class,
            'permission' => PermissionMiddleware::class,
            'role_or_permission' => RoleOrPermissionMiddleware::class,
            'account.status' => \App\Http\Middleware\CheckAccountStatus::class,
        ]);
        // The login page then explains why the user has to log in again.
        AuthenticateSession::redirectUsing(fn () => route('login', ['password_changed' => 1]));
    })
    ->withSchedule(function (Schedule $schedule) {
        $schedule->command('propositions:expire')->daily();
    })
    ->withExceptions(function (Exceptions $exceptions) {
        //
    })->create();
