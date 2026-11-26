<?php

namespace Tests\Feature;

use App\Models\Agency;
use App\Models\AppointmentRequest;
use App\Models\User;
use Spatie\Permission\Models\Role;
use Tests\Concerns\MigratesInMemoryDatabase;
use Tests\TestCase;

/** users.name is unique in the database: an existing name gives a form error, never a server error. */
class DuplicateNameTest extends TestCase
{
    use MigratesInMemoryDatabase;

    private Agency $agency;

    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateInMemoryDatabase();
        foreach (['admin', 'manager', 'matchmaker', 'user'] as $role) {
            Role::findOrCreate($role, 'web');
        }
        $this->agency = Agency::create(['name' => 'Agence Casa', 'country' => 'MA', 'city' => 'Casablanca', 'address' => '1 Rue']);
        User::factory()->create(['name' => 'hajar05']);
    }

    private function staff(string $role): User
    {
        $user = User::factory()->create(['approval_status' => 'approved', 'agency_id' => $this->agency->id]);
        $user->assignRole($role);

        return $user;
    }

    private function account(array $data = []): array
    {
        return $data + [
            'name' => 'hajar05', 'email' => fake()->unique()->safeEmail(), 'phone' => '0600000000', 'gender' => 'female', 'country' => 'Maroc', 'city' => 'Rabat',
            'condition' => true, 'role' => 'matchmaker', 'agency' => 'X', 'password' => 'Password123!', 'password_confirmation' => 'Password123!',
        ];
    }

    public function test_every_account_form_refuses_a_name_already_taken(): void
    {
        $this->post('/register', $this->account())->assertSessionHasErrors('name');
        $this->post('/staff/register', $this->account())->assertSessionHasErrors('name');
        $this->actingAs($this->staff('matchmaker'))->post(route('staff.prospects.store'), $this->account())->assertSessionHasErrors('name');
        $this->actingAs($this->staff('admin'))->post('/admin/create-staff', $this->account(['agency_id' => $this->agency->id, 'cin' => 'AB123456']))->assertSessionHasErrors('name');
        $this->actingAs(User::factory()->create(['name' => 'autre']))->patch(route('profile.update'), ['name' => 'hajar05'])->assertSessionHasErrors('name');

        $this->assertSame(1, User::where('name', 'hajar05')->count());
    }

    public function test_a_free_name_and_keeping_ones_own_name_still_work(): void
    {
        $me = User::where('name', 'hajar05')->first();
        $me->assignRole('user');
        $this->actingAs($me)->patch(route('profile.update'), ['name' => 'hajar05', 'phone' => '0611111111'])->assertSessionHasNoErrors();
        auth()->logout();

        $this->post('/register', $this->account(['name' => 'salma99']))->assertSessionHasNoErrors();
        $this->assertDatabaseHas('users', ['name' => 'salma99']);
    }

    public function test_converting_an_appointment_with_a_name_already_taken_explains_why(): void
    {
        $request = AppointmentRequest::unguarded(fn () => AppointmentRequest::create([
            'name' => 'hajar05', 'email' => 'nouvelle@example.com', 'phone' => '0600000000', 'city' => 'Rabat', 'country' => 'Maroc', 'reason' => 'x', 'status' => 'pending',
        ]));

        $this->actingAs($this->staff('admin'))->post(route('admin.appointment-requests.convert', ['appointmentRequest' => $request->id]))
            ->assertRedirect()->assertSessionHas('error');
        $this->assertDatabaseMissing('users', ['email' => 'nouvelle@example.com']);
    }
}
