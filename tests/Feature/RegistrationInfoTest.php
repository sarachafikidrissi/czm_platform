<?php

namespace Tests\Feature;

use App\Models\Agency;
use App\Models\Profile;
use App\Models\Proposition;
use App\Models\PropositionRequest;
use App\Models\Rdv;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\Models\Role;
use Tests\Concerns\MigratesInMemoryDatabase;
use Tests\TestCase;

/** Staff correct the information a member entered at registration. */
class RegistrationInfoTest extends TestCase
{
    use MigratesInMemoryDatabase;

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

    private function staff(string $role, string $approval = 'approved', bool $withAgency = true): User
    {
        $user = User::factory()->create(['approval_status' => $approval, 'agency_id' => $withAgency ? $this->agency->id : null]);
        $user->assignRole($role);

        return $user;
    }

    private function member(array $attributes = [], array $profile = []): User
    {
        $user = User::factory()->create($attributes + [
            'gender' => 'male', 'country' => 'Maroc', 'city' => 'Rabat', 'status' => 'member',
            'assigned_matchmaker_id' => $this->matchmaker->id, 'agency_id' => $this->agency->id,
        ]);
        $user->assignRole('user');
        Profile::create(['user_id' => $user->id])->forceFill($profile)->save();

        return $user;
    }

    private function send(User $viewer, User $target, array $data = [])
    {
        return $this->actingAs($viewer)->post(route('staff.prospects.registration-info.update', ['user' => $target->id]), $data + [
            'name' => $target->name, 'email' => $target->email, 'phone' => $target->phone,
            'gender' => $target->gender, 'country' => $target->country, 'city' => $target->city,
        ]);
    }

    public function test_the_assigned_matchmaker_corrects_every_field_and_the_username_stays(): void
    {
        $member = $this->member(['name' => 'hajar05']);
        $username = $member->username;

        $this->send($this->matchmaker, $member, [
            'name' => 'hajar06', 'email' => 'New.Mail@Example.com', 'phone' => '0600000000', 'gender' => 'female', 'country' => 'France', 'city' => 'Lyon',
        ])->assertSessionHasNoErrors()->assertRedirect();

        $member->refresh();
        $this->assertSame(['hajar06', 'new.mail@example.com', '0600000000', 'female', 'France', 'Lyon'], [
            $member->name, $member->email, $member->phone, $member->gender, $member->country, $member->city,
        ]);
        $this->assertSame($username, $member->username);
        $this->assertNull($member->email_verified_at);
    }

    public function test_only_the_assigned_staff_or_an_admin_may_correct_it(): void
    {
        $member = $this->member();
        $assignedManager = $this->staff('manager');
        $ofManager = $this->member(['assigned_matchmaker_id' => $assignedManager->id]);

        $this->send($this->staff('admin'), $member, ['city' => 'Fès'])->assertSessionHasNoErrors();
        $this->send($assignedManager, $ofManager, ['city' => 'Fès'])->assertSessionHasNoErrors();
        $this->assertSame('Fès', $member->fresh()->city);
        $this->assertSame('Fès', $ofManager->fresh()->city);

        $this->send($this->staff('matchmaker'), $member, ['city' => 'Oujda'])->assertForbidden();
        $this->send($this->staff('manager'), $member, ['city' => 'Oujda'])->assertForbidden();
        $this->send($member, $member, ['city' => 'Oujda'])->assertForbidden();
        $this->assertSame('Fès', $member->fresh()->city);
    }

    public function test_staff_whose_account_is_not_approved_change_nothing(): void
    {
        $unassigned = $this->member(['status' => 'prospect', 'assigned_matchmaker_id' => null]);
        $noAgency = $this->member(['status' => 'prospect', 'assigned_matchmaker_id' => null, 'agency_id' => null]);
        $step1 = ['currentStep' => 1, 'nom' => 'X', 'prenom' => 'X', 'dateNaissance' => '1990-01-01', 'niveauEtudes' => 'x', 'situationProfessionnelle' => 'x'];

        $refused = [
            [$this->staff('manager', 'pending'), $unassigned],          // pending, same agency
            [$this->staff('manager', 'pending', false), $noAgency],     // self-registered: neither has an agency
            [$this->staff('manager', 'rejected'), $unassigned],
            [$this->staff('manager', 'approved', false), $noAgency],    // approved, but "no agency" is not a shared agency
        ];
        foreach ($refused as [$viewer, $target]) {
            $email = $target->email;
            $this->send($viewer, $target, ['email' => 'attacker@example.com'])->assertForbidden();
            $page = $this->actingAs($viewer)->get(route('staff.prospects.profile.edit', ['user' => $target->id]));
            $viewer->approval_status === 'approved' ? $page->assertForbidden() : $page->assertRedirect(route('dashboard'));
            $this->actingAs($viewer)->post(route('staff.prospects.profile.update', ['user' => $target->id]), $step1)->assertForbidden();
            $this->assertSame($email, $target->fresh()->email);
            $this->assertNull(Profile::where('user_id', $target->id)->value('nom'));
        }

        // A pending matchmaker who already has the member.
        $pending = $this->staff('matchmaker', 'pending');
        $this->send($pending, $this->member(['assigned_matchmaker_id' => $pending->id]))->assertForbidden();

        // An approved manager keeps the unassigned prospects of their agency: opening, saving a step, correcting.
        $manager = $this->staff('manager');
        $this->actingAs($manager)->post(route('staff.prospects.profile.update', ['user' => $unassigned->id]), $step1)->assertSessionHasNoErrors();
        $this->send($manager, $unassigned, ['city' => 'Fès'])->assertSessionHasNoErrors();
        $this->assertSame('Fès', $unassigned->fresh()->city);
    }

