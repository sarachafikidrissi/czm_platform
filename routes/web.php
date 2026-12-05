<?php

use App\Http\Controllers\LocationController;
use App\Http\Controllers\ProfileController as MainProfileController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', function () {
    return Inertia::render('welcome');
})->name('home');

// Public route for locations data
Route::get('/locations', [LocationController::class, 'getLocations'])->name('locations');
// Public route for secteurs data
Route::get('/secteurs', [LocationController::class, 'getSecteurs'])->name('secteurs');
// Public routes for appointment request
Route::get('/appointment-request', [\App\Http\Controllers\AppointmentRequestController::class, 'create'])->name('appointment-request.create');
Route::post('/appointment-request', [\App\Http\Controllers\AppointmentRequestController::class, 'store'])->name('appointment-request.store');
Route::middleware(['auth'])->group(function () {
    Route::get('/profile', [MainProfileController::class, 'index'])->name('profile.index');
    Route::post('/profile', [MainProfileController::class, 'store'])->name('profile.store');
    Route::post('/profile/complete', [MainProfileController::class, 'complete'])->name('profile.complete');

    // Profile information display page
    Route::get('/profile-info', function () {
        $user = \Illuminate\Support\Facades\Auth::user();
        $profile = $user ? \App\Models\Profile::where('user_id', $user->id)->first() : null;

        return \Inertia\Inertia::render('profile-info', [
            'auth' => [
                'user' => $user,
            ],
            'isValidated' => $user && $user->approved_at !== null,
            'profile' => $profile ? [
                // Step 1
                'nom' => $profile->nom,
                'prenom' => $profile->prenom,
                'dateNaissance' => $profile->date_naissance,
                'niveauEtudes' => $profile->niveau_etudes,
                'situationProfessionnelle' => $profile->situation_professionnelle,
                'secteur' => $profile->secteur,
                'revenu' => $profile->revenu,
                'religion' => $profile->religion,
                'origine' => $profile->origine,
                'paysResidence' => $profile->pays_residence,
                'villeResidence' => $profile->ville_residence,
                'paysOrigine' => $profile->pays_origine,
                'villeOrigine' => $profile->ville_origine,
                'aproposDescription' => $profile->apropos_description,
                'heardAboutUs' => $profile->heard_about_us,
                'heardAboutReference' => $profile->heard_about_reference,

                // Step 2
                'etatMatrimonial' => $profile->etat_matrimonial,
                'logement' => $profile->logement,
                'taille' => $profile->taille,
                'poids' => $profile->poids,
                'etatSante' => $profile->etat_sante,
                'fumeur' => $profile->fumeur,
                'buveur' => $profile->buveur,
                'sport' => $profile->sport,
                'motorise' => $profile->motorise,
                'loisirs' => $profile->loisirs,
                'hasChildren' => $profile->has_children,
                'childrenCount' => $profile->children_count,
                'childrenGuardian' => $profile->children_guardian,
                'hijabChoice' => $profile->hijab_choice,
                'situationSante' => is_array($profile->situation_sante)
                    ? $profile->situation_sante
                    : ($profile->situation_sante ? [$profile->situation_sante] : []),

                // Step 3
                'ageMinimum' => $profile->age_minimum,
                'ageMaximum' => $profile->age_maximum,
                'situationMatrimonialeRecherche' => is_array($profile->situation_matrimoniale_recherche)
                    ? $profile->situation_matrimoniale_recherche
                    : ($profile->situation_matrimoniale_recherche ? [$profile->situation_matrimoniale_recherche] : []),
                'rechercheEnfants' => $profile->recherche_enfants,
                'paysRecherche' => is_array($profile->pays_recherche)
                    ? $profile->pays_recherche
                    : ($profile->pays_recherche ? [$profile->pays_recherche] : []),
                'villesRecherche' => $profile->villes_recherche ?? [],
                'niveauEtudesRecherche' => $profile->niveau_etudes_recherche,
                'statutEmploiRecherche' => $profile->statut_emploi_recherche,
                'revenuMinimum' => $profile->revenu_minimum,
                'religionRecherche' => $profile->religion_recherche,
                'profilRechercheDescription' => $profile->profil_recherche_description,

                // Step 4
                'profilePicturePath' => $profile->profile_picture_path,

                // Progress
                'currentStep' => $profile->current_step,
                'isCompleted' => $profile->is_completed,
                'completedAt' => $profile->completed_at,
            ] : null,
        ]);
    })->name('profile.info');
});

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('dashboard', [\App\Http\Controllers\DashboardController::class, 'index'])->name('dashboard');

    // *** LEGACY CLOSURE REMOVED — logic lives in DashboardController ***
    // Keep the block below only as a reference guard — it is unreachable.
    if (false) {
        Route::get('dashboard_legacy_noop', function () {
        $user = \Illuminate\Support\Facades\Auth::user();
        $role = null;
        if ($user) {
            $role = \Illuminate\Support\Facades\DB::table('model_has_roles')
                ->join('roles', 'roles.id', '=', 'model_has_roles.role_id')
                ->where('model_has_roles.model_id', $user->id)
                ->value('roles.name');
        }
        $agencies = $role === 'admin' ? \App\Models\Agency::all() : [];
        $stats = null;
        if ($role === 'admin') {
            $totalUsers = \App\Models\User::count();
            $pendingCount = \App\Models\User::where('approval_status', 'pending')->count();
            $approvedManagers = \App\Models\User::role('manager')->where('approval_status', 'approved')->count();
            $approvedMatchmakers = \App\Models\User::role('matchmaker')->where('approval_status', 'approved')->count();
            $stats = [
                'totalUsers' => $totalUsers,
                'pending' => $pendingCount,
                'approvedManagers' => $approvedManagers,
                'approvedMatchmakers' => $approvedMatchmakers,
            ];
        } elseif ($role === 'manager' && $user && $user->agency_id) {
            // Calculate manager statistics: prospects, active clients, members
            $prospectsCount = \App\Models\User::role('user')
                ->where('status', 'prospect')
                ->where('agency_id', $user->agency_id)
                ->count();

            $activeClientsCount = \App\Models\User::role('user')
                ->where('status', 'client')
                ->where(function ($query) use ($user) {
                    $query->where('agency_id', $user->agency_id)
                        ->orWhere('validated_by_manager_id', $user->id);
                })
                ->count();

            $membersCount = \App\Models\User::role('user')
                ->where('status', 'member')
                ->where(function ($query) use ($user) {
                    $query->where('agency_id', $user->agency_id)
                        ->orWhere('validated_by_manager_id', $user->id);
                })
                ->count();

            $stats = [
                'prospectsReceived' => $prospectsCount,
                'activeClients' => $activeClientsCount,
                'members' => $membersCount,
            ];
        }

        // Load posts for managers (agency posts)
        $posts = null;
        if ($role === 'manager' && $user && $user->agency_id) {
            $posts = \App\Models\Post::with(['user.profile', 'agency', 'likes.user.profile', 'comments.user.roles', 'comments.user.profile'])
                ->where('agency_id', $user->agency_id)
                ->orderBy('created_at', 'desc')
                ->paginate(10);

            // Add like status and parse media URLs
            if (\Illuminate\Support\Facades\Auth::check()) {
                $posts->getCollection()->each(function ($post) {
                    $post->is_liked = $post->isLikedBy(\Illuminate\Support\Facades\Auth::id());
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
        }

        // For user role, load profile data and subscription reminders
        $profile = null;
        $matrimonialPackName = null;
        $subscription = null;
        $subscriptionReminder = null;
        $accountStatus = null;
        $rejectedBy = null;
        $unpaidBill = null;
        $expiredSubscription = null;

        if ($role === 'user' && $user) {
            // Load profile from DB so we have a real record (avoids withDefault() virtual model)
            $profile = \App\Models\Profile::where('user_id', $user->id)->with('matrimonialPack')->first();
            $accountStatus = $profile ? $profile->account_status : 'active';
            if ($profile) {
                $matrimonialPackName = $profile->matrimonialPack?->name
                    ?? ($profile->matrimonial_pack_id ? \App\Models\MatrimonialPack::find($profile->matrimonial_pack_id)?->name : null);
            }
            // Load assigned matchmaker for desactivated accounts
            $user->load('assignedMatchmaker');
            // Load rejection information if user is rejected
            if ($user->rejected_by) {
                $rejectedBy = \App\Models\User::find($user->rejected_by);
            }

            // Check for unpaid bills
            $unpaidBill = $user->bills()
                ->where('status', 'unpaid')
                ->orderBy('due_date', 'asc')
                ->first();

            // Check for expired subscriptions - but only if user has NO active subscription
            // First, check if user has any subscription with status 'active'
            $activeSubscription = \App\Models\UserSubscription::where('user_id', $user->id)
                ->where('status', 'active')
                ->latest('created_at')
                ->first();

            // Only show expired alert if there's no active subscription
            if (! $activeSubscription) {
                $expiredSubscriptionRecord = \App\Models\UserSubscription::where('user_id', $user->id)
                    ->where('status', 'expired')
                    ->with(['matrimonialPack', 'assignedMatchmaker'])
                    ->orderBy('subscription_end', 'desc')
                    ->first();

                if ($expiredSubscriptionRecord) {
                    $expiredSubscription = [
                        'expirationDate' => $expiredSubscriptionRecord->subscription_end->format('d/m/Y'),
                        'packName' => $expiredSubscriptionRecord->matrimonialPack->name ?? 'Pack',
                        'matchmaker' => $expiredSubscriptionRecord->assignedMatchmaker ? [
                            'name' => $expiredSubscriptionRecord->assignedMatchmaker->name,
                            'phone' => $expiredSubscriptionRecord->assignedMatchmaker->phone,
                            'email' => $expiredSubscriptionRecord->assignedMatchmaker->email,
                        ] : null,
                    ];
                }
            }

            // Load active subscription for reminders (only if not expired)
            // Check if there's an active subscription that hasn't expired
            $subscription = \App\Models\UserSubscription::where('user_id', $user->id)
                ->where('status', 'active')
                ->where('subscription_end', '>=', \Carbon\Carbon::today())
                ->with(['matrimonialPack', 'assignedMatchmaker'])
                ->orderBy('created_at', 'desc')
                ->first();

            if ($subscription) {
                $today = \Carbon\Carbon::today();
                $expirationDate = \Carbon\Carbon::parse($subscription->subscription_end);
                $daysRemaining = $today->diffInDays($expirationDate, false);

                // Show reminder if subscription expires within 30 days
                if ($daysRemaining <= 30 && $daysRemaining >= 0) {
                    $subscriptionReminder = [
                        'daysRemaining' => $daysRemaining,
                        'expirationDate' => $expirationDate->format('d/m/Y'),
                        'isExpired' => false,
                        'packName' => $subscription->matrimonialPack->name ?? 'Pack',
                    ];
                }
            }

            // Load recent posts from matchmakers and managers for user dashboard
            $matchmakerIds = \App\Models\User::role('matchmaker')
                ->where('approval_status', 'approved')
                ->pluck('id');

            $managerIds = \App\Models\User::role('manager')
                ->where('approval_status', 'approved')
                ->pluck('id');

            $staffIds = $matchmakerIds->merge($managerIds)->unique();

            $recentPosts = \App\Models\Post::with([
                'user' => function ($query) {
                    $query->with('roles', 'profile');
                },
                'agency',
                'likes',
                'comments.user.roles',
                'comments.user.profile',
            ])
                ->whereIn('user_id', $staffIds)
                ->orderBy('created_at', 'desc')
                ->limit(10)
                ->get();

            // Add like status and parse media URLs
            if (\Illuminate\Support\Facades\Auth::check()) {
                $recentPosts->each(function ($post) {
                    $post->is_liked = $post->isLikedBy(\Illuminate\Support\Facades\Auth::id());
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
        } else {
            $recentPosts = null;
        }

        return Inertia::render('dashboard', [
            'role' => $role,
            'agencies' => $agencies,
            'stats' => $stats,
            'profile' => $profile,
            'matrimonialPackName' => $matrimonialPackName,
            'subscriptionReminder' => $subscriptionReminder,
            'accountStatus' => $accountStatus,
            'rejectedBy' => $rejectedBy ? [
                'id' => $rejectedBy->id,
                'name' => $rejectedBy->name,
                'phone' => $rejectedBy->phone,
            ] : null,
            'unpaidBill' => $unpaidBill ? [
                'id' => $unpaidBill->id,
                'bill_number' => $unpaidBill->bill_number,
                'total_amount' => $unpaidBill->total_amount,
                'currency' => $unpaidBill->currency,
                'due_date' => $unpaidBill->due_date->format('d/m/Y'),
            ] : null,
            'expiredSubscription' => $expiredSubscription,
            'posts' => $posts,
            'recentPosts' => $recentPosts ?? null,
        ]);
        })->name('dashboard_legacy_noop');
    } // end if(false)

    // Admin routes
    Route::middleware(['role:admin'])->prefix('admin')->name('admin.')->group(function () {
        Route::get('/dashboard', [\App\Http\Controllers\AdminController::class, 'index'])->name('dashboard');
        Route::get('/create-staff', [\App\Http\Controllers\AdminController::class, 'createStaffForm'])->name('create-staff');
        Route::post('/create-staff', [\App\Http\Controllers\AdminController::class, 'createStaff']);
        Route::get('/agencies', [\App\Http\Controllers\AdminController::class, 'agencies'])->name('agencies');
        Route::post('/agencies', [\App\Http\Controllers\AdminController::class, 'createAgency'])->name('agencies.create');
        Route::post('/agencies/{agency}', [\App\Http\Controllers\AdminController::class, 'updateAgency'])->name('agencies.update');
        Route::put('/agencies/{agency}', [\App\Http\Controllers\AdminController::class, 'updateAgency'])->name('agencies.update.put');
        Route::delete('/agencies/{agency}', [\App\Http\Controllers\AdminController::class, 'deleteAgency'])->name('agencies.delete');
        Route::post('/services', [\App\Http\Controllers\AdminController::class, 'createService'])->name('services.create');
        Route::post('/secteurs', [\App\Http\Controllers\AdminController::class, 'createSecteur'])->name('secteurs.create');
        Route::post('/matrimonial-packs', [\App\Http\Controllers\AdminController::class, 'createMatrimonialPack'])->name('matrimonial-packs.create');
        Route::post('/users/{user}/update-agency', [\App\Http\Controllers\AdminController::class, 'updateUserAgency'])->name('users.update-agency');
        Route::post('/users/{user}/update-role', [\App\Http\Controllers\AdminController::class, 'updateUserRole'])->name('users.update-role');
        Route::post('/users/{user}/approve', [\App\Http\Controllers\AdminController::class, 'approveUser'])->name('users.approve');
        Route::post('/users/{user}/reject', [\App\Http\Controllers\AdminController::class, 'rejectUser'])->name('users.reject');
    });

    // Admin-only: manage newly registered prospects and dispatch
    Route::middleware(['role:admin'])->prefix('admin')->name('admin.')->group(function () {
        Route::get('/prospects', [\App\Http\Controllers\AdminController::class, 'prospects'])->name('prospects');
        Route::post('/prospects/dispatch', [\App\Http\Controllers\AdminController::class, 'dispatchProspects'])->name('prospects.dispatch');
        Route::post('/prospects/reassign', [\App\Http\Controllers\AdminController::class, 'reassignProspects'])->name('prospects.reassign');
        Route::post('/prospects/{user}/reject', [\App\Http\Controllers\MatchmakerController::class, 'rejectProspect'])->name('prospects.reject');
        Route::post('/prospects/{user}/accept', [\App\Http\Controllers\MatchmakerController::class, 'acceptRejectedProspect'])->name('prospects.accept');
        Route::post('/users/{user}/activate', [\App\Http\Controllers\AccountStatusController::class, 'activateAccount'])->name('users.activate');
        Route::post('/users/{user}/deactivate', [\App\Http\Controllers\AccountStatusController::class, 'deactivateAccount'])->name('users.deactivate');
        Route::get('/reactivation-requests', [\App\Http\Controllers\ReactivationRequestController::class, 'index'])->name('reactivation-requests');
        Route::post('/reactivation-requests/{request}/approve', [\App\Http\Controllers\ReactivationRequestController::class, 'approve'])->name('reactivation-requests.approve');
        Route::post('/reactivation-requests/{request}/reject', [\App\Http\Controllers\ReactivationRequestController::class, 'reject'])->name('reactivation-requests.reject');
        // Appointment requests routes
        Route::get('/appointment-requests', [\App\Http\Controllers\AdminController::class, 'appointmentRequests'])->name('appointment-requests');
        Route::post('/appointment-requests/dispatch', [\App\Http\Controllers\AdminController::class, 'dispatchAppointmentRequest'])->name('appointment-requests.dispatch');
        Route::post('/appointment-requests/reassign', [\App\Http\Controllers\AdminController::class, 'reassignAppointmentRequest'])->name('appointment-requests.reassign');
        Route::post('/appointment-requests/{appointmentRequest}/convert', [\App\Http\Controllers\AdminController::class, 'convertToProspect'])->name('appointment-requests.convert');
    });

    // Manager-only: track assignments
    Route::middleware(['role:manager'])->prefix('manager')->name('manager.')->group(function () {
        Route::get('/tracking', [\App\Http\Controllers\AdminController::class, 'managerTracking'])->name('tracking');
        Route::get('/prospects-dispatch', [\App\Http\Controllers\AdminController::class, 'managerProspectsDispatch'])->name('prospects-dispatch');
        Route::post('/prospects/dispatch', [\App\Http\Controllers\AdminController::class, 'managerDispatchProspects'])->name('prospects.dispatch');
        // Appointment requests routes
        Route::get('/appointment-requests', [\App\Http\Controllers\AdminController::class, 'managerAppointmentRequests'])->name('appointment-requests');
        Route::post('/appointment-requests/dispatch', [\App\Http\Controllers\AdminController::class, 'managerDispatchAppointmentRequest'])->name('appointment-requests.dispatch');
        // Manager-only: personal production (Ma production)
        Route::get('/my-production', [\App\Http\Controllers\ManagerProductionController::class, 'index'])->name('my-production');
    });

    // Staff routes (manager, matchmaker) for viewing dispatched prospects and validated lists
    Route::middleware(['role:admin|manager|matchmaker'])->prefix('staff')->name('staff.')->group(function () {
        Route::get('/activity', [\App\Http\Controllers\ActivityHistoryController::class, 'indexForStaff'])->name('activity');
        Route::get('/proposition-requests', function () {
            return redirect('/staff/matchmaker/proposition-requests?type=received');
        });
        Route::get('/prospects', [\App\Http\Controllers\MatchmakerController::class, 'prospects'])->name('prospects');
        Route::get('/prospects/create', [\App\Http\Controllers\MatchmakerController::class, 'createProspect'])->name('prospects.create');
        Route::post('/prospects/store', [\App\Http\Controllers\MatchmakerController::class, 'storeProspect'])->name('prospects.store');
        Route::get('/prospects/{user}/profile/edit', [\App\Http\Controllers\MatchmakerController::class, 'editProspectProfile'])->name('prospects.profile.edit');
        Route::post('/prospects/{user}/profile', [\App\Http\Controllers\MatchmakerController::class, 'updateProspectProfile'])->name('prospects.profile.update');
        Route::post('/prospects/{user}/registration-info', [\App\Http\Controllers\MatchmakerController::class, 'updateRegistrationInfo'])->name('prospects.registration-info.update');
        Route::get('/prospects/{user}/activity', [\App\Http\Controllers\ActivityHistoryController::class, 'forUser'])->name('prospects.activity');
        Route::get('/prospects/{user}/subscription', [\App\Http\Controllers\MatchmakerController::class, 'createSubscriptionPage'])->name('prospects.subscription');
        Route::post('/prospects/{user}/validate', [\App\Http\Controllers\MatchmakerController::class, 'validateProspect'])->name('prospects.validate');
        Route::middleware(['role:matchmaker|manager'])->post('/prospects/{user}/self-assign', [\App\Http\Controllers\MatchmakerController::class, 'selfAssignProspect'])->name('prospects.self-assign');
        Route::post('/prospects/{user}/validation-info', [\App\Http\Controllers\MatchmakerController::class, 'updateValidationInfo'])->name('prospects.validation-info.update');
        Route::post('/prospects/{user}/reject', [\App\Http\Controllers\MatchmakerController::class, 'rejectProspect'])->name('prospects.reject');
        Route::post('/prospects/{user}/accept', [\App\Http\Controllers\MatchmakerController::class, 'acceptRejectedProspect'])->name('prospects.accept');
        Route::post('/prospects/{user}/rappeler', [\App\Http\Controllers\MatchmakerController::class, 'markAsRappeler'])->name('prospects.rappeler');
        Route::post('/prospects/{user}/toggle-traite', [\App\Http\Controllers\MatchmakerController::class, 'toggleTraite'])->name('prospects.toggle-traite');
        Route::put('/prospects/{user}/password', [\App\Http\Controllers\MatchmakerController::class, 'updateProspectPassword'])->name('prospects.password.update');
        Route::get('/prospects/{user}/current-password', [\App\Http\Controllers\MatchmakerController::class, 'getProspectCurrentPassword'])->name('prospects.current-password');
        Route::post('/prospects/{user}/resend-credentials', [\App\Http\Controllers\MatchmakerController::class, 'resendProspectCredentials'])->name('prospects.resend-credentials');
        Route::get('/validated-prospects', [\App\Http\Controllers\MatchmakerController::class, 'validatedProspects'])->name('prospects.validated');
        Route::get('/evaluated-users', [\App\Http\Controllers\MatchmakerController::class, 'evaluatedUsers'])->name('evaluated-users');
        Route::post('/mark-as-client', [\App\Http\Controllers\MatchmakerController::class, 'markAsClient'])->name('mark-as-client');
        Route::get('/agency-prospects', [\App\Http\Controllers\MatchmakerController::class, 'agencyProspects'])->name('agency-prospects');
        Route::post('/create-bill', [\App\Http\Controllers\MatchmakerController::class, 'createBill'])->name('create-bill');
        Route::get('/subscription-form-data/{userId}', [\App\Http\Controllers\MatchmakerController::class, 'getSubscriptionFormData'])->name('subscription-form-data');
        Route::post('/test-subscription-expiration', [\App\Http\Controllers\MatchmakerController::class, 'testSubscriptionExpiration'])->name('test-subscription-expiration');
        Route::post('/test-three-day-reminder', [\App\Http\Controllers\MatchmakerController::class, 'testThreeDayReminder'])->name('test-three-day-reminder');
        // Appointment requests routes
        Route::get('/appointment-requests', [\App\Http\Controllers\MatchmakerController::class, 'appointmentRequests'])->name('appointment-requests');
        Route::post('/appointment-requests/{appointmentRequest}/mark-done', [\App\Http\Controllers\MatchmakerController::class, 'markAppointmentDone'])->name('appointment-requests.mark-done');
        // Matchmaker: activate/deactivate member/client accounts
        Route::post('/users/{user}/activate', [\App\Http\Controllers\AccountStatusController::class, 'activateMemberClient'])->name('users.activate');
        Route::post('/users/{user}/deactivate', [\App\Http\Controllers\AccountStatusController::class, 'deactivateMemberClient'])->name('users.deactivate');
        // Reactivation requests
        Route::get('/reactivation-requests', [\App\Http\Controllers\ReactivationRequestController::class, 'index'])->name('reactivation-requests');
        Route::post('/reactivation-requests/{request}/approve', [\App\Http\Controllers\ReactivationRequestController::class, 'approve'])->name('reactivation-requests.approve');
        Route::post('/reactivation-requests/{request}/reject', [\App\Http\Controllers\ReactivationRequestController::class, 'reject'])->name('reactivation-requests.reject');
        // Global search
        Route::get('/search', [\App\Http\Controllers\SearchController::class, 'searchUsers'])->name('search');
        // Transfer requests
        Route::get('/matchmakers-for-transfer', [\App\Http\Controllers\MatchmakerController::class, 'getMatchmakersForTransfer'])->name('matchmakers-for-transfer');
        Route::post('/transfer-requests', [\App\Http\Controllers\MatchmakerController::class, 'createTransferRequest'])->name('transfer-requests.create');
        Route::get('/transfer-requests', [\App\Http\Controllers\MatchmakerController::class, 'getTransferRequests'])->name('transfer-requests');
        Route::post('/transfer-requests/{id}/accept', [\App\Http\Controllers\MatchmakerController::class, 'acceptTransferRequest'])->name('transfer-requests.accept');
        Route::post('/transfer-requests/{id}/reject', [\App\Http\Controllers\MatchmakerController::class, 'rejectTransferRequest'])->name('transfer-requests.reject');
        // Upload profile and cover pictures for members
        Route::post('/users/upload-profile-picture', [\App\Http\Controllers\MatchmakerController::class, 'uploadProfilePicture'])->name('users.upload-profile-picture');
        Route::post('/users/upload-cover-picture', [\App\Http\Controllers\MatchmakerController::class, 'uploadCoverPicture'])->name('users.upload-cover-picture');
        // Matchmaker section routes
        Route::middleware(['role:matchmaker|manager'])->post('/propositions', [\App\Http\Controllers\PropositionController::class, 'store'])->name('propositions.store');
        Route::middleware(['role:matchmaker|manager'])->post('/propositions/send-to-other', [\App\Http\Controllers\PropositionController::class, 'sendToOther'])->name('propositions.send-to-other');
        Route::middleware(['role:matchmaker|manager'])->patch('/propositions/{proposition}/cancel', [\App\Http\Controllers\PropositionController::class, 'cancel'])->name('propositions.cancel');
        Route::middleware(['role:matchmaker|manager'])->delete('/propositions/{proposition}/cancel', [\App\Http\Controllers\PropositionController::class, 'cancel'])->name('propositions.cancel.delete');
        Route::middleware(['role:matchmaker|manager'])->post('/proposition-requests', [\App\Http\Controllers\PropositionRequestController::class, 'store'])->name('proposition-requests.store');
        Route::middleware(['role:matchmaker|manager'])->get('/proposition-requests/eligible-references/{user}', [\App\Http\Controllers\PropositionRequestController::class, 'eligibleReferences'])->name('proposition-requests.eligible-references');
        // Staff profile tabs: propositions and RDVs made over one profile (JSON, loaded when the tab opens).
        Route::get('/users/{user}/propositions-history', [\App\Http\Controllers\StaffProfileHistoryController::class, 'propositions'])->name('users.propositions-history');
        Route::get('/users/{user}/rdvs-history', [\App\Http\Controllers\StaffProfileHistoryController::class, 'rdvs'])->name('users.rdvs-history');
        Route::middleware(['role:matchmaker|manager'])->post('/proposition-requests/{propositionRequest}/respond', [\App\Http\Controllers\PropositionRequestController::class, 'respond'])->name('proposition-requests.respond');
        Route::get('/matchmaker/propositions', [\App\Http\Controllers\MatchmakerController::class, 'propositionsList'])->name('matchmaker.propositions');
        Route::get('/propositions/{proposition}', [\App\Http\Controllers\PropositionController::class, 'show'])
            ->name('staff.propositions.show')
            ->middleware('role:matchmaker|manager|admin');
        Route::get('/matchmaker/proposition-requests', [\App\Http\Controllers\PropositionRequestController::class, 'index'])->name('matchmaker.proposition-requests');
        Route::get('/matchmaker/change', [\App\Http\Controllers\MatchmakerController::class, 'matchmakerChange'])->name('matchmaker.change');
        // Match section routes
        Route::get('/match/list', [\App\Http\Controllers\MatchmakerController::class, 'matchList'])->name('match.list');
        Route::get('/match/search', [\App\Http\Controllers\MatchmakerController::class, 'searchMatchProfiles'])->name('match.search');
        Route::get('/match/results/{userAId}', [\App\Http\Controllers\MatchmakerController::class, 'matchmakingResults'])->name('match.results');
        Route::post('/match/filters/{userAId}', [\App\Http\Controllers\MatchmakerController::class, 'updateMatchmakingFilters'])->name('match.filters.update');
        Route::get('/match/search/{userAId}', [\App\Http\Controllers\MatchmakerController::class, 'searchMatchmakingProfiles'])->name('match.search.profiles');
        // RDV routes for matchmaker
        Route::patch('/rdv/{rdv}/status', [\App\Http\Controllers\RdvController::class, 'updateStatus'])
            ->name('rdv.update-status')
            ->middleware('role:matchmaker|manager|admin');
        Route::get('/rdv', [\App\Http\Controllers\RdvController::class, 'matchmakerRdvsPage'])
            ->name('rdv.matchmaker.list')
            ->middleware('role:matchmaker|manager|admin');
        Route::get('/rdv/{rdv}', [\App\Http\Controllers\RdvController::class, 'show'])
            ->name('rdv.show')
            ->middleware('role:matchmaker|manager|admin');
        Route::get('/bills', [\App\Http\Controllers\BillController::class, 'staffIndex'])
            ->name('bills.index')
            ->middleware('role:matchmaker|manager|admin');
        Route::get('/bills/{bill}', [\App\Http\Controllers\BillController::class, 'show'])
            ->name('bills.show')
            ->middleware('role:matchmaker|manager|admin');
        Route::get('/bills/{bill}/download', [\App\Http\Controllers\BillController::class, 'downloadPdf'])
            ->name('bills.download')
            ->middleware('role:matchmaker|manager|admin');
        Route::post('/bills/{bill}/send-email', [\App\Http\Controllers\BillController::class, 'sendEmail'])
            ->name('bills.send-email')
            ->middleware('role:matchmaker|manager|admin');
        Route::get('/subscriptions/{subscription}', [\App\Http\Controllers\SubscriptionController::class, 'show'])
            ->name('subscriptions.show')
            ->middleware('role:matchmaker|manager|admin');
        Route::middleware(['role:matchmaker|manager'])->group(function () {
            Route::post('/rdv', [\App\Http\Controllers\RdvController::class, 'store'])->name('rdv.store');
            Route::put('/rdv-feedbacks/{feedback}', [\App\Http\Controllers\RdvController::class, 'updateFeedback'])->name('rdv-feedbacks.update');
            Route::delete('/rdv-feedbacks/{feedback}', [\App\Http\Controllers\RdvController::class, 'deleteFeedback'])->name('rdv-feedbacks.delete');
        });
    });

    // Objectives routes - accessible to admin, manager, and matchmaker
    Route::middleware(['role:admin|manager|matchmaker'])->group(function () {
        Route::redirect('/objective', '/objectives');
        Route::get('/objectives', [\App\Http\Controllers\ObjectiveController::class, 'index'])->name('objectives.index');
        Route::post('/objectives', [\App\Http\Controllers\ObjectiveController::class, 'store'])->name('objectives.store');
        Route::put('/objectives/{objective}', [\App\Http\Controllers\ObjectiveController::class, 'update'])->name('objectives.update');
        Route::get('/objectives/details', [\App\Http\Controllers\ObjectiveController::class, 'getDetails'])->name('objectives.details');
        Route::post('/objectives/{objective}/mark-commission-paid', [\App\Http\Controllers\ObjectiveController::class, 'markCommissionPaid'])->name('objectives.mark-commission-paid');
    });

    // Matchmaker Statistics routes - accessible to admin, manager, and matchmaker
    Route::middleware(['role:admin|manager|matchmaker'])->group(function () {
        Route::get('/admin/matchmaker-statistics', [\App\Http\Controllers\MatchmakerStatisticsController::class, 'index'])->name('admin.matchmaker-statistics');
    });

    // User routes
    Route::middleware(['role:user'])->prefix('user')->name('user.')->group(function () {
        Route::get('/matchmakers', [\App\Http\Controllers\UserController::class, 'matchmakers'])->name('matchmakers');
        Route::post('/matchmakers/{matchmaker}/select', [\App\Http\Controllers\UserController::class, 'selectMatchmaker'])->name('matchmakers.select');

        // Bill routes — canonical list is /mes-commandes; keep legacy download path
        Route::redirect('/bills', '/mes-commandes')->name('bills');
        Route::get('/bills/{bill}/download', [\App\Http\Controllers\BillController::class, 'downloadPdf'])->name('bills.download');

        // Subscription routes
        Route::get('/subscription', [\App\Http\Controllers\UserController::class, 'subscription'])->name('subscription');
        Route::get('/subscription/{subscription}', [\App\Http\Controllers\SubscriptionController::class, 'show'])->name('subscription.show');
        // Reactivation request
        Route::post('/reactivation-request', [\App\Http\Controllers\AccountStatusController::class, 'submitReactivationRequest'])->name('reactivation-request');
        // Activity history (own)
        Route::get('/activity', [\App\Http\Controllers\ActivityHistoryController::class, 'own'])->name('activity');
    });

    // Public user profile routes (accessible by all authenticated users)
    Route::get('/profile/{username}', [\App\Http\Controllers\UserController::class, 'profile'])->name('profile.show');

    // Notes and Evaluation actions for staff (admin/manager/matchmaker) on a user profile
    Route::post('/users/{user}/notes', [\App\Http\Controllers\ProfileInsightsController::class, 'addNote'])->name('users.notes.add');
    Route::delete('/users/{user}/notes/{note}', [\App\Http\Controllers\ProfileInsightsController::class, 'deleteNote'])->name('users.notes.delete');
    Route::post('/users/{user}/evaluation', [\App\Http\Controllers\ProfileInsightsController::class, 'saveEvaluation'])->name('users.evaluation.save');

    // Post routes (accessible by all authenticated users)
    Route::middleware(['auth'])->group(function () {
        Route::get('/posts', [\App\Http\Controllers\PostController::class, 'index'])->name('posts.index');
        Route::post('/posts', [\App\Http\Controllers\PostController::class, 'store'])->middleware('role:admin|manager|matchmaker')->name('posts.store');
        Route::post('/posts/like', [\App\Http\Controllers\PostController::class, 'like'])->name('posts.like');
        Route::post('/posts/comment', [\App\Http\Controllers\PostController::class, 'comment'])->name('posts.comment');
        Route::put('/posts/comments/{comment}', [\App\Http\Controllers\PostController::class, 'updateComment'])->name('posts.comments.update');
        Route::delete('/posts/comments/{comment}', [\App\Http\Controllers\PostController::class, 'deleteComment'])->name('posts.comments.delete');
        Route::delete('/posts/{post}', [\App\Http\Controllers\PostController::class, 'destroy'])->name('posts.destroy');
    });

    // News feed (posts + activity feed) – staff, and members whose accounts are still on
    Route::middleware(['auth', 'role:user|admin|manager|matchmaker'])->group(function () {
        Route::get('/staff/news-feed', [\App\Http\Controllers\PostController::class, 'staffNewsFeed'])->name('staff.news-feed');
    });

    // Agency routes (accessible by all authenticated users)
    Route::middleware(['auth'])->group(function () {
        Route::get('/agencies', [\App\Http\Controllers\AgencyController::class, 'index'])->name('agencies.index');
        Route::get('/agencies/{id}', [\App\Http\Controllers\AgencyController::class, 'show'])->name('agencies.show');
    });

    // Sidebar pages - Photos
    Route::middleware(['role:user|matchmaker|manager|admin'])->group(function () {
        Route::get('/photos', [\App\Http\Controllers\PhotoController::class, 'index'])->name('photos');
        Route::post('/photos', [\App\Http\Controllers\PhotoController::class, 'store'])->name('photos.store');
        Route::delete('/photos/{photo}', [\App\Http\Controllers\PhotoController::class, 'destroy'])->name('photos.destroy');
    });

    Route::get('/prospects', function () {
        $user = \Illuminate\Support\Facades\Auth::user();
        $role = null;
        if ($user) {
            $role = \Illuminate\Support\Facades\DB::table('model_has_roles')
                ->join('roles', 'roles.id', '=', 'model_has_roles.role_id')
                ->where('model_has_roles.model_id', $user->id)
                ->value('roles.name');
        }

        // Redirect based on role
        if ($role === 'admin') {
            return redirect()->route('admin.prospects');
        } elseif (in_array($role, ['manager', 'matchmaker'])) {
            return redirect()->route('staff.agency-prospects');
        } else {
            // For regular users, redirect to dashboard
            return redirect()->route('dashboard');
        }
    })->name('prospects');

    Route::get('/matchmaker', function () {
        return Inertia::render('matchmaker');
    })->name('matchmaker');

    Route::middleware(['role:user'])->group(function () {
        Route::get('/propositions', [\App\Http\Controllers\PropositionController::class, 'index'])->name('propositions');
        Route::get('/propositions/{proposition}', [\App\Http\Controllers\PropositionController::class, 'show'])->name('propositions.show');
        // Mes RDVs pages for members
        Route::get('/mes-rdvs', [\App\Http\Controllers\RdvController::class, 'mesRdvsPage'])->name('mes-rdvs');
        Route::get('/mes-rdvs/{rdv}', [\App\Http\Controllers\RdvController::class, 'show'])->name('mes-rdvs.show');
        Route::get('/mes-rdvs/{rdv}/feedback', [\App\Http\Controllers\RdvController::class, 'feedbackPage'])->name('mes-rdvs.feedback');
    });
    Route::middleware(['role:user|matchmaker|manager'])->group(function () {
        Route::post('/propositions/{proposition}/respond', [\App\Http\Controllers\PropositionController::class, 'respond'])->name('propositions.respond');
        // RDV feedback – accessible to both member participants and the matchmaker
        Route::post('/rdv/{rdv}/feedback', [\App\Http\Controllers\RdvController::class, 'addFeedback'])->name('rdv.feedback.store');
    });

    Route::get('/appointments', function () {
        return Inertia::render('appointments');
    })->name('appointments');

    Route::middleware(['role:user'])->group(function () {
        Route::get('/mes-commandes', [\App\Http\Controllers\BillController::class, 'index'])->name('mes-commandes');
        Route::get('/mes-commandes/{bill}', [\App\Http\Controllers\BillController::class, 'show'])->name('mes-commandes.show');
        Route::get('/mes-commandes/{bill}/download', [\App\Http\Controllers\BillController::class, 'downloadPdf'])->name('mes-commandes.download');
    });
});

require __DIR__.'/settings.php';
require __DIR__.'/auth.php';
