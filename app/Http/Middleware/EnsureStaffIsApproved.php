<?php

namespace App\Http\Middleware;

use App\Policies\UserProfileActionPolicy;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Anyone can register as a matchmaker or manager and is logged in at once, still pending. Until an admin
 * approves the account, it only reaches the dashboard (which says the account is waiting), its own settings
 * and logout: no profile, list or action, whatever each page checks on its own.
 */
class EnsureStaffIsApproved
{
    /** Route names a pending or rejected staff account may still use. */
    private const ALLOWED_ROUTES = [
        'dashboard', 'logout', 'home', 'locations', 'secteurs',
        'profile.edit', 'profile.update', 'profile.update.post', 'profile.destroy',
        'password.edit', 'password.update', 'appearance',
        'verification.notice', 'verification.verify', 'verification.send',
        'password.confirm',
    ];

    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user
            || ! $user->hasAnyRole(['manager', 'matchmaker'])
            || UserProfileActionPolicy::isApprovedStaff($user)
            || in_array($request->route()?->getName(), self::ALLOWED_ROUTES, true)) {
            return $next($request);
        }

        // A page opened in the browser goes to the dashboard; any other request is refused.
        if ($request->isMethod('GET') && ! $request->expectsJson()) {
            return redirect()->route('dashboard');
        }

        abort(403, 'Votre compte n\'est pas encore validé.');
    }
}
