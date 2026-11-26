<?php

namespace App\Models\Concerns;

use Illuminate\Support\Arr;

/**
 * Posts, comments and likes are read by every member: their `user` is serialized with what the feed shows,
 * never with contact details, identity data or the rest of the profile. PHP code still gets the full model.
 */
trait SerializesPublicUser
{
    /** @return array<int, string> Extra user fields this model may send. */
    protected function publicUserExtraFields(): array
    {
        return [];
    }

    public function relationsToArray()
    {
        $relations = parent::relationsToArray();

        if (is_array($relations['user'] ?? null)) {
            $user = Arr::only($relations['user'], [
                'id', 'name', 'username', 'profile_picture', 'status', 'agency_id', 'assigned_matchmaker_id',
                'roles', 'assigned_matchmaker', 'profile', ...$this->publicUserExtraFields(),
            ]);
            if (is_array($user['profile'] ?? null)) {
                $user['profile'] = Arr::only($user['profile'], ['id', 'user_id', 'profile_picture_path']);
            }
            $relations['user'] = $user;
        }

        return $relations;
    }
}
