<?php

namespace Tests\Feature;

use App\Models\Agency;
use App\Models\Profile;
use App\Models\User;
use App\Services\MatchmakingService;
use Carbon\Carbon;
use Spatie\Permission\Models\Role;
use Tests\Concerns\MigratesInMemoryDatabase;
use Tests\TestCase;

/**
 * The age range of the matchmaking results: both ages included; the preferred range is one criterion among others
 * until the matchmaker types a different one, then strict; "Réinitialiser" clears every criterion.
 */
class MatchmakingAgeFilterTest extends TestCase
{
    use MigratesInMemoryDatabase;

    private User $matchmaker;

    private User $salma;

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

        // Looks for a man aged 25 to 30, in Morocco, pratiquant, bac+5, single.
        $this->salma = $this->person('salma', 'female', '1998-05-01', [
            'age_minimum' => 25, 'age_maximum' => 30, 'pays_recherche' => ['Maroc'], 'religion_recherche' => 'pratiquant',
            'niveau_etudes_recherche' => 'bac+5', 'situation_matrimoniale_recherche' => ['celibataire'],
        ], ['assigned_matchmaker_id' => $this->matchmaker->id]);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function person(string $name, string $gender, string $birth, array $profile = [], array $user = []): User
    {
        $person = User::factory()->create($user + ['name' => $name, 'gender' => $gender, 'status' => 'member']);
        $person->assignRole('user');
        Profile::create(['user_id' => $person->id, 'account_status' => 'active'])
            ->forceFill($profile + ['is_completed' => true, 'date_naissance' => $birth])->save();

        return $person;
    }

    /** A man of this age today, matching the given preferences of Salma (country by default). */
    private function man(string $name, string $birth, array $profile = ['pays_residence' => 'Maroc']): User
    {
        return $this->person($name, 'male', $birth, $profile);
    }

    private function names(array $matches): array
    {
        return collect($matches)->map(fn ($m) => is_array($m['user']) ? $m['user']['name'] : $m['user']->name)->sort()->values()->all();
    }

    private function filter(array $filters)
    {
        return $this->actingAs($this->matchmaker)->postJson(route('staff.match.filters.update', ['userAId' => $this->salma->id]), $filters)->assertOk();
    }

    public function test_both_ages_are_included_to_the_day(): void
    {
        $this->man('24-turns-25-tomorrow', '2001-11-27');
        $this->man('25-today', '2001-11-26');
        $this->man('27', '1999-06-10');
        $this->man('30-turns-31-tomorrow', '1995-11-27');
        $this->man('31-today', '1995-11-26');

        // Typed after a reset, so strict.
        $result = (new MatchmakingService)->findMatches($this->salma->id, ['age_min' => 25, 'age_max' => 30], false, false);
        $this->assertSame(['25-today', '27', '30-turns-31-tomorrow'], $this->names($result['matches']));

        $this->assertSame(['27'], $this->names($this->filter(['age_min' => '26', 'age_max' => '29'])->json('matches')));
    }

    public function test_leap_day_birthdays_and_today(): void
    {
        Carbon::setTestNow('2028-02-29 10:00:00');
        $this->man('born-28-feb', '2003-02-28');  // 25 today
        $this->man('born-1-mar', '2003-03-01');   // 24 until tomorrow

        $result = (new MatchmakingService)->findMatches($this->salma->id, ['age_min' => 25, 'age_max' => 30], false, false);
        $this->assertSame(['born-28-feb'], $this->names($result['matches']));
    }

