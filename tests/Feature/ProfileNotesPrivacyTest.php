<?php

namespace Tests\Feature;

use App\Models\Agency;
use App\Models\MatchmakerEvaluation;
use App\Models\MatchmakerNote;
use App\Models\Profile;
use App\Models\User;
use App\Services\UserActivityService;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\Models\Role;
use Tests\Concerns\MigratesInMemoryDatabase;
use Tests\TestCase;

/** Notes: read by every staff member who opens the profile, never sent to a member. */
class ProfileNotesPrivacyTest extends TestCase
{
    use MigratesInMemoryDatabase;

    private const SECRET = 'note-secrete-du-staff';

    private User $owner;

    private User $member;

    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateInMemoryDatabase();
        foreach (['admin', 'manager', 'matchmaker', 'user'] as $role) {
            Role::findOrCreate($role, 'web');
        }
        $this->owner = $this->staff('matchmaker');
        $this->member = $this->person();
        $this->member->update(['assigned_matchmaker_id' => $this->owner->id]);
        $this->member->profile->forceFill(['notes' => self::SECRET, 'recommendations' => self::SECRET])->save();
        MatchmakerNote::create(['user_id' => $this->member->id, 'author_id' => $this->owner->id, 'content' => self::SECRET]);
        MatchmakerEvaluation::create(['user_id' => $this->member->id, 'author_id' => $this->owner->id, 'defects' => self::SECRET]);
        UserActivityService::log($this->member->id, $this->owner->id, 'note', self::SECRET, []);
        UserActivityService::log($this->member->id, $this->owner->id, 'status_change', 'Compte activé.', []);
    }

    private function staff(string $role, string $approval = 'approved'): User
    {
        $agency = Agency::create(['name' => fake()->unique()->company(), 'country' => 'MA', 'city' => 'Casablanca', 'address' => '1 Rue']);
        $user = User::factory()->create(['approval_status' => $approval, 'agency_id' => $agency->id]);
        $user->assignRole($role);

        return $user;
    }

    private function person(): User
    {
        $user = User::factory()->create(['status' => 'member', 'gender' => 'female']);
        $user->assignRole('user');
        Profile::create(['user_id' => $user->id, 'account_status' => 'active'])->forceFill(['is_completed' => true])->save();

        return $user->refresh();
    }

    private function openProfile(User $viewer)
    {
        return $this->actingAs($viewer)->get(route('profile.show', ['username' => $this->member->username]))->assertOk();
    }

    public function test_every_matchmaker_manager_and_admin_reads_the_notes(): void
    {
        foreach (['matchmaker', 'manager', 'admin'] as $role) {
            $this->openProfile($this->staff($role))->assertInertia(fn (Assert $page) => $page
                ->where('canViewNotes', true)->has('matchmakerNotes', 1)->where('matchmakerNotes.0.content', self::SECRET));
        }
        $this->openProfile($this->owner)->assertInertia(fn (Assert $page) => $page
            ->where('canViewNotes', true)->where('evaluationAccessLevel', 'write')->where('matchmakerEvaluation.defects', self::SECRET));
    }

    public function test_staff_whose_account_is_not_approved_read_nothing(): void
    {
        foreach (['pending', 'rejected'] as $approval) {
            foreach (['matchmaker', 'manager'] as $role) {
                // Not approved: sent back to the dashboard (which says the account is waiting), nothing else.
                $this->actingAs($this->staff($role, $approval))->get(route('profile.show', ['username' => $this->member->username]))
                    ->assertRedirect(route('dashboard'))
                    ->assertDontSee(self::SECRET);
            }
        }

        // Registering as staff logs the account in, still pending.
        auth()->logout();
        $this->post('/staff/register', [
            'name' => 'nouveau-staff', 'email' => 'nouveau@example.com', 'phone' => '0600000000', 'role' => 'matchmaker', 'agency' => 'X',
            'password' => 'Password123!', 'password_confirmation' => 'Password123!',
        ]);
        $this->assertAuthenticated();
        $this->get(route('profile.show', ['username' => $this->member->username]))->assertRedirect(route('dashboard'))->assertDontSee(self::SECRET);
    }

    public function test_reading_the_notes_gives_no_other_right(): void
    {
        $other = $this->staff('matchmaker');

        $this->openProfile($other)->assertInertia(fn (Assert $page) => $page
            ->where('evaluationAccessLevel', 'none')->where('matchmakerEvaluation', null));
        $this->actingAs($other)->post(route('users.notes.add', ['user' => $this->member->id]), ['content' => 'x'])->assertForbidden();
        $this->actingAs($other)->delete(route('users.notes.delete', ['user' => $this->member->id, 'note' => MatchmakerNote::first()->id]))->assertForbidden();
        $this->assertSame(1, MatchmakerNote::count());
    }

    public function test_no_page_sends_the_note_to_a_member(): void
    {
        foreach ([$this->member, $this->person()] as $viewer) {
            $this->openProfile($viewer)
                ->assertDontSee(self::SECRET)
                ->assertInertia(fn (Assert $page) => $page->where('canViewNotes', false)->where('matchmakerNotes', [])->where('matchmakerEvaluation', null));
        }
        foreach (['dashboard', 'profile.edit', 'profile.index', 'profile.info', 'mes-rdvs', 'propositions', 'staff.news-feed'] as $route) {
            $this->actingAs($this->member)->get(route($route))->assertDontSee(self::SECRET);
        }
    }

    public function test_members_do_not_get_note_entries_in_their_activity_whatever_the_filter(): void
    {
        foreach ([[], ['type' => 'note'], ['search' => 'secrete']] as $filters) {
            $this->actingAs($this->member)->get(route('user.activity', $filters))->assertOk()->assertDontSee(self::SECRET);
        }
        $this->actingAs($this->member)->get(route('user.activity'))->assertInertia(fn (Assert $page) => $page
            ->has('activities.data', 1)->where('activities.data.0.type', 'status_change'));
    }

    public function test_staff_who_follow_the_profile_keep_note_entries_and_others_do_not_get_the_history(): void
    {
        foreach ([$this->owner, $this->staff('admin')] as $viewer) {
            $this->actingAs($viewer)->get(route('staff.activity', ['user_id' => $this->member->id]))
                ->assertInertia(fn (Assert $page) => $page->has('activities.data', 2));
        }
        $manager = $this->staff('manager');
        $this->member->update(['agency_id' => $manager->agency_id]);
        $this->actingAs($manager)->get(route('staff.activity', ['user_id' => $this->member->id]))
            ->assertInertia(fn (Assert $page) => $page->has('activities.data', 2));

        $this->actingAs($this->staff('matchmaker'))->get(route('staff.activity', ['user_id' => $this->member->id]))->assertDontSee(self::SECRET);
    }

    public function test_staff_without_an_agency_or_approval_do_not_get_histories_of_profiles_without_an_agency(): void
    {
        // Typical new registration: no agency, no matchmaker yet.
        $this->member->update(['agency_id' => null, 'assigned_matchmaker_id' => null]);

        foreach (['pending', 'approved'] as $approval) {
            $manager = User::factory()->create(['approval_status' => $approval, 'agency_id' => null]);
            $manager->assignRole('manager');
            $response = $this->actingAs($manager)->get(route('staff.activity', ['user_id' => $this->member->id]));
            $response->assertDontSee(self::SECRET);
            if ($approval === 'pending') {
                $response->assertRedirect(route('dashboard'));
            }
        }

        // An approved manager without an agency still sees the profiles they validated.
        $manager = User::factory()->create(['approval_status' => 'approved', 'agency_id' => null]);
        $manager->assignRole('manager');
        $this->member->update(['validated_by_manager_id' => $manager->id]);
        $this->actingAs($manager)->get(route('staff.activity', ['user_id' => $this->member->id]))
            ->assertInertia(fn (Assert $page) => $page->has('activities.data', 2));
    }

    public function test_staff_screens_still_receive_the_profile_notes(): void
    {
        $this->openProfile($this->owner)->assertInertia(fn (Assert $page) => $page->where('profile.notes', self::SECRET));
    }
}