    public function test_a_staff_account_is_never_changed_by_this_form(): void
    {
        $colleague = $this->staff('matchmaker');
        // Same agency, unassigned, default "prospect" status: the editProfile rule alone would let the manager in.
        $this->send($this->staff('manager'), $colleague, ['email' => 'taken@example.com'])->assertForbidden();
        $this->send($this->staff('admin'), $colleague, ['email' => 'taken@example.com'])->assertForbidden();
        $this->assertNotSame('taken@example.com', $colleague->fresh()->email);
    }

    public function test_validation_keeps_registration_rules(): void
    {
        $other = $this->member(['email' => 'used@example.com']);
        $member = $this->member();

        $this->send($this->matchmaker, $member, ['email' => 'USED@example.com'])->assertSessionHasErrors('email');
        $this->send($this->matchmaker, $member, ['name' => $other->name])->assertSessionHasErrors('name');
        $this->send($this->matchmaker, $member, ['name' => '', 'phone' => '', 'city' => ''])->assertSessionHasErrors(['name', 'phone', 'city']);
        $this->send($this->matchmaker, $member, ['gender' => 'x'])->assertSessionHasErrors('gender');
        $this->assertSame('used@example.com', $other->fresh()->email);

        // A value that was never filled (older account) does not block the correction.
        $incomplete = $this->member(['phone' => '', 'city' => null]);
        $this->send($this->matchmaker, $incomplete, ['gender' => 'female'])->assertSessionHasNoErrors();
        $this->assertSame(['female', ''], [$incomplete->fresh()->gender, $incomplete->fresh()->phone]);
    }

    public function test_changing_the_gender_clears_the_answers_it_does_not_allow(): void
    {
        $toWoman = $this->member(['gender' => 'male'], ['etat_matrimonial' => 'marie', 'has_children' => true, 'children_count' => 2]);
        $this->send($this->matchmaker, $toWoman, ['gender' => 'female'])->assertSessionHasErrors('maritalStatus');
        $this->send($this->matchmaker, $toWoman, ['gender' => 'female', 'maritalStatus' => 'marie'])->assertSessionHasErrors('maritalStatus');
        $this->assertSame('male', $toWoman->fresh()->gender);
        $this->send($this->matchmaker, $toWoman, ['gender' => 'female', 'maritalStatus' => 'celibataire'])->assertSessionHasNoErrors();
        $profile = Profile::where('user_id', $toWoman->id)->first();
        $this->assertSame(['celibataire', false, null], [$profile->etat_matrimonial, $profile->has_children, $profile->children_count]);

        $widow = $this->member(['gender' => 'male'], ['etat_matrimonial' => 'marie', 'has_children' => true, 'children_count' => 2]);
        $this->send($this->matchmaker, $widow, ['gender' => 'female', 'maritalStatus' => 'veuf'])->assertSessionHasNoErrors();
        $profile = Profile::where('user_id', $widow->id)->first();
        $this->assertSame(['veuf', true, 2], [$profile->etat_matrimonial, $profile->has_children, (int) $profile->children_count]);

        $toMan = $this->member(['gender' => 'female'], ['etat_matrimonial' => 'divorce', 'situation_matrimoniale_recherche' => ['marie', 'celibataire']]);
        $this->send($this->matchmaker, $toMan, ['gender' => 'male'])->assertSessionHasNoErrors();
        $profile = Profile::where('user_id', $toMan->id)->first();
        $this->assertSame(['celibataire'], $profile->situation_matrimoniale_recherche);
        $this->assertSame('divorce', $profile->etat_matrimonial);
    }

    public function test_the_gender_is_locked_by_an_active_proposition_or_rdv_but_the_rest_is_not(): void
    {
        $withProposition = $this->member();
        $woman = $this->member(['gender' => 'female']);
        Proposition::create([
            'matchmaker_id' => $this->matchmaker->id, 'reference_user_id' => $withProposition->id, 'compatible_user_id' => $woman->id,
            'recipient_user_id' => $withProposition->id, 'message' => 'Bonjour', 'status' => 'pending',
        ]);
        $withRdv = $this->member();
        Rdv::create([
            'matchmaker_id' => $this->matchmaker->id, 'reference_user_id' => $withRdv->id, 'compatible_user_id' => $this->member(['gender' => 'female'])->id,
            'status' => Rdv::STATUS_REUSSI, 'regle' => 'both', 'message' => 'x',
        ]);

        foreach ([$withProposition, $withRdv] as $member) {
            $this->send($this->matchmaker, $member, ['gender' => 'female', 'city' => 'Fès'])->assertSessionHasErrors('gender');
            $this->assertSame(['male', 'Rabat'], [$member->fresh()->gender, $member->fresh()->city]);
            $this->send($this->matchmaker, $member, ['city' => 'Fès'])->assertSessionHasNoErrors();
            $this->assertSame('Fès', $member->fresh()->city);
        }
    }

