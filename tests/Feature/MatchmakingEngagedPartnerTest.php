<?php

namespace Tests\Feature;

use App\Models\Agency;
use App\Models\Profile;
use App\Models\Proposition;
use App\Models\Rdv;
use App\Models\User;
use Carbon\Carbon;
use Spatie\Permission\Models\Role;
use Tests\Concerns\MigratesInMemoryDatabase;
use Tests\TestCase;

/**
 * A profile with an active proposition or an RDV in progress / successful: its results show that partner,
 * whatever the filters. Every card says which RDV its profile already has.
 */
class MatchmakingEngagedPartnerTest extends TestCase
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
        Carbon::setTestNow('2026-11-26 10:00:00');
        $agency = Agency::create(['name' => 'Agence Casa', 'country' => 'MA', 'city' => 'Casablanca', 'address' => '1 Rue']);
        $this->matchmaker = User::factory()->create(['approval_status' => 'approved', 'agency_id' => $agency->id]);
        $this->matchmaker->assignRole('matchmaker');
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function person(string $name, string $gender, int $age, array $profile = []): User
    {
        $person = User::factory()->create(['name' => $name, 'gender' => $gender, 'status' => 'member', 'assigned_matchmaker_id' => $this->matchmaker->id]);
        $person->assignRole('user');
        Profile::create(['user_id' => $person->id, 'account_status' => 'active'])->forceFill($profile + [
            'is_completed' => true, 'pays_residence' => 'Maroc', 'date_naissance' => Carbon::today()->subYears($age)->subMonths(2)->toDateString(),
        ])->save();

        return $person;
    }

    /** A woman who looks for a Moroccan man aged 25 to 30. */
    private function member(string $name): User
    {
        return $this->person($name, 'female', 28, ['age_minimum' => 25, 'age_maximum' => 30, 'pays_recherche' => ['Maroc']]);
    }

    private function rdv(User $a, User $b, string $status): void
    {
        Rdv::create(['matchmaker_id' => $this->matchmaker->id, 'reference_user_id' => $a->id, 'compatible_user_id' => $b->id, 'status' => $status, 'regle' => 'x', 'message' => 'x']);
    }

    private function names(array $rows): array
    {
        return collect($rows)->pluck('user.name')->sort()->values()->all();
    }

    public function test_the_partner_is_listed_on_every_screen_even_outside_the_filters(): void
    {
        $salma = $this->member('salma');
        $partner = $this->person('partner-36', 'male', 36);        // outside her 25-30
        $this->person('other-27', 'male', 27);
        $this->rdv($salma, $partner, Rdv::STATUS_REUSSI);
        $this->actingAs($this->matchmaker);

        $page = $this->get(route('staff.match.results', ['userAId' => $salma->id]))->assertOk()->viewData('page')['props'];
        $this->assertContains('partner-36', $this->names($page['matches']));
        $this->assertSame('reussi', $page['userA']['rdv']['status']);

        foreach ([['age_min' => '26', 'age_max' => '30'], ['ignore_preferences' => true], ['ignore_preferences' => true, 'age_min' => '40', 'age_max' => '50']] as $filters) {
            $rows = $this->postJson(route('staff.match.filters.update', ['userAId' => $salma->id]), $filters)->assertOk()->json('matches');
            $this->assertContains('partner-36', $this->names($rows), json_encode($filters));
        }

        $tab = $this->get(route('profile.show', ['username' => $salma->username]))->viewData('page')['props'];
        $this->assertContains('partner-36', $this->names($tab['matchmakingResults']));
        $this->assertSame('reussi', $tab['memberRdv']['status']);
    }

    public function test_a_proposition_partner_is_listed_too(): void
    {
        $salma = $this->member('salma');
        $partner = $this->person('partner-40', 'male', 40);
        Proposition::create(['matchmaker_id' => $this->matchmaker->id, 'reference_user_id' => $salma->id, 'compatible_user_id' => $partner->id, 'recipient_user_id' => $salma->id, 'message' => 'x', 'status' => 'pending']);

        $rows = $this->actingAs($this->matchmaker)->postJson(route('staff.match.filters.update', ['userAId' => $salma->id]), ['age_min' => '26', 'age_max' => '30'])->json('matches');
        $this->assertContains('partner-40', $this->names($rows));
    }

    public function test_a_changed_age_range_stays_strict_for_a_profile_without_engagement(): void
    {
        $salma = $this->member('salma');
        $nadia = $this->member('nadia');
        $partner = $this->person('partner-36', 'male', 36);
        $this->person('other-27', 'male', 27);
        $this->rdv($salma, $partner, Rdv::STATUS_EN_COURS);
        $this->actingAs($this->matchmaker);

        // Nadia has no RDV: once the matchmaker sets her age range, Salma's partner (36) stays out of it.
        $this->assertSame(['other-27'], $this->names($this->postJson(route('staff.match.filters.update', ['userAId' => $nadia->id]), ['age_min' => '26', 'age_max' => '30'])->json('matches')));
        $this->assertSame(['other-27'], $this->names($this->postJson(route('staff.match.filters.update', ['userAId' => $nadia->id]), ['ignore_preferences' => true, 'age_min' => '25', 'age_max' => '30'])->json('matches')));
    }

    public function test_every_card_says_which_rdv_its_profile_already_has(): void
    {
        $nadia = $this->member('nadia');
        $succeeded = $this->person('succeeded-27', 'male', 27);
        $ongoing = $this->person('ongoing-28', 'male', 28);
        $this->person('free-29', 'male', 29);
        $failed = $this->person('failed-29', 'male', 29);
        $this->rdv($succeeded, $this->person('w1', 'female', 27), Rdv::STATUS_REUSSI);
        $this->rdv($this->person('w2', 'female', 27), $ongoing, Rdv::STATUS_EN_COURS);
        $this->rdv($failed, $this->person('w3', 'female', 27), Rdv::STATUS_ECHEC);

        $rows = collect($this->actingAs($this->matchmaker)->get(route('staff.match.results', ['userAId' => $nadia->id]))->viewData('page')['props']['matches'])->keyBy('user.name');

        $this->assertSame('reussi', $rows['succeeded-27']['rdv_status']);
        $this->assertSame('en_cours', $rows['ongoing-28']['rdv_status']);
        $this->assertNull($rows['free-29']['rdv_status']);
        $this->assertNull($rows['failed-29']['rdv_status']);
        $this->assertFalse($rows['succeeded-27']['can_propose']);
        $this->assertTrue($rows['free-29']['can_propose']);
    }
}
