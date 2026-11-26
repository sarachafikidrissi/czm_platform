<?php

namespace Tests\Feature;

use App\Models\Agency;
use App\Models\Profile;
use App\Models\User;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Hash;
use Spatie\Permission\Models\Role;
use Tests\Concerns\MigratesInMemoryDatabase;
use Tests\TestCase;

/**
 * Anyone can register as staff and is logged in at once, still pending. Until an admin approves the account,
 * it reaches only the dashboard, its own settings and logout.
 */
class PendingStaffAccessTest extends TestCase
{
    use MigratesInMemoryDatabase;

    private const PASSWORD = 'Password123!';

    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateInMemoryDatabase();
        foreach (['admin', 'manager', 'matchmaker', 'user'] as $role) {
            Role::findOrCreate($role, 'web');
        }
    }

    private function person(array $attributes = []): User
    {
        $user = User::factory()->create($attributes + ['status' => 'prospect', 'gender' => 'male', 'agency_id' => null, 'assigned_matchmaker_id' => null]);
        $user->assignRole('user');
        Profile::create(['user_id' => $user->id, 'account_status' => 'active'])->forceFill(['is_completed' => true])->save();

        return $user->refresh();
    }

    private function registerAsStaff(string $role): User
    {
        $this->post('/staff/register', [
            'name' => "nouveau-{$role}", 'email' => "nouveau-{$role}@example.com", 'phone' => '0600000000', 'role' => $role, 'agency' => 'X',
            'password' => self::PASSWORD, 'password_confirmation' => self::PASSWORD,
        ]);
        $this->assertAuthenticated();

        return auth()->user();
    }

    public function test_a_self_registered_account_cannot_take_over_a_prospect(): void
    {
        foreach (['manager', 'matchmaker'] as $role) {
            $prospect = $this->person();
            $member = $this->person(['status' => 'member', 'approved_at' => now()]);
            $member->profile->forceFill(['cin' => Crypt::encryptString('AB12345')])->save();
            $rejected = $this->person(['rejection_reason' => 'Injoignable']);
            $this->registerAsStaff($role);

            $this->post(route('staff.prospects.self-assign', ['user' => $prospect->id]))->assertForbidden();
            $this->put(route('staff.prospects.password.update', ['user' => $prospect->id]), ['password' => self::PASSWORD, 'password_confirmation' => self::PASSWORD])->assertForbidden();
            $this->post(route('staff.prospects.validation-info.update', ['user' => $member->id]), ['cin' => 'ZZ99999'])->assertForbidden();
            $this->post(route('staff.prospects.accept', ['user' => $rejected->id]), ['acceptance_reason' => 'x'])->assertForbidden();
            $this->post(route('staff.prospects.rappeler', ['user' => $prospect->id]))->assertForbidden();
            $this->post(route('staff.prospects.toggle-traite', ['user' => $prospect->id]))->assertForbidden();
            $this->post(route('users.notes.add', ['user' => $prospect->id]), ['content' => 'x'])->assertForbidden();
            $this->getJson(route('staff.search', ['q' => $prospect->name]))->assertForbidden();

            $prospect->refresh();
            $this->assertNull($prospect->assigned_matchmaker_id);
            $this->assertFalse(Hash::check(self::PASSWORD, $prospect->password));
            $this->assertSame('AB12345', Crypt::decryptString($member->profile->fresh()->cin));
            $this->assertNotNull($rejected->fresh()->rejection_reason);
            auth()->logout();
        }
    }

    public function test_pages_send_a_pending_account_to_its_waiting_dashboard(): void
    {
        $prospect = $this->person();
        $this->registerAsStaff('manager');

        foreach ([route('staff.news-feed'), route('staff.agency-prospects'), route('profile.show', ['username' => $prospect->username]), route('staff.activity')] as $page) {
            $this->get($page)->assertRedirect(route('dashboard'));
        }
        $this->get(route('dashboard'))->assertOk();
        $this->get(route('profile.edit'))->assertOk();
        $this->post(route('logout'))->assertRedirect();
        $this->assertGuest();
    }

    public function test_approved_staff_admins_and_members_are_not_affected(): void
    {
        $agency = Agency::create(['name' => 'Agence Casa', 'country' => 'MA', 'city' => 'Casablanca', 'address' => '1 Rue']);
        $manager = User::factory()->create(['approval_status' => 'approved', 'agency_id' => $agency->id]);
        $manager->assignRole('manager');
        $prospect = $this->person();

        $this->actingAs($manager)->get(route('staff.news-feed'))->assertOk();
        $this->actingAs($manager)->postJson(route('staff.prospects.self-assign', ['user' => $prospect->id]))->assertOk();
        $this->assertSame($manager->id, $prospect->fresh()->assigned_matchmaker_id);

        // An admin's approval status is not checked.
        $admin = User::factory()->create(['approval_status' => 'pending']);
        $admin->assignRole('admin');
        $this->actingAs($admin)->get(route('admin.prospects'))->assertOk();

        // Members keep their pages (approval_status is a staff field).
        $member = $this->person(['status' => 'member']);
        $this->actingAs($member)->get(route('staff.news-feed'))->assertOk();
        $this->actingAs($member)->get(route('profile.show', ['username' => $member->username]))->assertOk();
    }
}