    public function test_a_profile_that_became_married_after_validation_is_never_left_without_a_marital_status(): void
    {
        $man = $this->member(['gender' => 'male'], ['etat_matrimonial' => 'celibataire']);

        // Another staff member saves step 2 ("married") between the validation and the save.
        $reads = 0;
        User::retrieved(function (User $user) use ($man, &$reads) {
            if ($user->id === $man->id && ++$reads === 2) {
                Profile::where('user_id', $man->id)->update(['etat_matrimonial' => 'marie']);
            }
        });

        $this->send($this->matchmaker, $man, ['gender' => 'female'])->assertSessionHasErrors('maritalStatus');

        // Nothing saved (the simulated save ran inside the same transaction, so it is rolled back too).
        $this->assertSame('male', $man->fresh()->gender);
        $this->assertNotNull(Profile::where('user_id', $man->id)->value('etat_matrimonial'));
    }

    public function test_the_gender_is_locked_by_an_open_proposition_request_on_either_side(): void
    {
        $otherMatchmaker = $this->staff('matchmaker');
        foreach (['pending', 'accepted'] as $status) {
            $man = $this->member();
            $woman = $this->member(['gender' => 'female']);
            $request = PropositionRequest::create([
                'reference_user_id' => $man->id, 'compatible_user_id' => $woman->id, 'from_matchmaker_id' => $this->matchmaker->id,
                'to_matchmaker_id' => $otherMatchmaker->id, 'message' => 'm', 'status' => $status,
            ]);

            $this->send($this->matchmaker, $man, ['gender' => 'female'])->assertSessionHasErrors('gender');
            $this->send($this->matchmaker, $woman, ['gender' => 'male'])->assertSessionHasErrors('gender');

            $request->update(['status' => 'rejected']);
            $this->send($this->matchmaker, $man, ['gender' => 'female'])->assertSessionHasNoErrors();
        }
    }

    public function test_two_profiles_of_the_same_gender_are_never_paired(): void
    {
        $first = $this->member();
        $second = $this->member();
        $pair = ['reference_user_id' => $first->id, 'compatible_user_id' => $second->id, 'message' => 'Bonjour'];

        $this->actingAs($this->matchmaker)->postJson(route('staff.propositions.store'), $pair + ['send_to_reference' => true, 'send_to_compatible' => true])
            ->assertStatus(422)->assertJsonPath('error', 'same_gender');
        $this->actingAs($this->matchmaker)->postJson(route('staff.propositions.send-to-other'), $pair + ['recipient_user_id' => $second->id])
            ->assertStatus(422)->assertJsonPath('error', 'same_gender');
        $this->assertSame(0, Proposition::count());

        // A request opened before the gender was corrected cannot be accepted any more.
        $otherMatchmaker = $this->staff('matchmaker');
        $second->update(['assigned_matchmaker_id' => $otherMatchmaker->id]);
        $request = PropositionRequest::create([
            'reference_user_id' => $first->id, 'compatible_user_id' => $second->id, 'from_matchmaker_id' => $this->matchmaker->id,
            'to_matchmaker_id' => $otherMatchmaker->id, 'message' => 'm', 'status' => 'pending',
        ]);
        $this->actingAs($otherMatchmaker)->post(route('staff.proposition-requests.respond', ['propositionRequest' => $request->id]), ['status' => 'accepted', 'organizer' => 'moi'])
            ->assertSessionHasErrors('accept');
        $this->assertSame('pending', $request->fresh()->status);

        $failed = Rdv::create([
            'matchmaker_id' => $this->matchmaker->id, 'reference_user_id' => $first->id, 'compatible_user_id' => $second->id,
            'status' => Rdv::STATUS_ECHEC, 'regle' => 'x', 'message' => 'x',
        ]);
        $this->actingAs($this->matchmaker)->postJson(route('staff.rdv.store'), ['from_failed_rdv_id' => $failed->id, 'motif_de_recreation' => 'x'])->assertStatus(422);
        $this->assertSame(1, Rdv::count());
    }

    public function test_the_staff_form_is_prefilled_with_the_registration_information(): void
    {
        $member = $this->member(['name' => 'hajar05']);

        $this->actingAs($this->matchmaker)->get(route('staff.prospects.profile.edit', ['user' => $member->id]))
            ->assertInertia(fn (Assert $page) => $page
                ->where('canEditRegistrationInfo', true)
                ->where('prospect.name', 'hajar05')->where('prospect.email', $member->email)->where('prospect.gender', 'male')
                ->where('prospect.country', 'Maroc')->where('prospect.city', 'Rabat')->where('prospect.phone', $member->phone));
    }
}
