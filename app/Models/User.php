<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Spatie\Permission\Traits\HasRoles;

class User extends Authenticatable
{
    /** @use HasFactory<\Database\Factories\UserFactory> */
    use HasFactory, HasRoles , Notifiable;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'username',
        'email',
        'password',
        'phone',
        'facebook_url',
        'instagram_url',
        'linkedin_url',
        'youtube_url',
        'matchmaker_bio',
        'gender',
        'country',
        'city',
        'condition',
        'status',
        'approval_status',
        'agency',
        'agency_id',
        'profile_picture',
        'banner_image_path',
        'identity_card_front_hash',
        'identity_card_back_hash',
        'cin_hash',
        'assigned_matchmaker_id',
        'matchmaker_assignment_history',
        'approved_at',
        'approved_by',
        'validated_by_manager_id',
        'rejection_reason',
        'rejected_by',
        'rejected_at',
        'to_rappeler',
        'is_traite',
        'acceptance_reason',
        'accepted_by',
        'accepted_at',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'password_reveal',
        'remember_token',
        'cin_hash',
        'identity_card_front_hash',
        'identity_card_back_hash',
        'identity_card_front_path',
        'identity_card_back_path',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'condition' => 'boolean',
            'matchmaker_assignment_history' => 'array',
            'is_traite' => 'boolean',
        ];
    }

    /** Two profiles that can never be paired: same known gender (an unknown gender is not checked). */
    public static function areSameGender(int $firstId, int $secondId): bool
    {
        $genders = static::query()->whereKey([$firstId, $secondId])->pluck('gender')->filter();

        return $genders->count() === 2 && $genders->unique()->count() === 1 && in_array($genders->first(), ['male', 'female'], true);
    }

    public function profile()
    {
        return $this->hasOne(Profile::class)->withDefault([
            'current_step' => 1,
            'is_completed' => false,
        ]);
    }

    public function assignedMatchmaker()
    {
        return $this->belongsTo(User::class, 'assigned_matchmaker_id');
    }

    public function assignedUsers()
    {
        return $this->hasMany(User::class, 'assigned_matchmaker_id');
    }

    public function approvedBy()
    {
        return $this->belongsTo(User::class, 'approved_by');
    }

    public function approvedUsers()
    {
        return $this->hasMany(User::class, 'approved_by');
    }

    public function validatedByManager()
    {
        return $this->belongsTo(User::class, 'validated_by_manager_id');
    }

    public function validatedUsers()
    {
        return $this->hasMany(User::class, 'validated_by_manager_id');
    }

    public function agency()
    {
        return $this->belongsTo(Agency::class);
    }

    public function bills()
    {
        return $this->hasMany(Bill::class);
    }

    public function latestBill()
    {
        return $this->hasOne(Bill::class)->ofMany([
            'created_at' => 'max',
            'id' => 'max',
        ]);
    }

    public function createdBills()
    {
        return $this->hasMany(Bill::class, 'matchmaker_id');
    }

    public function posts()
    {
        return $this->hasMany(Post::class);
    }

    public function photos()
    {
        return $this->hasMany(UserPhoto::class);
    }

    public function receivedPropositions()
    {
        return $this->hasMany(Proposition::class, 'recipient_user_id');
    }

    public function sentPropositions()
    {
        return $this->hasMany(Proposition::class, 'matchmaker_id');
    }

    public function sentPropositionRequests()
    {
        return $this->hasMany(PropositionRequest::class, 'from_matchmaker_id');
    }

    public function receivedPropositionRequests()
    {
        return $this->hasMany(PropositionRequest::class, 'to_matchmaker_id');
    }

    public function subscriptions()
    {
        return $this->hasMany(UserSubscription::class);
    }

    public function activeSubscription()
    {
        return $this->hasOne(UserSubscription::class)->where('status', 'active')
            ->where('subscription_start', '<=', now())
            ->where('subscription_end', '>=', now());
    }

    // Helper methods for subscription status
    public function hasActiveSubscription()
    {
        return $this->activeSubscription()->exists();
    }

    public function getSubscriptionStatus()
    {
        $subscription = $this->activeSubscription;
        if (! $subscription) {
            return 'no_subscription';
        }

        if ($subscription->is_expired) {
            return 'expired';
        }

        return 'active';
    }

    public function userActivities()
    {
        return $this->hasMany(UserActivity::class, 'user_id');
    }

    public function performedUserActivities()
    {
        return $this->hasMany(UserActivity::class, 'performed_by');
    }

    public function userAssignments()
    {
        return $this->hasMany(UserAssignment::class, 'user_id');
    }

    public function currentAssignment()
    {
        return $this->hasOne(UserAssignment::class, 'user_id')->whereNull('unassigned_at');
    }

    /**
     * Mark as traité when staff adds a note (one-way, idempotent).
     */
    public function markAsTraiteFromNote(): void
    {
        if ($this->is_traite) {
            return;
        }

        $this->update(['is_traite' => true, 'to_rappeler' => false]);
    }
}
