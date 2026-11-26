<?php

namespace App\Models;

use App\Policies\UserProfileActionPolicy;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Crypt;

class Profile extends Model
{
    protected $fillable = [
        'user_id',
        'current_step',
        'heard_about_us',
        'heard_about_reference',
        'cin',
        'cin_hash',
        'document_type',
        'identity_card_front_path',
        'identity_card_front_hash',
        'profile_picture_path',
        'banner_image_path',
        'notes',
        'recommendations',
        'service_id',
        'matrimonial_pack_id',
        'pack_price',
        'pack_advantages',
        'payment_mode',
        // Step1 extensions
        'origine',
        'pays_residence',
        'ville_residence',
        'pays_origine',
        'ville_origine',
        'apropos_description',
        // Step2 extensions
        'has_children',
        'children_count',
        'children_guardian',
        'hijab_choice',
        'veil',
        'specific_veil_wish',
        'niqab_acceptance',
        'polygamy',
        'foreign_marriage',
        'work_after_marriage',
        'situation_sante',
        // Step3 extensions
        'recherche_enfants',
        'profil_recherche_description',
        // Account status
        'account_status',
        'activation_reason',
        'deactivation_reason',
    ];

    /** Identity document: never serialized unless revealed with revealIdentityDocumentTo(). */
    protected $hidden = [
        'cin',
        'cin_hash',
        'identity_card_front_path',
        'identity_card_front_hash',
    ];

    protected $casts = [
        'pack_advantages' => 'array',
        'villes_recherche' => 'array',
        'situation_matrimoniale_recherche' => 'array', // Changed to array to support multiple selections
        'pays_recherche' => 'array', // Changed to array to support multiple selections
        'situation_sante' => 'array', // Changed to array to support multiple selections
        'is_completed' => 'boolean',
        'has_children' => 'boolean',
        'current_step' => 'integer',
        'age_minimum' => 'integer',
    ];

    /**
     * Marital statuses a profile may look for. A man looks for a woman, and a woman's profile is never
     * "married" (see the step 2 rule), so that choice is dropped for him.
     *
     * @param  mixed  $situations  array, JSON string or single value, as the form sends it
     * @return array<int, string>
     */
    public static function soughtSituations(mixed $situations, ?string $ownerGender): array
    {
        if (is_string($situations)) {
            $decoded = json_decode($situations, true);
            $situations = is_array($decoded) ? $decoded : [$situations];
        }
        $situations = is_array($situations) ? array_values(array_filter($situations)) : [];

        return $ownerGender === 'male'
            ? array_values(array_diff($situations, ['marie']))
            : $situations;
    }

    /** Staff notes kept on the profile: only serialized for approved staff, on any page. */
    private const STAFF_ONLY_FIELDS = ['notes', 'recommendations'];

    public function getHidden()
    {
        return UserProfileActionPolicy::isApprovedStaff(auth()->user())
            ? parent::getHidden()
            : array_merge(parent::getHidden(), self::STAFF_ONLY_FIELDS);
    }

    /**
     * Add the identity document (number in clear as cin_decrypted, card picture) to what is sent to this viewer,
     * only when they may see it (UserProfileActionPolicy::viewIdentityDocument).
     */
    public function revealIdentityDocumentTo(?User $viewer, User $owner): void
    {
        if (! $viewer || ! app(UserProfileActionPolicy::class)->viewIdentityDocument($viewer, $owner)->allowed()) {
            return;
        }

        $this->makeVisible(['cin', 'identity_card_front_path']);

        if ($this->cin) {
            try {
                $this->cin_decrypted = Crypt::decryptString($this->cin);
            } catch (\Exception $e) {
                // Stored under a previous key: shown as not readable, never as plain text.
                $this->cin_decrypted = null;
            }
        }
    }

    public function matrimonialPack()
    {
        return $this->belongsTo(MatrimonialPack::class);
    }

    public function bills()
    {
        return $this->hasMany(Bill::class);
    }
}
