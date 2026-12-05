<?php

namespace Tests;

use Illuminate\Contracts\Auth\Authenticatable;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    /**
     * Acting as another account in the same test is a separate browser login in real life: the previous account's
     * password hash kept in the session by AuthenticateSession must not log the new account out.
     * Acting as the same account again keeps it, so a password change is still detected.
     */
    public function be(Authenticatable $user, $guard = null)
    {
        $auth = $this->app['auth']->guard($guard);
        if (! $auth->hasUser() || $auth->user()->getAuthIdentifier() !== $user->getAuthIdentifier()) {
            $this->app['session']->forget('password_hash_'.($guard ?? $this->app['auth']->getDefaultDriver()));
        }

        return parent::be($user, $guard);
    }
}
