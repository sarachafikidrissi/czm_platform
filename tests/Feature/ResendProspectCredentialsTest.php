<?php

namespace Tests\Feature;

use App\Mail\ProspectCredentialsMail;
use App\Models\Agency;
use App\Models\Profile;
use App\Models\User;
use App\Policies\UserProfileActionPolicy;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Spatie\Permission\Models\Role;
use Tests\Concerns\MigratesInMemoryDatabase;
use Tests\TestCase;

/** Staff send the login credentials email again, and are told when an email could not be sent. */
class ResendProspectCredentialsTest extends TestCase
{
    use MigratesInMemoryDatabase;

    private const PASSWORD = 'Secret-Pass-2026';

    private Agency $agency;

    private User $matchmaker;

    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateInMemoryDatabase();
        foreach (['admin', 'manager', 'matchmaker', 'user'] as $role) {
            Role::findOrCreate($role, 'web');
        }
        $this->agency = Agency::create(['name' => 'Agence Casa', 'country' => 'MA', 'city' => 'Casablanca', 'address' => '1 Rue']);
        $this->matchmaker = $this->staff('matchmaker');
    }

    private function staff(string $role, ?int $agencyId = null): User
    {
        $user = User::factory()->create(['approval_status' => 'approved', 'agency_id' => $agencyId ?? $this->agency->id]);
        $user->assignRole($role);

        return $user;
    }

    private function prospect(array $attributes = [], bool $withPassword = true): User
    {
        $user = User::factory()->create($attributes + [
            'password' => Hash::make(self::PASSWORD),
            'status' => 'prospect',
            'assigned_matchmaker_id' => $this->matchmaker->id,
            'agency_id' => $this->agency->id,
        ]);
        $user->assignRole('user');
        Profile::create(['user_id' => $user->id]);
        if ($withPassword) {
            $user->password_reveal = Crypt::encryptString(self::PASSWORD);
            $user->save();
        }

        return $user;
    }

    private function resend(User $viewer, User $target)
    {
        return $this->actingAs($viewer)->post(route('staff.prospects.resend-credentials', ['user' => $target->id]));
    }

    public function test_the_assigned_matchmaker_resends_the_saved_password_to_the_current_email(): void
    {
        Mail::fake();
        $prospect = $this->prospect(['email' => 'corrected@example.com']);

        $this->resend($this->matchmaker, $prospect)
            ->assertSessionHasNoErrors()
            ->assertSessionHas('credentials_sent', 'Identifiants envoyés à corrected@example.com.')
            ->assertSessionMissing('success'); // shown in a toast, not also in the layout banner

        Mail::assertSent(ProspectCredentialsMail::class, fn (ProspectCredentialsMail $mail) => $mail->hasTo('corrected@example.com')
            && $mail->email === 'corrected@example.com'
            && $mail->password === self::PASSWORD);
        $this->assertTrue(Hash::check(self::PASSWORD, $prospect->fresh()->password));
    }

    public function test_only_the_staff_who_may_change_the_password_may_resend(): void
    {
        Mail::fake();
        $prospect = $this->prospect();
        $otherAgency = Agency::create(['name' => 'Agence Rabat', 'country' => 'MA', 'city' => 'Rabat', 'address' => '2 Rue']);

        $this->resend($this->staff('admin'), $prospect)->assertSessionHasNoErrors();
        $this->resend($this->staff('manager'), $prospect)->assertSessionHasNoErrors();
        Mail::assertSentCount(2);

        $this->resend($this->staff('matchmaker'), $prospect)->assertForbidden();
        $this->resend($this->staff('manager', $otherAgency->id), $prospect)->assertForbidden();
        $this->resend($prospect, $prospect)->assertForbidden();
        Mail::assertSentCount(2);
    }

    public function test_a_staff_account_never_receives_its_password_by_email(): void
    {
        Mail::fake();
        $colleague = $this->staff('matchmaker');
        $colleague->password_reveal = Crypt::encryptString(self::PASSWORD);
        $colleague->save();

        $this->resend($this->staff('admin'), $colleague)->assertForbidden();
        Mail::assertNothingSent();
    }

    /** Asserts a new password was saved on the account and is the one emailed. */
    private function assertNewPasswordSent(User $prospect): void
    {
        $prospect->refresh();
        $sent = null;
        Mail::assertSent(ProspectCredentialsMail::class, function (ProspectCredentialsMail $mail) use (&$sent) {
            $sent = $mail->password;

            return true;
        });

        $this->assertNotSame(self::PASSWORD, $sent);
        $this->assertTrue(Hash::check($sent, $prospect->password));
        $this->assertSame($sent, Crypt::decryptString($prospect->password_reveal));
    }

    public function test_a_self_registered_member_without_a_saved_password_gets_a_new_one(): void
    {
        Mail::fake();
        $prospect = $this->prospect(['email' => 'self@example.com'], withPassword: false);

        $this->resend($this->matchmaker, $prospect)
            ->assertSessionHasNoErrors()
            ->assertSessionHas('credentials_sent', 'Un nouveau mot de passe a été généré et envoyé à self@example.com.');

        $this->assertNewPasswordSent($prospect);
    }

    public function test_a_saved_password_the_member_changed_since_is_never_sent(): void
    {
        Mail::fake();
        $prospect = $this->prospect();
        // The member changed their own password: the saved copy is now outdated.
        $prospect->update(['password' => Hash::make('Changed-By-Member-1')]);

        $this->actingAs($this->matchmaker)->getJson(route('staff.prospects.current-password', ['user' => $prospect->id]))
            ->assertOk()->assertJson(['current_password' => null]);

        $this->resend($this->matchmaker, $prospect)->assertSessionHasNoErrors();

        $this->assertNewPasswordSent($prospect);
    }

    public function test_staff_are_told_when_the_email_could_not_be_sent(): void
    {
        $prospect = $this->prospect(['email' => 'wrong@example.com']);
        Mail::shouldReceive('to')->andThrow(new \RuntimeException('550 5.1.1 The email account does not exist'));

        $response = $this->resend($this->matchmaker, $prospect)->assertSessionHasErrors('credentials');

        $this->assertStringContainsString('wrong@example.com', session('errors')->first('credentials'));
        $response->assertSessionMissing('credentials_sent');
    }

    public function test_a_failed_email_never_replaces_the_members_password(): void
    {
        $prospect = $this->prospect([], withPassword: false);
        $hashBefore = $prospect->password;
        Mail::shouldReceive('to')->andThrow(new \RuntimeException('Connection refused'));

        $this->resend($this->matchmaker, $prospect)->assertSessionHasErrors('credentials');

        $prospect->refresh();
        $this->assertSame($hashBefore, $prospect->password);
        $this->assertNull($prospect->password_reveal);
    }

    public function test_a_deactivated_account_is_refused(): void
    {
        Mail::fake();
        $prospect = $this->prospect();
        $prospect->profile->update(['account_status' => 'desactivated']);

        $this->resend($this->staff('admin'), $prospect)->assertForbidden();
        Mail::assertNothingSent();
    }

    public function test_the_same_profile_is_emailed_at_most_three_times_in_ten_minutes(): void
    {
        Mail::fake();
        $prospect = $this->prospect();

        foreach (range(1, 3) as $attempt) {
            $this->resend($this->matchmaker, $prospect)->assertSessionHasNoErrors();
        }
        $this->resend($this->staff('admin'), $prospect)->assertSessionHasErrors('credentials');

        Mail::assertSentCount(3);
        $this->travel(11)->minutes();
        $this->resend($this->matchmaker, $prospect)->assertSessionHasNoErrors();
        Mail::assertSentCount(4);
    }

    public function test_the_profile_menu_offers_it_to_the_same_people_the_endpoint_allows(): void
    {
        $prospect = $this->prospect();
        $policy = app(UserProfileActionPolicy::class);
        $ability = fn (User $viewer) => $policy->abilities($viewer, $prospect->fresh())['actions']['renvoyerIdentifiants'];

        $this->assertTrue($ability($this->matchmaker)['allowed']);
        $this->assertTrue($ability($this->staff('admin'))['allowed']);
        $this->assertTrue($ability($this->staff('manager'))['allowed']);
        $this->assertFalse($ability($this->staff('matchmaker'))['allowed']);

        $prospect->profile->update(['account_status' => 'desactivated']);
        $this->assertFalse($ability($this->matchmaker)['visible']);
    }

    private function storeProspect(array $data = [])
    {
        return $this->actingAs($this->matchmaker)->post(route('staff.prospects.store'), $data + [
            'name' => 'nouveau01', 'email' => 'nouveau@example.com', 'phone' => '0600000000', 'gender' => 'male',
            'country' => 'Maroc', 'city' => 'Rabat', 'password' => self::PASSWORD, 'password_confirmation' => self::PASSWORD,
        ]);
    }

    public function test_creating_a_prospect_names_the_address_the_credentials_were_sent_to(): void
    {
        Mail::fake();

        $this->storeProspect()
            ->assertSessionHasNoErrors()
            ->assertRedirect(route('staff.agency-prospects'))
            ->assertSessionHas('success', 'Prospect créé avec succès. Les identifiants ont été envoyés à nouveau@example.com.');

        Mail::assertSent(ProspectCredentialsMail::class, fn (ProspectCredentialsMail $mail) => $mail->hasTo('nouveau@example.com'));
    }

    public function test_creating_a_prospect_still_works_but_warns_when_the_email_fails(): void
    {
        Mail::shouldReceive('to')->andThrow(new \RuntimeException('Connection refused'));

        $this->storeProspect()
            ->assertSessionHasNoErrors()
            ->assertRedirect(route('staff.agency-prospects'))
            ->assertSessionMissing('success')
            ->assertSessionMissing('error'); // shown in the alert modal, not the layout banner

        $this->assertStringContainsString('nouveau@example.com', session('credentials_email_error'));
        $this->assertDatabaseHas('users', ['email' => 'nouveau@example.com', 'status' => 'prospect']);
    }
}
