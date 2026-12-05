<?php

namespace Tests\Feature;

use App\Mail\ProspectCredentialsMail;
use App\Models\Agency;
use App\Models\Profile;
use App\Models\User;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Spatie\Permission\Models\Role;
use Tests\Concerns\MigratesInMemoryDatabase;
use Tests\TestCase;

/** A password change logs out the user's other sessions and "remember me" logins, never the device that changed it. */
class PasswordChangeLogsOutSessionsTest extends TestCase
{
    use MigratesInMemoryDatabase;

    private const PASSWORD = 'Secret-Pass-2026';

    private User $member;

    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateInMemoryDatabase();
        foreach (['admin', 'manager', 'matchmaker', 'user'] as $role) {
            Role::findOrCreate($role, 'web');
        }
        $this->member = User::factory()->create(['password' => Hash::make(self::PASSWORD), 'status' => 'member']);
        $this->member->assignRole('user');
        Profile::create(['user_id' => $this->member->id]);
    }

    private function loginUrl(): string
    {
        return route('login', ['password_changed' => 1]);
    }

    public function test_an_open_session_is_logged_out_once_the_password_changed_elsewhere(): void
    {
        $this->actingAs($this->member)->get(route('password.edit'))->assertOk();

        // Changed from somewhere else (staff, "Renvoyer les identifiants", reset link...).
        $this->member->forceFill(['password' => Hash::make('Changed-Elsewhere-1')])->save();

        // Same session, now seen with the account's new password.
        $this->actingAs($this->member->fresh())->get(route('password.edit'))->assertRedirect($this->loginUrl());
        $this->assertGuest();
    }

    public function test_a_session_whose_password_did_not_change_stays_open(): void
    {
        $this->actingAs($this->member)->get(route('password.edit'))->assertOk();
        $this->member->forceFill(['city' => 'Rabat'])->save();

        $this->actingAs($this->member->fresh())->get(route('password.edit'))->assertOk();
        $this->assertAuthenticatedAs($this->member);
    }

    public function test_changing_my_own_password_keeps_me_logged_in_on_this_device(): void
    {
        $this->actingAs($this->member)->get(route('password.edit'))->assertOk();

        $this->put(route('password.update'), [
            'current_password' => self::PASSWORD,
            'password' => 'My-New-Pass-2026',
            'password_confirmation' => 'My-New-Pass-2026',
        ])->assertSessionHasNoErrors();

        $this->get(route('password.edit'))->assertOk();
        $this->assertAuthenticatedAs($this->member);
    }

    public function test_a_remember_me_login_stops_working_after_the_password_changed(): void
    {
        $this->member->forceFill(['remember_token' => 'remember-token-123'])->save();
        $recaller = Auth::guard('web')->getRecallerName();
        $cookieFor = fn (User $user) => $user->id.'|remember-token-123|'.$user->getAuthPassword();

        $oldCookie = $cookieFor($this->member);
        $this->withCookie($recaller, $oldCookie)->get(route('password.edit'))->assertOk();
        Auth::forgetGuards();
        $this->flushSession();

        $this->member->forceFill(['password' => Hash::make('Changed-Elsewhere-1')])->save();

        $this->withCookie($recaller, $oldCookie)->get(route('password.edit'))->assertRedirect($this->loginUrl());
        $this->assertGuest();
    }

    public function test_resending_credentials_with_a_new_password_logs_the_member_out(): void
    {
        Mail::fake();
        $agency = Agency::create(['name' => 'Agence Casa', 'country' => 'MA', 'city' => 'Casablanca', 'address' => '1 Rue']);
        $matchmaker = User::factory()->create(['approval_status' => 'approved', 'agency_id' => $agency->id]);
        $matchmaker->assignRole('matchmaker');
        $this->member->forceFill(['assigned_matchmaker_id' => $matchmaker->id, 'agency_id' => $agency->id])->save();
        $hashBefore = $this->member->password;

        // No saved password: the resend generates one, which changes the member's password.
        $this->actingAs($matchmaker)->post(route('staff.prospects.resend-credentials', ['user' => $this->member->id]))
            ->assertSessionHasNoErrors();
        Mail::assertSent(ProspectCredentialsMail::class);
        $this->assertNotSame($hashBefore, $this->member->fresh()->password);

        // The member's session, started with the old password.
        Auth::forgetGuards();
        $this->flushSession();
        $this->actingAs($this->member)->get(route('password.edit'))->assertOk();
        $this->actingAs($this->member->fresh())->get(route('password.edit'))->assertRedirect($this->loginUrl());
        $this->assertGuest();
    }

    public function test_a_login_never_inherits_the_previous_accounts_session_check(): void
    {
        $other = User::factory()->create(['password' => Hash::make('Other-Pass-2026'), 'status' => 'member']);
        $other->assignRole('user');
        Profile::create(['user_id' => $other->id]);

        $this->actingAs($this->member)->get(route('password.edit'))->assertOk();
        auth()->logout(); // logged out without wiping the session

        $this->post(route('login'), ['email' => $other->email, 'password' => 'Other-Pass-2026']);
        $this->get(route('password.edit'))->assertOk();
        $this->assertAuthenticatedAs($other);
    }

    public function test_the_login_page_explains_why_the_user_was_logged_out(): void
    {
        $this->get($this->loginUrl())
            ->assertOk()
            ->assertInertia(fn ($page) => $page->where('status', 'Votre mot de passe a été modifié. Veuillez vous reconnecter.'));

        $this->get(route('login'))->assertInertia(fn ($page) => $page->where('status', null));
    }
}
