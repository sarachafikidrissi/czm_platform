<?php

namespace App\Http\Controllers;

use App\Models\Post;
use App\Models\Proposition;
use App\Models\PropositionRequest;
use App\Models\Rdv;
use App\Models\User;
use App\Models\UserActivity;
use App\Models\UserAssignment;
use App\Policies\UserProfileActionPolicy;
use App\Services\BillSubscriptionLinkService;
use App\Services\MatchmakingResultsPayloadService;
use App\Services\MatchmakingService;
use App\Services\ObjectiveCommissionCalculator;
use App\Services\ObjectiveMetricsService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;

class UserController extends Controller
{
    private function evaluationAccessLevel(?User $viewer, User $target): string
    {
        if (! $viewer) {
            return 'none';
        }

        $canWrite = $viewer->hasRole('admin')
            || ($viewer->hasRole('matchmaker') && $target->assigned_matchmaker_id === $viewer->id)
            || ($viewer->hasRole('manager') && (
                $target->validated_by_manager_id === $viewer->id
                || $target->assigned_matchmaker_id === $viewer->id
            ));

        if ($canWrite) {
            return 'write';
        }

        if ($viewer->hasRole('manager')) {
            if ($target->validated_by_manager_id === $viewer->id) {
                return 'read';
            }

            if ($target->assigned_matchmaker_id) {
                $assignedMatchmakerAgencyId = $target->assignedMatchmaker?->agency_id
                    ?? User::where('id', $target->assigned_matchmaker_id)->value('agency_id');
                if ($assignedMatchmakerAgencyId && $assignedMatchmakerAgencyId === $viewer->agency_id) {
                    return 'read';
                }
            }
        }

        if ($viewer->hasRole('matchmaker')) {
            $hasAcceptedRequest = PropositionRequest::query()
                ->where('from_matchmaker_id', $viewer->id)
                ->where('compatible_user_id', $target->id)
                ->where('status', 'accepted')
                ->exists();

            if ($hasAcceptedRequest) {
                return 'read';
            }
        }

        return 'none';
    }

    public function matchmakers()
    {
        /** @var User $user */
        $user = Auth::user();

        // Check account status
        $profile = $user->profile;
        if ($profile && $profile->account_status === 'desactivated') {
            return redirect()->route('dashboard');
        }

        // Get the latest post per matchmaker
        $latestPosts = Post::select('posts.*')
            ->join(DB::raw('(
                SELECT user_id, MAX(created_at) as latest_created_at
                FROM posts
                WHERE user_id IN (
                    SELECT u.id 
                    FROM users u
                    JOIN model_has_roles mhr ON u.id = mhr.model_id
                    JOIN roles r ON mhr.role_id = r.id
                    WHERE r.name = "matchmaker" AND u.approval_status = "approved"
                )
                GROUP BY user_id
            ) as latest_posts'), function ($join) {
                $join->on('posts.user_id', '=', 'latest_posts.user_id')
                    ->on('posts.created_at', '=', 'latest_posts.latest_created_at');
            })
            ->with(['user.profile', 'user.agency', 'likes.user.profile', 'comments.user.roles', 'comments.user.profile', 'comments.user.assignedMatchmaker:id,name,agency_id'])
            ->orderBy('posts.created_at', 'desc')
            ->paginate(10);

        // Add like status for current user and append accessor attributes
        if (Auth::check()) {
            $latestPosts->getCollection()->each(function ($post) {
                $post->is_liked = $post->isLikedBy(Auth::id());
                $post->likes_count = $post->likes_count;
                $post->comments_count = $post->comments_count;

                // Parse media_url if it's JSON (multiple images)
                if ($post->type === 'image' && $post->media_url) {
                    $decoded = json_decode($post->media_url, true);
                    if (json_last_error() === JSON_ERROR_NONE && is_array($decoded)) {
                        $post->media_urls = $decoded;
                    } else {
                        $post->media_urls = [$post->media_url];
                    }
                }
            });
        }

