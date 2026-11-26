<?php

namespace Tests\Feature;

use App\Models\Agency;
use App\Models\Post;
use App\Models\PostComment;
use App\Models\PostLike;
use App\Models\Profile;
use App\Models\User;
use Illuminate\Support\Facades\Crypt;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\Models\Role;
use Tests\Concerns\MigratesInMemoryDatabase;
use Tests\TestCase;

/** Identity documents and contact details never reach members or staff who are not allowed to see them. */
class IdentityDataPrivacyTest extends TestCase
{
    use MigratesInMemoryDatabase;

    private const CARD = 'identity-cards/secret-front.jpg';

    private const PHONE = '0699887766';

    private Agency $casa;

    private Agency $rabat;

    private User $matchmaker;

    private User $person;

    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateInMemoryDatabase();
        foreach (['admin', 'manager', 'matchmaker', 'user'] as $role) {
            Role::findOrCreate($role, 'web');
        }
        $this->casa = Agency::create(['name' => 'Agence Casa', 'country' => 'MA', 'city' => 'Casablanca', 'address' => '1 Rue']);
        $this->rabat = Agency::create(['name' => 'Agence Rabat', 'country' => 'MA', 'city' => 'Rabat', 'address' => '2 Rue']);
        $this->matchmaker = $this->staff('matchmaker', $this->casa);
        $this->person = $this->member(['assigned_matchmaker_id' => $this->matchmaker->id, 'agency_id' => $this->casa->id, 'phone' => self::PHONE]);
        $this->person->profile->forceFill([
            'cin' => Crypt::encryptString('AB123456'), 'cin_hash' => 'secret-cin-hash',
            'identity_card_front_path' => self::CARD, 'identity_card_front_hash' => 'secret-card-hash',
        ])->save();
    }

    private function staff(string $role, ?Agency $agency, string $approval = 'approved'): User
    {
        $user = User::factory()->create(['approval_status' => $approval, 'agency_id' => $agency?->id]);
        $user->assignRole($role);

        return $user;
    }

    private function member(array $attributes = []): User
    {
        $user = User::factory()->create($attributes + ['status' => 'member', 'gender' => 'female']);
        $user->assignRole('user');
        Profile::create(['user_id' => $user->id, 'account_status' => 'active'])->forceFill(['is_completed' => true, 'profile_picture_path' => 'profile-pictures/'.$user->id.'.jpg'])->save();

        return $user->refresh();
    }

    /** The person comments, replies and likes: the feed carries them to everyone. */
    private function activityOnThePost(): Post
    {
        $post = Post::create(['user_id' => $this->matchmaker->id, 'content' => 'Bonjour', 'type' => 'text', 'agency_id' => $this->casa->id]);
        $comment = PostComment::create(['post_id' => $post->id, 'user_id' => $this->person->id, 'content' => 'Bravo']);
        PostComment::create(['post_id' => $post->id, 'user_id' => $this->person->id, 'content' => 'Encore', 'parent_id' => $comment->id]);
        PostLike::create(['post_id' => $post->id, 'user_id' => $this->person->id]);

        return $post;
    }

    private function assertNothingLeaks(string $content, string $where, bool $contactToo = true): void
    {
        $content = str_replace('\\/', '/', html_entity_decode($content));
        $secrets = [self::CARD, 'secret-cin-hash', 'secret-card-hash', 'AB123456', '"cin":', 'identity_card_front_path'];
        foreach ($contactToo ? [...$secrets, self::PHONE, $this->person->email] : $secrets as $secret) {
            $this->assertStringNotContainsString($secret, $content, "{$where} sends {$secret}");
        }
    }

    public function test_no_page_sends_identity_or_contact_data_to_another_member(): void
    {
        $this->activityOnThePost();
        $viewer = $this->member();

        $pages = [
            route('profile.show', ['username' => $this->person->username]),
            route('profile.show', ['username' => $this->matchmaker->username]),
            route('staff.news-feed'), route('dashboard'), route('posts.index'), route('user.matchmakers'),
            route('agencies.show', ['id' => $this->casa->id]),
        ];
        foreach ($pages as $page) {
            $this->assertNothingLeaks($this->actingAs($viewer)->get($page)->assertOk()->getContent(), $page);
        }
    }

    public function test_unapproved_staff_get_neither_identity_nor_contact_data(): void
    {
        $this->activityOnThePost();

        foreach (['matchmaker', 'manager'] as $role) {
            $pending = $this->staff($role, null, 'pending');
            foreach ([route('profile.show', ['username' => $this->person->username]), route('staff.news-feed'), route('posts.index')] as $page) {
                $this->assertNothingLeaks($this->actingAs($pending)->get($page)->assertRedirect(route('dashboard'))->getContent(), "{$role} {$page}");
            }
        }
    }

    public function test_the_feed_keeps_what_it_shows(): void
    {
        $post = $this->activityOnThePost()->load(['user.roles', 'user.profile', 'comments.user.roles', 'comments.user.profile', 'comments.user.assignedMatchmaker:id,name,agency_id', 'likes.user.profile']);
        $data = $post->toArray();

        $commenter = $data['comments'][0]['user'];
        $this->assertSame([$this->person->id, $this->person->name, $this->person->username, 'member'], [$commenter['id'], $commenter['name'], $commenter['username'], $commenter['status']]);
        $this->assertSame('user', $commenter['roles'][0]['name']);
        $this->assertSame($this->matchmaker->id, $commenter['assigned_matchmaker']['id']);
        $this->assertSame('profile-pictures/'.$this->person->id.'.jpg', $commenter['profile']['profile_picture_path']);
        $this->assertSame(['id', 'user_id', 'profile_picture_path'], array_keys($commenter['profile']));
        $this->assertSame($this->person->username, $data['likes'][0]['user']['username']);
        // Authors are staff: "choose a matchmaker" shows their email.
        $this->assertSame($this->matchmaker->email, $data['user']['email']);
        $this->assertArrayNotHasKey('phone', $data['user']);
        // Staff ID cards (created by an admin) are stored on users: never sent either.
        $this->matchmaker->forceFill(['identity_card_front_path' => 'identity-cards/staff-front.jpg', 'identity_card_back_path' => 'identity-cards/staff-back.jpg', 'cin_hash' => 'staff-cin-hash'])->save();
        $this->assertNothingLeaks(json_encode($this->matchmaker->fresh()->toArray()), 'staff account', false);
        foreach (['identity-cards/staff-front.jpg', 'identity-cards/staff-back.jpg', 'staff-cin-hash'] as $secret) {
            $this->assertStringNotContainsString($secret, $this->actingAs($this->member())->get(route('profile.show', ['username' => $this->matchmaker->username]))->getContent());
        }
        // PHP code still works with the full model.
        $this->assertSame(self::PHONE, $post->comments[0]->user->phone);
    }

    public function test_a_member_still_sees_their_own_email_and_phone(): void
    {
        $this->actingAs($this->person)->get(route('profile.show', ['username' => $this->person->username]))
            ->assertInertia(fn (Assert $page) => $page->where('user.email', $this->person->email)->where('user.phone', self::PHONE));
    }

    public function test_who_may_see_an_identity_document(): void
    {
        $policy = app(\App\Policies\UserProfileActionPolicy::class);
        $allowed = [$this->staff('admin', null), $this->matchmaker, $this->staff('manager', $this->casa)];
        $denied = [
            $this->staff('matchmaker', $this->casa), $this->staff('manager', $this->rabat), $this->staff('manager', null),
            $this->staff('manager', $this->casa, 'pending'), $this->member(),
        ];

        foreach ($allowed as $viewer) {
            $this->assertTrue($policy->viewIdentityDocument($viewer, $this->person)->allowed());
        }
        foreach ($denied as $viewer) {
            $this->assertFalse($policy->viewIdentityDocument($viewer, $this->person)->allowed());
        }

        // Two accounts without an agency are not "the same agency".
        $noAgency = $this->member(['agency_id' => null, 'assigned_matchmaker_id' => null]);
        $this->assertFalse($policy->viewIdentityDocument($this->staff('manager', null), $noAgency)->allowed());
    }

    public function test_the_lists_give_the_document_only_to_viewers_allowed_to_see_it(): void
    {
        $this->actingAs($this->matchmaker)->get(route('staff.prospects.validated'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('prospects.data.0.profile.cin_decrypted', 'AB123456')
                ->where('prospects.data.0.profile.identity_card_front_path', self::CARD)
                ->missing('prospects.data.0.profile.cin_hash')
                ->missing('prospects.data.0.profile.identity_card_front_hash'));

        // A manager of another agency who validated the member still lists it, without the document.
        $validator = $this->staff('manager', $this->rabat);
        $this->person->update(['validated_by_manager_id' => $validator->id]);
        $this->assertNothingLeaks($this->actingAs($validator)->get(route('staff.prospects.validated'))->assertOk()->getContent(), 'validated list', false);
    }

    public function test_the_validation_form_still_gets_the_document(): void
    {
        $this->person->update(['status' => 'prospect']);

        $this->actingAs($this->matchmaker)->get(route('profile.show', ['username' => $this->person->username]))
            ->assertInertia(fn (Assert $page) => $page->where('profile.cin_decrypted', 'AB123456')->where('profile.identity_card_front_path', self::CARD));
        $this->actingAs($this->matchmaker)->get(route('staff.agency-prospects'))
            ->assertInertia(fn (Assert $page) => $page->where('prospects.data.0.profile.cin_decrypted', 'AB123456'));
        $this->actingAs($this->matchmaker)->get(route('staff.prospects.profile.edit', ['user' => $this->person->id]))
            ->assertInertia(fn (Assert $page) => $page->where('profile.identityCardFrontPath', self::CARD));
        $this->actingAs($this->staff('admin', null))->get(route('admin.prospects', ['dispatch' => 'all']))
            ->assertInertia(fn (Assert $page) => $page->where('prospects.data.0.profile.identity_card_front_path', self::CARD));

        $other = $this->staff('matchmaker', $this->rabat);
        $this->assertNothingLeaks($this->actingAs($other)->get(route('profile.show', ['username' => $this->person->username]))->getContent(), 'other matchmaker', false);
    }
}