    public function test_the_age_range_is_strict_only_once_the_matchmaker_changes_it(): void
    {
        $this->man('27-moroccan', '1999-06-10');
        $this->man('40-moroccan', '1986-01-01');  // matches the country, not the age
        $this->man('22-moroccan', '2004-01-01');
        $this->man('40-french', '1986-01-01', ['pays_residence' => 'France']);  // matches no preference at all

        $service = new MatchmakingService;
        $all = ['22-moroccan', '27-moroccan', '40-moroccan'];
        // Page load: her preferred range 25-30 is one criterion among the others.
        $this->assertSame($all, $this->names($service->findMatches($this->salma->id)['matches']));
        // The same range as her preference is not a change.
        $this->assertSame($all, $this->names($service->findMatches($this->salma->id, ['age_min' => 25, 'age_max' => 30, 'pays_recherche' => ['Maroc']])['matches']));
        $this->assertSame($all, $this->names($this->filter(['age_min' => '25', 'age_max' => '30'])->json('matches')));
        // One bound changed: the whole range shown is strict.
        $this->assertSame(['27-moroccan'], $this->names($service->findMatches($this->salma->id, ['age_min' => 26, 'age_max' => 30])['matches']));
        $this->assertSame(['22-moroccan', '27-moroccan'], $this->names($this->filter(['age_min' => '20', 'age_max' => '30'])->json('matches')));
    }

    public function test_a_preferred_range_nobody_is_in_does_not_empty_the_page(): void
    {
        // Wants a man aged 43 to 50; none of the men is that age, but they match her country.
        $this->salma->profile->forceFill(['age_minimum' => 43, 'age_maximum' => 50])->save();
        $this->man('25', '2001-06-01');
        $this->man('31', '1995-06-01');

        $page = $this->actingAs($this->matchmaker)->get(route('staff.match.results', ['userAId' => $this->salma->id]))->assertOk()->viewData('page')['props'];
        $this->assertSame(['25', '31'], $this->names($page['matches']));
        // Once the matchmaker sets another range, it is strict.
        $this->assertSame(['31'], $this->names($this->filter(['age_min' => '30', 'age_max' => '50'])->json('matches')));
    }

    public function test_the_age_score_uses_her_preferred_range(): void
    {
        $this->man('27', '1999-06-10');   // in 25-30
        $this->man('33', '1993-06-10');   // 3 years above
        $this->man('40', '1986-01-01');   // far above
        $this->man('19', '2007-01-01');   // far below

        $points = collect((new MatchmakingService)->findMatches($this->salma->id)['matches'])
            ->mapWithKeys(fn ($m) => [$m['user']->name => $m['scoreDetails']['age'] ?? 0])->sortKeys()->all();
        $this->assertSame(['19' => 0, '27' => 20, '33' => 10, '40' => 0], $points);
    }

    public function test_after_reset_only_what_the_matchmaker_sets_counts(): void
    {
        $this->man('27-matches-country', '1999-06-10');
        $this->man('27-matches-nothing', '1999-06-10', ['pays_residence' => 'France', 'religion' => 'autre', 'etat_matrimonial' => 'divorce']);
        $this->man('29-matches-nothing', '1997-03-03', ['pays_residence' => 'Canada', 'religion' => 'autre', 'etat_matrimonial' => 'veuf']);
        $this->man('40-matches-country', '1986-01-01');
        $this->person('35-woman', 'female', '1991-01-01');                              // same gender: never
        $this->man('28-prospect', '1998-01-01')->update(['status' => 'prospect']);      // not validated: never

        // "Réinitialiser": no criterion at all, every eligible man.
        $reset = $this->filter(['ignore_preferences' => true]);
        $this->assertSame(['27-matches-country', '27-matches-nothing', '29-matches-nothing', '40-matches-country'], $this->names($reset->json('matches')));
        $this->assertSame([], $reset->json('appliedFilters'));

        // Then age only: everyone in the range, whatever Salma's other preferences.
        $this->assertSame(
            ['27-matches-country', '27-matches-nothing', '29-matches-nothing'],
            $this->names($this->filter(['ignore_preferences' => true, 'age_min' => '25', 'age_max' => '30', 'religion' => '', 'pays_recherche' => []])->json('matches'))
        );
        // One bound only: open on the other side.
        $this->assertSame(['29-matches-nothing', '40-matches-country'], $this->names($this->filter(['ignore_preferences' => true, 'age_min' => '28'])->json('matches')));

        // Without a reset, her preferences still apply behind the drawer (in range and matching at least one).
        $this->assertSame(['27-matches-country'], $this->names($this->filter(['age_min' => '26', 'age_max' => '31'])->json('matches')));
    }
}