        return Inertia::render('user/matchmakers', [
            'posts' => $latestPosts,
            'assignedMatchmaker' => $user?->assignedMatchmaker,
        ]);
    }

    public function selectMatchmaker(Request $request, $id)
    {
        /** @var User $user */
        $user = Auth::user();

        if (! $user) {
            return redirect()->back()->with('error', 'User not authenticated.');
        }

        // Check if user already has a matchmaker
        if ($user->assigned_matchmaker_id) {
            return redirect()->back()->with('error', 'You already have an assigned matchmaker.');
        }

        $matchmaker = User::role('matchmaker')
            ->where('approval_status', 'approved')
            ->findOrFail($id);

        DB::transaction(function () use ($user, $matchmaker) {
            $user->update([
                'assigned_matchmaker_id' => $matchmaker->id,
            ]);

            UserAssignment::recordAssignment($user->id, $matchmaker->id, null, 'self_selected');
        });

        return redirect()->back()->with('success', 'Matchmaker selected successfully.');
    }

    public function profile($username)
    {
        $currentUser = Auth::user();

        // A regular member: has the "user" role and no staff role. Staff accounts also carry the "user"
        // role (given at registration), so hasRole('user') alone would treat them as members.
        $viewerIsMember = $currentUser
            && $currentUser->hasRole('user')
            && ! $currentUser->hasAnyRole(['admin', 'manager', 'matchmaker']);

        // If current user is a regular user (not admin/manager/matchmaker), check their account status
        if ($viewerIsMember) {
            $currentProfile = $currentUser->profile;
            if ($currentProfile && $currentProfile->account_status === 'desactivated') {
                return redirect()->route('dashboard');
            }
        }

        $profileRelations = [
            'profile.matrimonialPack',
            'agency',
            'roles',
            'assignedMatchmaker:id,agency_id,name,email',
            'assignedMatchmaker.agency:id,name',
            'posts' => function ($query) {
                $query->with(['user.profile', 'user', 'likes.user.profile', 'comments.user.roles', 'comments.user.profile', 'comments.user.assignedMatchmaker:id,name,agency_id'])
                    ->orderBy('created_at', 'desc');
            },
            'photos',
        ];

        $user = User::with($profileRelations)->where('username', $username)->first();
        if (! $user && ctype_digit((string) $username)) {
            $user = User::with($profileRelations)->find((int) $username);
        }

        if (! $user) {
            abort(404);
        }

        // Check if the profile being viewed belongs to a desactivated account (if viewer is a regular user).
        // Staff must still open it, e.g. to activate the account.
        if ($viewerIsMember) {
            $viewedProfile = $user->profile;
            if ($viewedProfile && $viewedProfile->account_status === 'desactivated') {
                return redirect()->route('dashboard')->with('error', 'Ce profil n\'est pas accessible.');
            }
        }

        // Get user role
        $userRole = $user->roles->first()?->name ?? 'user';

        $propositionToRespond = null;
        if ($currentUser && $currentUser->hasRole('user') && $userRole === 'user' && $currentUser->id !== $user->id) {
            $proposition = Proposition::query()
                ->where('recipient_user_id', $currentUser->id)
                ->where(function ($query) use ($currentUser, $user) {
                    $query->where(function ($sub) use ($currentUser, $user) {
                        $sub->where('reference_user_id', $currentUser->id)
                            ->where('compatible_user_id', $user->id);
                    })->orWhere(function ($sub) use ($currentUser, $user) {
                        $sub->where('reference_user_id', $user->id)
                            ->where('compatible_user_id', $currentUser->id);
                    });
                })
                ->with([
                    'matchmaker:id,name,username',
                    'referenceUser:id,name,username',
                    'referenceUser.profile:id,user_id,profile_picture_path',
                    'compatibleUser:id,name,username',
                    'compatibleUser.profile:id,user_id,profile_picture_path',
                ])
                ->latest()
                ->first();

            if ($proposition) {
                $isExpired = $proposition->status === 'expired'
                    || ($proposition->status === 'pending'
                        && $proposition->created_at
                        && $proposition->created_at->lt(now()->subDays(7)));

                $propositionToRespond = [
                    'id' => $proposition->id,
                    'message' => $proposition->message,
                    'status' => $proposition->status,
                    'user_response' => $proposition->user_response,
                    'is_expired' => $isExpired,
                    'response_message' => $proposition->response_message,
                    'responded_at' => $proposition->responded_at,
                    'created_at' => $proposition->created_at,
                    'matchmaker' => $proposition->matchmaker ? [
                        'id' => $proposition->matchmaker->id,
                        'name' => $proposition->matchmaker->name,
                        'username' => $proposition->matchmaker->username,
                    ] : null,
                    'reference_user' => $proposition->referenceUser ? [
                        'id' => $proposition->referenceUser->id,
                        'name' => $proposition->referenceUser->name,
                        'username' => $proposition->referenceUser->username,
                        'profile' => $proposition->referenceUser->profile,
                    ] : null,
                    'compatible_user' => $proposition->compatibleUser ? [
                        'id' => $proposition->compatibleUser->id,
                        'name' => $proposition->compatibleUser->name,
                        'username' => $proposition->compatibleUser->username,
                        'profile' => $proposition->compatibleUser->profile,
                    ] : null,
                ];
            }
        }

        // Add like status for current user and append accessor attributes
        if (Auth::check()) {
            $user->posts->each(function ($post) {
                $post->is_liked = $post->isLikedBy(Auth::id());
                $post->likes_count = $post->likes_count;
                $post->comments_count = $post->comments_count;

                // Parse media_url if it's JSON (multiple images)
                if ($post->type === 'image' && $post->media_url) {
                    $decoded = json_decode($post->media_url, true);
                    if (json_last_error() === JSON_ERROR_NONE && is_array($decoded)) {
                        $post->media_urls = $decoded;
                    } else {
                        $post->media_urls = [$post->media_url];
                    }
                }
            });
        }

        // Load notes and evaluation (never sent to a viewer who may not read them, not even hidden in the page)
        $canViewNotes = $currentUser && $userRole === 'user'
            && app(UserProfileActionPolicy::class)->viewNotes($currentUser, $user)->allowed();
        $notes = ! $canViewNotes ? collect() : \App\Models\MatchmakerNote::where('user_id', $user->id)
            ->with('author:id,name,username')
            ->orderBy('created_at', 'desc')
            ->get()
            ->map(function ($note) {
                return [
                    'id' => $note->id,
                    'author_id' => $note->author_id,
                    'content' => $note->content,
                    'contact_type' => $note->contact_type,
                    'created_during_validation' => $note->created_during_validation,
                    'created_at' => $note->created_at,
                    'author' => $note->author,
                ];
            });

        $evaluationAccessLevel = $this->evaluationAccessLevel($currentUser, $user);
        $evaluation = $evaluationAccessLevel === 'none'
            ? null
            : \App\Models\MatchmakerEvaluation::where('user_id', $user->id)->first();

        // Format photos for frontend - ensure photos are loaded
        $currentUser = Auth::user();
        $photos = collect([]);
        if ($user->relationLoaded('photos') && $user->photos && $user->photos->isNotEmpty()) {
            $photos = $user->photos->map(function ($photo) use ($currentUser, $user) {
                $filePath = $photo->file_path;

                // Generate URL - for public disk, use /storage/ prefix
                $url = null;
                if ($filePath) {
                    // Remove any leading slashes or storage/ prefix if present
                    $cleanPath = ltrim($filePath, '/');
                    $cleanPath = preg_replace('#^storage/#', '', $cleanPath);

                    // Build the correct storage URL
                    $url = '/storage/'.$cleanPath;
                }

                // Check if current user can delete this specific photo
                $canDeleteThisPhoto = false;
                if ($currentUser && $currentUser->hasRole('user') && $user->id === $currentUser->id) {
                    // User can only delete photos they uploaded themselves
                    $canDeleteThisPhoto = ($photo->uploaded_by === $currentUser->id || $photo->uploaded_by === null);
                } elseif ($currentUser && $currentUser->hasRole('matchmaker') && $user->assigned_matchmaker_id === $currentUser->id) {
                    // Matchmaker can delete photos of assigned users
                    $canDeleteThisPhoto = true;
                } elseif ($currentUser && $currentUser->hasRole('admin')) {
                    // Admin can delete any photo
                    $canDeleteThisPhoto = true;
                }

                return [
                    'id' => $photo->id,
                    'file_path' => $filePath,
                    'file_name' => $photo->file_name ?? 'photo',
                    'url' => $url,
                    'created_at' => $photo->created_at,
                    'uploaded_by' => $photo->uploaded_by,
                    'can_delete' => $canDeleteThisPhoto,
                ];
            })->filter(function ($photo) {
                // Filter out photos with no file path or URL
                return ! empty($photo['file_path']) && ! empty($photo['url']);
            })->values();
        }

        // Load additional data for matchmakers viewing profiles
        $bills = collect([]);
        $subscriptions = collect([]);
        $matchmakingSearch = null;
        $matchmakingResults = null;
        $matchmakingAppliedFilters = null;
        $canFilterMatchmaking = false;
        $resultFilterOptions = null;
        $hasBill = false;

        $viewerIsStaff = $currentUser && ($currentUser->hasRole('matchmaker') || $currentUser->hasRole('admin') || $currentUser->hasRole('manager'));
        $profileActionPolicy = app(UserProfileActionPolicy::class);
        // OWN gate: bills, subscriptions and matchmaking results are only for the user's own matchmaker
        // (admin and manager keep their previous access).
        $canViewStaffData = $viewerIsStaff && $profileActionPolicy->viewStaffData($currentUser, $user)->allowed();

        if ($viewerIsStaff && $userRole === 'user') {
            // The action is available only while the member's current bill is unpaid.
            $hasBill = $user->latestBill()->first()?->status === 'unpaid';
        }

        if ($viewerIsStaff) {
            if ($userRole === 'user' && $canViewStaffData) {
                // Load bills
                $bills = $user->bills()
                    ->with([
                        'matchmaker:id,name,email',
                        'user:id,name,email,gender,country',
                        'user.profile:id,user_id,pays_residence',
                        'profile:id,user_id,pays_residence',
                    ])
                    ->orderBy('created_at', 'desc')
                    ->get()
                    ->map(function ($bill) {
                        $memberCountry = $bill->profile?->pays_residence
                            ?? $bill->user?->profile?->pays_residence
                            ?? $bill->user?->country;

                        return [
                            'id' => $bill->id,
                            'bill_number' => $bill->bill_number,
                            'order_number' => $bill->order_number,
                            'bill_date' => $bill->bill_date,
                            'due_date' => $bill->due_date,
                            'status' => $bill->status,
                            'amount' => $bill->amount,
                            'tax_rate' => $bill->tax_rate,
                            'tax_amount' => $bill->tax_amount,
                            'total_amount' => $bill->total_amount,
                            'currency' => $bill->currency,
                            'payment_method' => $bill->payment_method,
                            'pack_name' => $bill->pack_name,
                            'pack_price' => $bill->pack_price,
                            'pack_advantages' => $bill->pack_advantages,
                            'notes' => $bill->notes,
                            'matchmaker' => $bill->matchmaker,
                            'member_country' => $memberCountry,
                            'member_gender' => $bill->user?->gender,
                        ];
                    });

                // Load subscriptions
                $subscriptions = $user->subscriptions()
                    ->with(['matrimonialPack', 'assignedMatchmaker:id,name,email'])
                    ->orderBy('created_at', 'desc')
                    ->get()
                    ->map(function ($subscription) {
                        return [
                            'id' => $subscription->id,
                            'matrimonial_pack_id' => $subscription->matrimonial_pack_id,
                            'subscription_start' => $subscription->subscription_start,
                            'subscription_end' => $subscription->subscription_end,
                            'duration_months' => $subscription->duration_months,
                            'pack_price' => $subscription->pack_price,
                            'pack_advantages' => $subscription->pack_advantages,
                            'payment_mode' => $subscription->payment_mode,
                            'status' => $subscription->status,
                            'notes' => $subscription->notes,
                            'matrimonial_pack' => $subscription->matrimonialPack,
                            'assigned_matchmaker' => $subscription->assignedMatchmaker,
                            'is_active' => $subscription->is_active,
                            'is_expired' => $subscription->is_expired,
                            'days_remaining' => $subscription->days_remaining,
                        ];
                    });
            }

            // Load matchmaking search criteria from profile
            if ($user->profile) {
                $matchmakingSearch = [
                    'age_minimum' => $user->profile->age_minimum,
                    'age_maximum' => $user->profile->age_maximum,
                    'situation_matrimoniale_recherche' => $user->profile->situation_matrimoniale_recherche,
                    'pays_recherche' => $user->profile->pays_recherche,
                    'villes_recherche' => $user->profile->villes_recherche,
                    'niveau_etudes_recherche' => $user->profile->niveau_etudes_recherche,
                    'statut_emploi_recherche' => $user->profile->statut_emploi_recherche,
                    'revenu_minimum' => $user->profile->revenu_minimum,
                    'religion_recherche' => $user->profile->religion_recherche,
                    'profil_recherche_description' => $user->profile->profil_recherche_description,
                ];
            }

            // Load matchmaking results (À proposer functionality).
            // A prospect must be validated before matchmaking, so no results are computed for them.
            if ($canViewStaffData && $user->status !== 'prospect' && $user->profile && $user->profile->is_completed) {
                try {
                    $matchmakingService = new MatchmakingService;
                    $result = $matchmakingService->findMatches($user->id, [], false, true, true);
                    $matchmakingAppliedFilters = $result['appliedFilters'] ?? [];
                    // "Filtres de recherche" drawer: same rule as the results page / filters endpoint.
                    $canFilterMatchmaking = app(UserProfileActionPolicy::class)->viewMatchmakingResults($currentUser, $user)->allowed();
                    $resultFilterOptions = MatchmakingResultsPayloadService::filterOptions();

                    if ($currentUser->hasRole('matchmaker')) {
                        $matchmakingResults = MatchmakingResultsPayloadService::formatMatchesForMatchmaker(
                            $result['matches'],
                            $currentUser,
                            (int) $user->id
                        );
                    } else {
                        $assignmentInfo = MatchmakingResultsPayloadService::assignmentInfo($result['matches'], $currentUser);
                        $matchmakingResults = array_map(static function ($match) use ($assignmentInfo) {
                            return [
                                'user' => [
                                    'id' => $match['user']->id,
                                    'name' => $match['user']->name,
                                    'email' => $match['user']->email,
                                    'username' => $match['user']->username,
                                    'gender' => $match['user']->gender,
                                ],
                                ...$assignmentInfo[(int) $match['user']->id],
                                'profile' => MatchmakingResultsPayloadService::cardProfile($match['profile']),
                                'score' => $match['score'],
                                'scoreDetails' => $match['scoreDetails'],
                                'completeness' => $match['completeness'],
                                'proposition' => Proposition::activeSnapshotForUser((int) $match['user']->id),
                            ];
                        }, $result['matches']);
                    }
                } catch (\Exception $e) {
                    // If matchmaking fails, just set to empty array
                    $matchmakingResults = [];
                }
            }
        }

        // Load performance data for staff subjects (authorized viewers only)
        $staffPerformance = null;
        $viewerRole = $currentUser?->roles->first()?->name ?? 'user';
        $isOwnProfile = $currentUser && $currentUser->id === $user->id;
        $viewerIsManagerOfSubjectAgency = $viewerRole === 'manager'
            && $currentUser?->agency_id
            && $user->agency_id
            && (int) $currentUser->agency_id === (int) $user->agency_id;
        $viewerCanSeePerformance = $viewerRole === 'admin'
            || $isOwnProfile
            || $viewerIsManagerOfSubjectAgency;

        if ($viewerCanSeePerformance && in_array($userRole, ['matchmaker', 'manager'], true)) {
            $currentMonth = now()->month;
            $currentYear = now()->year;

            $realized = $userRole === 'manager'
                ? ObjectiveMetricsService::calculateRealizedForManager(
                    $user->id, $currentMonth, $currentYear
                )
                : ObjectiveMetricsService::calculateRealizedForMatchmaker(
                    $user->id, $currentMonth, $currentYear
                );

            $objective = ObjectiveMetricsService::resolveObjectiveForUser(
                $user->id, $currentMonth, $currentYear
            );

            $progress = $objective
                ? ObjectiveCommissionCalculator::calculateProgress($objective, $realized)
                : null;

            $prospectsCount = User::role('user')
                ->where('assigned_matchmaker_id', $user->id)
                ->where('status', 'prospect')
                ->count();

            $staffPerformance = [
                'month' => $currentMonth,
                'year' => $currentYear,
                'prospects' => $prospectsCount,
                'ventes' => $realized['ventes'],
                'membres' => $realized['membres'],
                'rdv' => $realized['rdv'],
                'target_ventes' => $objective?->target_ventes ?? null,
                'target_membres' => $objective?->target_membres ?? null,
                'progress_ventes' => $progress['ventes'] ?? null,
                'progress_membres' => $progress['membres'] ?? null,
            ];
        }

        // Load agency manager for self-view, assigned staff, and agency managers
        $agencyManager = null;
        $userSubscription = null;

        $isAssignedStaff = $currentUser && (
            ($currentUser->hasRole('matchmaker') &&
             $user->assigned_matchmaker_id === $currentUser->id) ||
            ($currentUser->hasRole('manager') &&
             ($user->validated_by_manager_id === $currentUser->id ||
              $user->assigned_matchmaker_id === $currentUser->id)) ||
            $currentUser->hasRole('admin')
        );

        $resolvedAgencyId = $user->agency_id ?? $user->assignedMatchmaker?->agency_id;
        $isManagerOfAssignedAgency = $currentUser
            && $currentUser->hasRole('manager')
            && $currentUser->agency_id
            && $resolvedAgencyId
            && (int) $currentUser->agency_id === (int) $resolvedAgencyId;

        $isSelfView = $currentUser &&
            $currentUser->id === $user->id &&
            $currentUser->hasRole('user');

        if ($isSelfView) {
            // Load their active subscription with pack
            $userSubscription = $user->subscriptions()
                ->with('matrimonialPack')
                ->where('status', 'active')
                ->latest()
                ->first();
        }

        if ($isSelfView || $isAssignedStaff || $isManagerOfAssignedAgency) {
            if ($resolvedAgencyId) {
                $agencyManager = User::whereHas('roles',
                    fn ($q) => $q->where('name', 'manager'))
                    ->where('agency_id', $resolvedAgencyId)
                    ->where('approval_status', 'approved')
                    ->select('id', 'name')
                    ->first();
            }
        }

        $displayAgency = $user->agency ?? $user->assignedMatchmaker?->agency;

        // Add has_bill to user object if it's a matchmaker/admin/manager viewing
        $memberProposition = null;
        $latestMemberProposition = null;
        $memberRdv = null;
        $memberFailedRdv = null;
        if ($currentUser && ($currentUser->hasRole('matchmaker') || $currentUser->hasRole('admin') || $currentUser->hasRole('manager')) && $userRole === 'user') {
            $user->has_bill = $hasBill;
            $memberProposition = Proposition::activeSnapshotForUser((int) $user->id);
            $latestMemberProposition = Proposition::latestSnapshotForUser((int) $user->id);
            $memberRdv = Rdv::activeOrSuccessfulSnapshotForUser((int) $user->id);
            $memberFailedRdv = Rdv::latestFailedSnapshotForUser((int) $user->id);
        }

        // The proposition status is only shown to whoever may open that proposition (its creator;
        // managers/admin keep their access). Staff who do not follow the profile do not even receive it;
        // the profile's own matchmaker still does, because the matchmaking tab relies on it.
        $memberPropositionVisible = false;
        if ($currentUser && ($memberProposition['exists'] ?? false)) {
            $displayedPropositionId = ($latestMemberProposition['exists'] ?? false)
                ? $latestMemberProposition['proposition_id']
                : $memberProposition['proposition_id'];
            $displayedProposition = $displayedPropositionId ? Proposition::find($displayedPropositionId) : null;
            $memberPropositionVisible = $displayedProposition !== null && $currentUser->can('view', $displayedProposition);

            if (! $memberPropositionVisible && ! UserProfileActionPolicy::followsProfile($currentUser, $user)) {
                $memberProposition = null;
                $latestMemberProposition = null;
            }
        }

        // Same rule for the RDV: only whoever may open it (its organiser; agency manager/admin) sees its status.
        $memberRdvVisible = false;
        if ($currentUser && ($memberRdv['exists'] ?? false)) {
            $displayedRdv = Rdv::find($memberRdv['rdv_id']);
            $memberRdvVisible = $displayedRdv !== null && $currentUser->can('view', $displayedRdv);
        }
        if ($currentUser && ! UserProfileActionPolicy::followsProfile($currentUser, $user)) {
            if (! $memberRdvVisible) {
                $memberRdv = null;
            }
            $failedRdv = ($memberFailedRdv['exists'] ?? false) ? Rdv::find($memberFailedRdv['rdv_id']) : null;
            if (! $failedRdv || ! $currentUser->can('view', $failedRdv)) {
                $memberFailedRdv = null;
            }
        }

        // Staff profile header: abilities (same policy as the endpoints) and summary counts.
        $profileAbilities = null;
        $profileStats = null;
        $validationServices = [];
        $validationPacks = [];
        if ($viewerIsStaff && $userRole === 'user') {
            $profileAbilities = $profileActionPolicy->abilities($currentUser, $user, [
                'has_unpaid_bill' => $hasBill,
            ]);
            // Validation form lists (only when this viewer may validate the prospect from its profile).
            if ($profileAbilities['actions']['validerProspect']['allowed'] ?? false) {
                $user->profile?->revealIdentityDocumentTo($currentUser, $user);
                $validationServices = \App\Models\Service::all(['id', 'name']);
                $validationPacks = \App\Models\MatrimonialPack::all(['id', 'name', 'duration']);
            }
            $profileStats = UserProfileActionPolicy::followsProfile($currentUser, $user)
                ? $this->profileStats($user, $canViewStaffData)
                : null;
        }

        // Member phone: only the member, their assigned matchmaker, authorized manager, or admin.
        // (Members do not create posts — no nested post.user scrub needed.)
        $canSeeMemberPhone = $currentUser && (
            $currentUser->id === $user->id
            || $isAssignedStaff
            || $isManagerOfAssignedAgency
        );

        if ($userRole === 'user' && ! $canSeeMemberPhone) {
            $user->makeHidden(['phone']);
        }

        // Member email: the member and approved staff only, never another member.
        if ($userRole === 'user' && $currentUser?->id !== $user->id && ! UserProfileActionPolicy::isApprovedStaff($currentUser)) {
            $user->makeHidden(['email']);
        }

        return Inertia::render('user/profile', [
            'user' => $user,
            'profile' => $user->profile,
            'agency' => $displayAgency,
            'matchmakerNotes' => $notes,
            'canViewNotes' => (bool) $canViewNotes,
            'matchmakerEvaluation' => $evaluation,
            'evaluationAccessLevel' => $evaluationAccessLevel,
            'photos' => $photos,
            'bills' => $bills,
            'subscriptions' => $subscriptions,
            'matchmakingSearch' => $matchmakingSearch,
            'matchmakingResults' => $matchmakingResults ?? null,
            'matchmakingAppliedFilters' => $matchmakingAppliedFilters,
            'canFilterMatchmaking' => $canFilterMatchmaking,
            'resultFilterOptions' => $resultFilterOptions,
            'propositionToRespond' => $propositionToRespond,
            'memberProposition' => $memberProposition,
            'latestMemberProposition' => $latestMemberProposition,
            'memberPropositionVisible' => $memberPropositionVisible,
            'memberRdvVisible' => $memberRdvVisible,
            'memberRdv' => $memberRdv,
            'memberFailedRdv' => $memberFailedRdv,
            'userSubscription' => $userSubscription,
            'agencyManager' => $agencyManager,
            'staffPerformance' => $staffPerformance,
            'profileAbilities' => $profileAbilities,
            'validationServices' => $validationServices,
            'validationPacks' => $validationPacks,
            'profileStats' => $profileStats,
        ]);
    }

    /**
     * Summary counts for the staff profile header. Bill details only for OWN viewers.
     */
    private function profileStats(User $user, bool $canViewBills): array
    {
        $propositions = Proposition::query()->where('recipient_user_id', $user->id);
        $rdvs = Rdv::query()->where(function ($q) use ($user) {
            $q->where('reference_user_id', $user->id)->orWhere('compatible_user_id', $user->id);
        });

        $bills = null;
        if ($canViewBills) {
            $latestBill = $user->bills()->latest('bill_date')->latest('id')->first(['id', 'bill_date']);
            $bills = [
                'total' => $user->bills()->count(),
                'unpaid' => $user->bills()->where('status', 'unpaid')->count(),
                'last_date' => $latestBill?->bill_date,
            ];
        }

        $lastActivity = UserActivity::query()
            ->where('user_id', $user->id)
            ->with('performer:id,name')
            ->latest('created_at')
            ->latest('id')
            ->first();

        return [
            'propositions' => [
                'total' => (clone $propositions)->count(),
                'active' => (clone $propositions)->active()->count(),
                'accepted' => (clone $propositions)->where('status', Proposition::STATUS_ACCEPTED)->count(),
                'refused' => (clone $propositions)->where('status', Proposition::STATUS_NOT_INTERESTED)->count(),
            ],
            'rdv' => [
                'total' => (clone $rdvs)->count(),
                'en_cours' => (clone $rdvs)->where('status', Rdv::STATUS_EN_COURS)->count(),
                'reussi' => (clone $rdvs)->where('status', Rdv::STATUS_REUSSI)->count(),
                'echec' => (clone $rdvs)->where('status', Rdv::STATUS_ECHEC)->count(),
            ],
            'bills' => $bills,
            'last_activity' => $lastActivity ? [
                'at' => $lastActivity->created_at,
                'description' => $lastActivity->description,
                'by' => $lastActivity->performer?->name,
            ] : null,
        ];
    }

    public function subscription()
    {
        /** @var User $user */
        $user = Auth::user();

        $profile = $user->profile;
        if ($profile && $profile->account_status === 'desactivated') {
            return redirect()->route('dashboard');
        }

        $user->load('assignedMatchmaker');

        $subscriptions = $user->subscriptions()
            ->with(['matrimonialPack', 'assignedMatchmaker:id,name,email,phone,username,agency_id', 'assignedMatchmaker.agency:id,name'])
            ->orderBy('created_at', 'desc')
            ->get();

        $paidBills = $user->bills()
            ->where('status', 'paid')
            ->orderBy('created_at')
            ->get(['id', 'created_at', 'status']);

        $allSubscriptions = $user->subscriptions()->orderBy('created_at')->get();
        $linkService = app(BillSubscriptionLinkService::class);

        $subscriptions = $subscriptions->map(function ($subscription) use ($paidBills, $allSubscriptions, $linkService) {
            $linkedBill = $linkService->findBillForSubscription(
                $subscription,
                $paidBills,
                $allSubscriptions,
            );

            return [
                'id' => $subscription->id,
                'matrimonial_pack_id' => $subscription->matrimonial_pack_id,
                'subscription_start' => $subscription->subscription_start,
                'subscription_end' => $subscription->subscription_end,
                'duration_months' => $subscription->duration_months,
                'pack_price' => $subscription->pack_price,
                'pack_advantages' => $subscription->pack_advantages,
                'payment_mode' => $subscription->payment_mode,
                'status' => $subscription->status,
                'matrimonial_pack' => $subscription->matrimonialPack,
                'assigned_matchmaker' => $subscription->assignedMatchmaker,
                'is_active' => $subscription->is_active,
                'is_expired' => $subscription->is_expired,
                'days_remaining' => $subscription->days_remaining,
                'bill_id' => $linkedBill?->id,
            ];
        });

        $latestSubscription = $subscriptions->first();

        return Inertia::render('user/subscription', [
            'user' => $user,
            'profile' => $profile,
            'subscription' => $latestSubscription,
            'subscriptions' => $subscriptions,
            'subscriptionStatus' => $user->getSubscriptionStatus(),
        ]);
    }
}
