<?php

namespace Tests\Feature;

use App\Models\Agency;
use App\Models\Post;
use App\Models\User;
use Spatie\Permission\Models\Role;
use Tests\Concerns\MigratesInMemoryDatabase;
use Tests\TestCase;

/** YouTube posts: every usual link format is recognised (Shorts included), any other link is refused with an error. */
class YouTubePostTest extends TestCase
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
        $agency = Agency::create(['name' => 'Agence Casa', 'country' => 'MA', 'city' => 'Casablanca', 'address' => '1 Rue']);
        $this->matchmaker = User::factory()->create(['approval_status' => 'approved', 'agency_id' => $agency->id]);
        $this->matchmaker->assignRole('matchmaker');
    }

    private function publish(string $url)
    {
        return $this->actingAs($this->matchmaker)->post(route('posts.store'), ['type' => 'youtube', 'content' => 'test', 'media_url' => $url]);
    }

    public function test_every_youtube_link_format_is_recognised(): void
    {
        foreach ([
            'https://www.youtube.com/watch?v=D9RfX2hhhDU',
            'https://www.youtube.com/watch?v=D9RfX2hhhDU&list=RDD9RfX2hhhDU&t=1801s',
            'https://www.youtube.com/watch?app=desktop&v=D9RfX2hhhDU',
            'https://m.youtube.com/watch?v=D9RfX2hhhDU',
            'https://youtu.be/D9RfX2hhhDU?si=abc',
            'https://www.youtube.com/embed/D9RfX2hhhDU',
            'https://www.youtube.com/shorts/D9RfX2hhhDU',
            'https://youtube.com/shorts/D9RfX2hhhDU?si=kGvzJij5rS1w2rnR',
            'https://www.youtube.com/live/D9RfX2hhhDU',
        ] as $url) {
            $this->publish($url)->assertSessionHasNoErrors();
            $post = Post::latest('id')->first();
            $this->assertSame($url, $post->media_url);
            $this->assertSame('https://img.youtube.com/vi/D9RfX2hhhDU/maxresdefault.jpg', $post->media_thumbnail, $url);
        }
    }

    public function test_a_link_without_a_video_is_refused(): void
    {
        foreach (['https://www.youtube.com/@centrezawaj', 'https://www.youtube.com/shorts/', 'https://vimeo.com/123456', 'bonjour'] as $url) {
            $this->publish($url)->assertSessionHasErrors('media_url');
        }
        $this->assertSame(0, Post::count());
    }
}
