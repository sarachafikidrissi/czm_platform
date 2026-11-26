<?php

namespace Tests\Feature;

use App\Models\Profile;
use App\Models\User;
use Spatie\Permission\Models\Role;
use Tests\Concerns\MigratesInMemoryDatabase;
use Tests\TestCase;

/** Steps 2 and 3 of the profile form (member and staff): married men's children, sought marital statuses. */
class ProfileFormRulesTest extends TestCase
{
    use MigratesInMemoryDatabase;

    private User $matchmaker;

    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateInMemoryDatabase();
        foreach (['admin', 'manager', 'matchmaker', 'user'] as $role) {
            Role::findOrCreate($role, 'web');
        }
        $this->matchmaker = User::factory()->create(['approval_status' => 'approved']);
        $this->matchmaker->assignRole('matchmaker');
    }

    private function prospect(string $gender): User
    {
        $user = User::factory()->create(['gender' => $gender, 'status' => 'prospect', 'assigned_matchmaker_id' => $this->matchmaker->id]);
        $user->assignRole('user');
        Profile::create(['user_id' => $user->id]);

        return $user;
    }

    /** Sends a step as the member, then as the staff, and returns what each one saved. */
    private function saveStep(string $gender, array $data): array
    {
        $results = [];
        foreach (['member', 'staff'] as $actor) {
            $user = $this->prospect($gender);
            $response = $actor === 'member'
                ? $this->actingAs($user)->post(route('profile.store'), $data)
                : $this->actingAs($this->matchmaker)->post(route('staff.prospects.profile.update', ['user' => $user->id]), $data);
            $results[$actor] = [$response, Profile::where('user_id', $user->id)->first()];
        }

        return $results;
    }

    private function step2(array $data): array
    {
        return $data + ['currentStep' => 2, 'logement' => 'locataire', 'heardAboutUs' => 'passage'];
    }

    private function step3(array $situations, array $data = []): array
    {
        return $data + [
            'currentStep' => 3, 'ageMinimum' => 20, 'ageMaximum' => 35,
            'situationMatrimonialeRecherche' => json_encode($situations), 'paysRecherche' => json_encode(['Maroc']),
        ];
    }

    public function test_a_married_man_gives_his_children_without_a_guardian(): void
    {
        foreach ($this->saveStep('male', $this->step2(['etatMatrimonial' => 'marie', 'hasChildren' => '1', 'childrenCount' => 2, 'childrenGuardian' => 'mother'])) as [$response, $profile]) {
            $response->assertSessionHasNoErrors();
            $this->assertTrue($profile->has_children);
            $this->assertSame(2, (int) $profile->children_count);
            $this->assertNull($profile->children_guardian);
        }
    }

    public function test_a_married_man_with_children_must_say_how_many(): void
    {
        foreach ($this->saveStep('male', $this->step2(['etatMatrimonial' => 'marie', 'hasChildren' => '1'])) as [$response, $profile]) {
            $response->assertSessionHasErrors('childrenCount');
            $this->assertNull($profile->etat_matrimonial);
        }
    }

    public function test_divorced_and_widowed_still_need_the_guardian(): void
    {
        foreach (['divorce', 'veuf'] as $status) {
            foreach ($this->saveStep('male', $this->step2(['etatMatrimonial' => $status, 'hasChildren' => '1', 'childrenCount' => 1])) as [$response]) {
                $response->assertSessionHasErrors('childrenGuardian');
            }
        }
    }

    public function test_a_woman_still_cannot_be_married(): void
    {
        foreach ($this->saveStep('female', $this->step2(['etatMatrimonial' => 'marie'])) as [$response]) {
            $response->assertSessionHasErrors('etatMatrimonial');
        }
    }

    public function test_a_man_never_looks_for_a_married_woman(): void
    {
        foreach ($this->saveStep('male', $this->step3(['celibataire', 'marie'])) as [$response, $profile]) {
            $response->assertSessionHasNoErrors();
            $this->assertSame(['celibataire'], $profile->situation_matrimoniale_recherche);
        }
        foreach ($this->saveStep('male', $this->step3(['marie'])) as [$response, $profile]) {
            $response->assertSessionHasErrors('situationMatrimonialeRecherche');
            $this->assertNull($profile->situation_matrimoniale_recherche);
        }
    }

    public function test_a_woman_may_still_look_for_a_married_man(): void
    {
        foreach ($this->saveStep('female', $this->step3(['marie', 'divorce'], ['rechercheEnfants' => 'with'])) as [$response, $profile]) {
            $response->assertSessionHasNoErrors();
            $this->assertSame(['marie', 'divorce'], $profile->situation_matrimoniale_recherche);
            $this->assertSame('with', $profile->recherche_enfants);
        }
    }
}
