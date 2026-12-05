import CreatePost from '@/components/posts/CreatePost';
import ProfileLink from '@/components/profile/ProfileLink';
import { ProspectProfileActionsModals } from '@/components/prospect-profile-actions-modals';
import { useProspectProfileActions } from '@/hooks/use-prospect-profile-actions';
import MatchmakingFiltersSheet from '@/components/matchmaking/MatchmakingFiltersSheet';
import MatchResultsToolbar, { MatchResultsPagination } from '@/components/matchmaking/MatchResultsToolbar';
import { useMatchmakingFilters } from '@/hooks/use-matchmaking-filters';
import { useMatchResultsBrowser } from '@/hooks/use-match-results-browser';
import PostCard from '@/components/posts/PostCard';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import AppLayout from '@/layouts/app-layout';
import { Head, router, usePage } from '@inertiajs/react';
import { BookOpen, Building, Building2, Camera, ChevronRight, Eye, Facebook, Heart, Instagram, Link, Linkedin, Mail, MapPin, MessageSquareWarning, User, X, Youtube, Trash2, MoreVertical, UserCircle, UserCheck, Image, ThumbsUp, CheckCircle, Coffee, CreditCard, Lightbulb, Phone, ArrowRightLeft, Pencil, FileText, Calendar, Search, ShoppingCart, GraduationCap, Briefcase, Star, Tag, Users, ShieldCheck, Check, Filter, RotateCcw } from 'lucide-react';
import { useState, useEffect, useMemo, useCallback } from 'react';
import MatchResultMatchCard from '@/components/matchmaking/MatchResultMatchCard';
import MatchmakingProposeRequestModals from '@/components/matchmaking/MatchmakingProposeRequestModals';
import MatchmakerRespondToPropositionDialog from '@/components/matchmaking/MatchmakerRespondToPropositionDialog';
import { useMatchmakingProposeRequestFlow } from '@/hooks/use-matchmaking-propose-request-flow';
// Candidate photo helper, renamed: this page has its own getProfilePicture() for the visited profile.
import { getProfilePicture as getMatchProfilePicture, getAge, getLocation, getScoreColor, getEngagedPairStatusLabel } from '@/lib/matchmaking-result-display';
import { useTranslation } from 'react-i18next';
import { useToast } from '@/hooks/use-toast';
import { propositionToastFr, rdvToastFr } from '@/lib/proposition-toast-messages';
import { formatMemberGender } from '@/lib/objectives';
import axios from 'axios';
import { ProfilePropositionsHistory, ProfileRdvsHistory } from '@/components/profile/ProfileHistoryLists';
import CreateRdvModal from '@/components/rdv/CreateRdvModal';
import RespondToPropositionRequestDialog from '@/components/matchmaking/RespondToPropositionRequestDialog';
import AcceptedRequestProposeModal from '@/components/matchmaking/AcceptedRequestProposeModal';
import RequestPropositionDialog from '@/components/matchmaking/RequestPropositionDialog';
import ProspectMatchmakingNotice from '@/components/matchmaking/ProspectMatchmakingNotice';
import StaffProfileHeader, { hasOwnershipEffect, OwnershipEffectNote } from '@/components/profile/StaffProfileHeader';
import ResendCredentialsDialog from '@/components/resend-credentials-dialog';
import CredentialsEmailFailedAlert from '@/components/credentials-email-failed-alert';

export default function UserProfile({
    user,
    profile,
    agency,
    matchmakerNotes = [],
    matchmakerEvaluation = null,
    photos = [],
    bills = [],
    subscriptions = [],
    matchmakingSearch = null,
    matchmakingResults = null,
    matchmakingAppliedFilters = null,
    canFilterMatchmaking = false,
    resultFilterOptions = null,
    propositionToRespond = null,
    evaluationAccessLevel = 'none',
    canViewNotes = false,
    memberProposition = null,
    latestMemberProposition = null,
    memberPropositionVisible = false,
    memberRdvVisible = false,
    memberRdv = null,
    memberFailedRdv = null,
    userSubscription = null,
    agencyManager = null,
    staffPerformance = null,
    profileAbilities = null,
    profileStats = null,
    validationServices = [],
    validationPacks = [],
}) {
    const { t } = useTranslation();
    const { auth } = usePage().props;
    const { showToast } = useToast();
    // Prospect validation form (same modal as the prospect lists), opened from the header.
    const prospectValidation = useProspectProfileActions({ services: validationServices, matrimonialPacks: validationPacks, auth });

    // Use Number conversion to handle string/number type differences in IDs
    // Also check with string comparison as fallback
    const authUserId = auth?.user?.id;
    const profileUserId = user?.id;
    const isOwnProfile =
        authUserId != null && profileUserId != null && (Number(authUserId) === Number(profileUserId) || String(authUserId) === String(profileUserId));

    const assignedMatchmakerId = auth?.user?.['assigned_matchmaker']?.id;

    // Get user role
    const userRole = user?.roles?.[0]?.name || 'user';

    const roleLabel =
        userRole === 'manager' ? 'Manager' :
        userRole === 'admin' ? 'Admin' :
        userRole === 'matchmaker' ? 'Matchmaker' :
        null;

    const isStaffProfileCard = userRole === 'matchmaker' || userRole === 'manager' || userRole === 'admin';

    const frenchMonthNames = [
        'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
        'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
    ];
    
    // Calculate age from date of birth
    const calculateAge = (dateOfBirth) => {
        if (!dateOfBirth) return null;
        const today = new Date();
        const birthDate = new Date(dateOfBirth);
        let age = today.getFullYear() - birthDate.getFullYear();
        const monthDiff = today.getMonth() - birthDate.getMonth();
        if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
            age--;
        }
        return age;
    };

    const age = calculateAge(profile?.date_naissance);

    // Controller-provided matchmaking data
    const pageProps = usePage().props;
    const profilRecherche = pageProps?.profil_recherche || {};
    const apropos = pageProps?.apropos || {};

    // Countries and cities data for selects
    const [countries, setCountries] = useState([]);
    const [countryCodeToCities, setCountryCodeToCities] = useState({});
    const [loadingCountries, setLoadingCountries] = useState(false);

    // Fetch countries and cities from API
    useEffect(() => {
        let isMounted = true;
        const fetchCountries = async () => {
            try {
                setLoadingCountries(true);
                const response = await axios.get('/locations');
                if (!isMounted) return;
                
                const countriesData = Array.isArray(response.data?.countries) ? response.data.countries : [];
                
                const normalized = countriesData
                    .filter((item) => item?.iso2)
                    .map((item) => ({
                        iso2: item.iso2,
                        iso3: item.iso3,
                        englishName: item.name,
                        frenchName: item.frenchName || item.name,
                        cities: Array.isArray(item.cities) ? item.cities : [],
                    }))
                    .sort((a, b) => a.frenchName.localeCompare(b.frenchName, 'fr'));

                const codeToCities = normalized.reduce((acc, item) => {
                    acc[item.iso2] = item.cities;
                    return acc;
                }, {});

                if (isMounted) {
                    setCountries(normalized);
                    setCountryCodeToCities(codeToCities);
                }
            } catch (err) {
                // Silently fail - we'll show stored values anyway
            } finally {
                if (isMounted) setLoadingCountries(false);
            }
        };
        fetchCountries();
        return () => {
            isMounted = false;
        };
    }, []);

    // Feedback local state
    const [avis, setAvis] = useState('');
    const [commentaire, setCommentaire] = useState('');

    // Photo deletion state
    const viewerRoles = auth?.user?.roles?.map((r) => r.name) || [];
    const viewerIsAdmin = viewerRoles.includes('admin');
    const viewerIsMatchmaker = viewerRoles.includes('matchmaker');
    const viewerIsManager = viewerRoles.includes('manager');
    const viewerIsStaff = viewerIsAdmin || viewerIsMatchmaker || viewerIsManager;
    const viewerRole = auth?.user?.roles?.[0]?.name || 'user';
    const staffCanViewMemberInsights =
        viewerIsMatchmaker || viewerIsAdmin || viewerIsManager;

    const matchmakingUserA = useMemo(
        () =>
            user?.id
                ? {
                      id: user.id,
                      name: user.name,
                      email: user.email,
                      username: user.username,
                      gender: user.gender,
                      profile: profile || null,
                  }
                : { id: 0 },
        [user, profile],
    );

    const [staffMatchmakingRows, setStaffMatchmakingRows] = useState(matchmakingResults || []);
    useEffect(() => {
        setStaffMatchmakingRows(matchmakingResults || []);
    }, [matchmakingResults]);

    const proposeFlow = useMatchmakingProposeRequestFlow(matchmakingUserA, {
        onAfterProposeSuccess: () => router.reload({ only: ['matchmakingResults', 'memberProposition', 'latestMemberProposition', 'memberRdv', 'memberFailedRdv'] }),
        onAfterRequestSuccess: () => router.reload({ only: ['matchmakingResults', 'memberProposition', 'latestMemberProposition', 'memberRdv', 'memberFailedRdv'] }),
    });

    const [profileMmCancellingId, setProfileMmCancellingId] = useState(null);
    const [profileRespondDialog, setProfileRespondDialog] = useState({ open: false, propositionId: null });

    const handleProfileMatchCancel = useCallback(
        async (propositionId) => {
            setProfileMmCancellingId(propositionId);
            try {
                const { data } = await axios.patch(`/staff/propositions/${propositionId}/cancel`);
                const pairToast =
                    data?.pair_was_cancelled ? propositionToastFr.cancelSuccessPaired : propositionToastFr.cancelSuccess;
                showToast(pairToast, undefined, 'success');
                router.reload({ only: ['matchmakingResults', 'memberProposition', 'latestMemberProposition', 'memberRdv', 'memberFailedRdv'] });
            } catch (error) {
                const status = error?.response?.status;
                const backendMsg = error?.response?.data?.message;
                if (status === 403) {
                    showToast(propositionToastFr.cancelUnauthorized, undefined, 'error');
                } else if (status === 422 && backendMsg === propositionToastFr.cancelInvalidState) {
                    showToast(propositionToastFr.cancelInvalidState, undefined, 'warning');
                } else {
                    showToast(propositionToastFr.cancelError, undefined, 'error');
                }
            } finally {
                setProfileMmCancellingId(null);
            }
        },
        [showToast],
    );

    const isEnrichedStaffMatchmaking =
        viewerIsMatchmaker &&
        Array.isArray(staffMatchmakingRows) &&
        staffMatchmakingRows.length > 0 &&
        staffMatchmakingRows[0] &&
        Object.prototype.hasOwnProperty.call(staffMatchmakingRows[0], 'isAssignedToMe');

    const lockedPairCounterpartIdProfile = useMemo(() => {
        if (user?.id == null) {
            return null;
        }
        const refId = Number(user.id);
        const pair = memberProposition?.exists ? memberProposition : memberRdv?.exists ? memberRdv : null;
        if (!pair) {
            return null;
        }
        const r = Number(pair.reference_user_id);
        const c = Number(pair.compatible_user_id);
        return r === refId ? c : r;
    }, [memberProposition, memberRdv, user?.id]);

    const staffMatchmakingDisplayRows = useMemo(() => {
        const rows = staffMatchmakingRows || [];
        const hasLockedPair = Boolean(memberProposition?.exists || memberRdv?.exists);
        if (!hasLockedPair) {
            return rows;
        }
        if (lockedPairCounterpartIdProfile == null) {
            return rows;
        }
        return rows.filter((m) => Number(m.user?.id) === lockedPairCounterpartIdProfile);
    }, [staffMatchmakingRows, memberProposition?.exists, memberRdv?.exists, lockedPairCounterpartIdProfile]);

    // Matchmaking tab: search, agency / matchmaker filters, pages of 6, and the "Filtres de recherche" drawer.
    const profileResultsBrowser = useMatchResultsBrowser(
        staffMatchmakingDisplayRows,
        resultFilterOptions,
        canFilterMatchmaking && user?.id ? `/staff/match/search/${user.id}` : null,
    );
    const profileMatchFilters = useMatchmakingFilters({
        userId: user?.id,
        initialAppliedFilters: matchmakingAppliedFilters,
        onResults: setStaffMatchmakingRows,
    });

    const showStaffActivePairMissingInList = Boolean(
        (memberProposition?.exists || memberRdv?.exists) &&
            isEnrichedStaffMatchmaking &&
            (staffMatchmakingRows || []).length > 0 &&
            staffMatchmakingDisplayRows.length === 0,
    );

    const staffLockedPairCounterpartName = useMemo(() => {
        if (lockedPairCounterpartIdProfile == null) {
            return null;
        }
        const rows = staffMatchmakingRows || [];
        const row = rows.find((r) => Number(r.user?.id) === lockedPairCounterpartIdProfile);
        const name = row?.user?.name?.trim();
        return name || null;
    }, [staffMatchmakingRows, lockedPairCounterpartIdProfile]);

    const [managePropositionModalOpen, setManagePropositionModalOpen] = useState(false);
    const [manageModalCancelConfirm, setManageModalCancelConfirm] = useState(false);
    const [manageModalCancelling, setManageModalCancelling] = useState(false);
    const [cancelMatchDialogOpen, setCancelMatchDialogOpen] = useState(false);
    const [cancelMatchLoading, setCancelMatchLoading] = useState(false);
    const [restoreMatchDialogOpen, setRestoreMatchDialogOpen] = useState(false);
    const [restoreMatchLoading, setRestoreMatchLoading] = useState(false);

    useEffect(() => {
        if (!managePropositionModalOpen) {
            setManageModalCancelConfirm(false);
        }
    }, [managePropositionModalOpen]);

    const handleManageModalCancelProposition = useCallback(async () => {
        const pid = memberProposition?.proposition_id;
        if (!pid) return;
        if (!manageModalCancelConfirm) {
            setManageModalCancelConfirm(true);
            return;
        }
        setManageModalCancelling(true);
        try {
            const { data } = await axios.patch(`/staff/propositions/${pid}/cancel`);
            const pairToast =
                data?.pair_was_cancelled ? propositionToastFr.cancelSuccessPaired : propositionToastFr.cancelSuccess;
            showToast(pairToast, undefined, 'success');
            setManagePropositionModalOpen(false);
            setManageModalCancelConfirm(false);
            router.reload({ only: ['matchmakingResults', 'memberProposition', 'latestMemberProposition', 'memberRdv', 'memberFailedRdv'] });
        } catch (error) {
            const status = error?.response?.status;
            const backendMsg = error?.response?.data?.message;
            if (status === 403) {
                showToast(propositionToastFr.cancelUnauthorized, undefined, 'error');
            } else if (status === 422 && backendMsg === propositionToastFr.cancelInvalidState) {
                showToast(propositionToastFr.cancelInvalidState, undefined, 'warning');
            } else {
                showToast(propositionToastFr.cancelError, undefined, 'error');
            }
        } finally {
            setManageModalCancelling(false);
        }
    }, [memberProposition?.proposition_id, manageModalCancelConfirm, showToast]);

    const handleCancelMatch = useCallback(async () => {
        if (!memberRdv?.rdv_id) return;

        setCancelMatchLoading(true);
        try {
            await axios.patch(`/staff/rdv/${memberRdv.rdv_id}/status`, { status: 'echec' });
            setCancelMatchDialogOpen(false);
            showToast(rdvToastFr.cancelMatchSuccess, undefined, 'success');
            router.reload({ only: ['matchmakingResults', 'memberProposition', 'latestMemberProposition', 'memberRdv', 'memberFailedRdv'] });
        } catch (err) {
            const status = err?.response?.status;
            if (status === 403) {
                showToast(rdvToastFr.cancelMatchUnauthorized, undefined, 'error');
            } else {
                const msg = err?.response?.data?.message || rdvToastFr.cancelMatchError;
                showToast(msg, undefined, 'error');
            }
        } finally {
            setCancelMatchLoading(false);
        }
    }, [memberRdv?.rdv_id, showToast]);

    const handleRestoreMatch = useCallback(async () => {
        if (!memberFailedRdv?.rdv_id) return;

        setRestoreMatchLoading(true);
        try {
            await axios.patch(`/staff/rdv/${memberFailedRdv.rdv_id}/status`, { status: 'reussi' });
            setRestoreMatchDialogOpen(false);
            showToast(rdvToastFr.restoreMatchSuccess, undefined, 'success');
            router.reload({
                only: ['matchmakingResults', 'memberProposition', 'latestMemberProposition', 'memberRdv', 'memberFailedRdv'],
            });
        } catch (err) {
            const status = err?.response?.status;
            if (status === 403) {
                showToast(rdvToastFr.restoreMatchUnauthorized, undefined, 'error');
            } else {
                const msg = err?.response?.data?.message || rdvToastFr.restoreMatchError;
                showToast(msg, undefined, 'error');
            }
        } finally {
            setRestoreMatchLoading(false);
        }
    }, [memberFailedRdv?.rdv_id, showToast]);

    // Helper function to check if matchmaker belongs to manager's agency
    const isMatchmakerFromManagerAgency = () => {
        if (!user?.assigned_matchmaker_id || !auth?.user?.agency_id) {
            return false;
        }
        // Handle both naming conventions (camelCase and snake_case)
        const matchmaker = user?.assignedMatchmaker || user?.assigned_matchmaker;
        if (!matchmaker || !matchmaker.agency_id) {
            return false;
        }
        // Ensure type-safe comparison (convert both to numbers or strings)
        const matchmakerAgencyId = Number(matchmaker.agency_id);
        const managerAgencyId = Number(auth.user.agency_id);
        // Check for NaN (in case of null/undefined conversion)
        if (isNaN(matchmakerAgencyId) || isNaN(managerAgencyId)) {
            return false;
        }
        return matchmakerAgencyId === managerAgencyId;
    };

    const canManage =
        viewerIsAdmin ||
        (viewerIsMatchmaker && user?.assigned_matchmaker_id === auth?.user?.id) ||
        (viewerIsManager &&
            (user?.validated_by_manager_id === auth?.user?.id ||
                // Manager can view if prospect was validated by a matchmaker from their agency
                isMatchmakerFromManagerAgency()));

    // Write permissions: admin, assigned matchmaker, or manager who validated the prospect
    const isAssignedToViewer =
        user?.assigned_matchmaker_id != null &&
        (Number(user?.assigned_matchmaker_id) === Number(auth?.user?.id) ||
         String(user?.assigned_matchmaker_id) === String(auth?.user?.id));

    const canWrite =
        viewerIsAdmin ||
        ((viewerIsMatchmaker || viewerIsManager) && isAssignedToViewer) ||
        (viewerIsManager && user?.validated_by_manager_id === auth?.user?.id);

    // Any staff can activate a deactivated member/client account
    const canActivateAccount =
        userRole === 'user' &&
        viewerIsStaff &&
        user?.profile?.account_status === 'desactivated';

    // Any staff can reactivate a rejected prospect (mirrors server accept rule)
    const canReactivateRejectedProspect =
        userRole === 'user' &&
        viewerIsStaff &&
        user?.status === 'prospect' &&
        Boolean(user?.rejection_reason);

    const canCancelMatch =
        memberRdv?.exists &&
        memberRdv?.status === 'reussi' &&
        (viewerIsAdmin ||
            Number(memberRdv?.matchmaker_id) === Number(auth?.user?.id));

    const canRestoreMatch =
        memberFailedRdv?.exists &&
        (viewerIsAdmin ||
            Number(memberFailedRdv?.matchmaker_id) === Number(auth?.user?.id));

    // Evaluation permissions come from backend access level only.
    const normalizedEvaluationAccess = evaluationAccessLevel || 'none';
    const canManageEvaluation = normalizedEvaluationAccess === 'write';
    const canViewEvaluation = normalizedEvaluationAccess === 'read' || normalizedEvaluationAccess === 'write';

    // Visibility for photos: user themselves, assigned matchmaker, or manager of their agency
    const canViewPhotos =
        isOwnProfile ||
        viewerIsAdmin ||
        (viewerIsMatchmaker && user?.assigned_matchmaker_id === auth?.user?.id) ||
        (viewerIsManager && user?.agency_id && user?.agency_id === auth?.user?.agency_id);

    // Can delete photos: user can delete their own, matchmaker can delete assigned user's photos
    const canDeletePhotos =
        isOwnProfile ||
        (viewerIsMatchmaker && user?.assigned_matchmaker_id === auth?.user?.id) ||
        viewerIsAdmin;

    // Photo deletion state
    const [photoToDelete, setPhotoToDelete] = useState(null);

    // Handle photo deletion
    const handleDeletePhoto = (photoId) => {
        const photo = photos.find(p => p.id === photoId);
        setPhotoToDelete(photo);
    };

    const confirmDeletePhoto = () => {
        if (photoToDelete) {
            router.delete(`/photos/${photoToDelete.id}`, {
                preserveScroll: true,
                onSuccess: () => {
                    setPhotoToDelete(null);
                },
            });
        }
    };

    // Notes form
    const [newNote, setNewNote] = useState('');
    const [contactType, setContactType] = useState('');
    const [isNoteModalOpen, setIsNoteModalOpen] = useState(false);

    const addNote = (e) => {
        e.preventDefault();
        if (!newNote.trim()) return;
        router.post(
            `/users/${user.id}/notes`,
            {
                content: newNote,
                contact_type: contactType || null,
            },
            {
                onSuccess: () => {
                    setNewNote('');
                    setContactType('');
                    setIsNoteModalOpen(false);
                },
            },
        );
    };

    // Evaluation form state
    const [evaluation, setEvaluation] = useState({
        status: matchmakerEvaluation?.status || user?.status || '',
        appearance: matchmakerEvaluation?.appearance || '',
        communication: matchmakerEvaluation?.communication || '',
        seriousness: matchmakerEvaluation?.seriousness || '',
        emotional_psychological: matchmakerEvaluation?.emotional_psychological || '',
        values_principles: matchmakerEvaluation?.values_principles || '',
        social_compatibility: matchmakerEvaluation?.social_compatibility || '',
        qualities: matchmakerEvaluation?.qualities || '',
        defects: matchmakerEvaluation?.defects || '',
        recommendation: matchmakerEvaluation?.recommendation || '',
        remarks: matchmakerEvaluation?.remarks || '',
        feedback_behavior: matchmakerEvaluation?.feedback_behavior || '',
        feedback_partner_impression: matchmakerEvaluation?.feedback_partner_impression || '',
        feedback_pos_neg: matchmakerEvaluation?.feedback_pos_neg || '',
    });

    const saveEvaluation = (e) => {
        e.preventDefault();
        router.post(`/users/${user.id}/evaluation`, evaluation);
    };

    // Transfer handlers
    const handleTransferClick = async () => {
        setSelectedMatchmakerId('');
        setTransferReason('');
        setLoadingMatchmakers(true);
        setTransferDialogOpen(true);
        
        try {
            const response = await fetch('/staff/matchmakers-for-transfer');
            const data = await response.json();
            setMatchmakers(data);
        } catch (error) {
            console.error('Error fetching matchmakers:', error);
        } finally {
            setLoadingMatchmakers(false);
        }
    };

    const handleTransferSubmit = () => {
        if (!selectedMatchmakerId) {
            return;
        }
        
        setTransferring(true);
        router.post('/staff/transfer-requests', {
            user_id: user.id,
            to_matchmaker_id: selectedMatchmakerId,
            reason: transferReason,
        }, {
            onSuccess: () => {
                setTransferDialogOpen(false);
                setSelectedMatchmakerId('');
                setTransferReason('');
                setTransferring(false);
                router.reload();
            },
            onError: () => {
                setTransferring(false);
            }
        });
    };

    // Helper function to get step
    const getStep = () => {
        return user?.profile?.matrimonial_pack?.name || 
               (user?.profile?.service_id ? 'Service' : null) || 
               'N/A';
    };

    // Helper function to get status info (fallback when no pack)
    const getStatusInfo = (userStatus) => {
        switch (userStatus) {
            case 'member':
                return { label: 'Member', className: 'bg-blue-500 text-white' };
            case 'client':
                return { label: 'Client', className: 'bg-green-500 text-white' };
            case 'client_expire':
                return { label: 'Client Expiré', className: 'bg-orange-500 text-white' };
            default:
                return { label: userStatus || 'Unknown', className: 'bg-gray-500 text-white' };
        }
    };

    // Pack-based badge style (same as dashboard): Bronze/Silver/Gold/Diamond
    function getPackBadgeStyle(packName, status) {
        const prefix = status === 'client' ? 'Client' : 'Member';
        const name = packName || '';
        if (name === 'Pack Bronze') {
            return { label: `${prefix} Bronze`, className: 'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold shadow-sm bg-gradient-to-b from-amber-700 to-amber-900 text-amber-50' };
        }
        if (name === 'Pack Silver') {
            return { label: `${prefix} Silver`, className: 'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold shadow-md bg-gradient-to-b from-gray-300 to-gray-500 text-gray-800' };
        }
        if (name === 'Pack Gold') {
            return { label: `${prefix} Gold`, className: 'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold shadow-sm bg-gradient-to-b from-amber-400 via-amber-500 to-amber-700 text-amber-950', icon: Star };
        }
        if (name === 'Pack Diamond') {
            return { label: `${prefix} Diamond`, className: 'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold shadow-sm bg-gradient-to-b from-gray-600 via-gray-700 to-gray-900 text-white ring-1 ring-white/20' };
        }
        return { label: prefix, className: 'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold bg-muted text-muted-foreground' };
    }

    // Status badge: pack style when user has a pack, else getStatusInfo
    const getStatusBadgeInfo = () => {
        const packName = user?.profile?.matrimonial_pack?.name ?? user?.profile?.matrimonialPack?.name ?? subscriptions?.[0]?.matrimonial_pack?.name ?? userSubscription?.matrimonial_pack?.name ?? userSubscription?.matrimonialPack?.name;
        const statusForPrefix = user?.status === 'client_expire' ? 'client' : user?.status;
        if ((staffCanViewMemberInsights || isOwnProfile) && packName) {
            return getPackBadgeStyle(packName, statusForPrefix);
        }
        return getStatusInfo(user?.status);
    };

    const resolvedAgencyName =
        agency?.name || user?.agency?.name || user?.assignedMatchmaker?.agency?.name || user?.assigned_matchmaker?.agency?.name;

    const getHeardAboutUsLabel = (value) => {
        if (!value) return null;
        const labels = {
            recommande: t('profile.heardAboutUsRecommended'),
            passage: t('profile.heardAboutUsPassage'),
            online_ads: t('profile.heardAboutUsOnlineAds'),
            google_search: t('profile.heardAboutUsGoogleSearch'),
            youtube_video: t('profile.heardAboutUsYouTubeVideo'),
            facebook_post: t('profile.heardAboutUsFacebookPost'),
            instagram_post: t('profile.heardAboutUsInstagramPost'),
            tiktok_video: t('profile.heardAboutUsTikTokVideo'),
            collaboration: t('profile.heardAboutUsCollaboration'),
            phone_call: t('profile.heardAboutUsPhoneCall'),
            pub: t('profile.heardAboutUsPub'),
            commercial_terrain: t('profile.heardAboutUsCommercialTerrain'),
        };
        return labels[value] ?? value;
    };

    // Handle profile picture upload for matchmakers
    const handleProfilePictureUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        if (!file.type.startsWith('image/')) {
            showToast(t('profile.invalidImageType', { defaultValue: 'Please select a valid image file.' }), undefined, 'error');
            return;
        }

        if (file.size > 2 * 1024 * 1024) {
            showToast(t('profile.imageTooLarge', { defaultValue: 'Image size must be less than 2MB.' }), undefined, 'error');
            return;
        }

        const formData = new FormData();
        formData.append('profile_picture', file);
        formData.append('user_id', user.id);
        formData.append('from_matchmaker', '1');

        router.post('/staff/users/upload-profile-picture', formData, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                router.reload({ only: ['user', 'profile'] });
            },
            onError: (errors) => {
                if (errors.profile_picture) {
                    showToast(t('profile.uploadError', { defaultValue: 'Error' }), errors.profile_picture, 'error');
                } else {
                    showToast(t('profile.uploadError', { defaultValue: 'An error occurred while uploading the profile picture.' }), undefined, 'error');
                }
            },
        });
    };

    // Handle cover picture upload for matchmakers
    const handleCoverPictureUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        if (!file.type.startsWith('image/')) {
            showToast(t('profile.invalidImageType', { defaultValue: 'Please select a valid image file.' }), undefined, 'error');
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            showToast(t('profile.imageTooLarge', { defaultValue: 'Image size must be less than 5MB.' }), undefined, 'error');
            return;
        }

        const formData = new FormData();
        formData.append('banner_image', file);
        formData.append('user_id', user.id);
        formData.append('from_matchmaker', '1');

        router.post('/staff/users/upload-cover-picture', formData, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                router.reload({ only: ['user', 'profile'] });
            },
            onError: (errors) => {
                if (errors.banner_image) {
                    showToast(t('profile.uploadError', { defaultValue: 'Error' }), errors.banner_image, 'error');
                } else {
                    showToast(t('profile.uploadError', { defaultValue: 'An error occurred while uploading the cover picture.' }), undefined, 'error');
                }
            },
        });
    };

    // Handle activate account
    const handleActivateAccount = () => {
        if (!statusReason.trim()) {
            return;
        }

        router.post(`/staff/users/${user.id}/activate`, {
            reason: statusReason,
        }, {
            onSuccess: () => {
                setActivateDialogOpen(false);
                setStatusReason('');
                router.reload();
            },
        });
    };

    // Handle reactivate rejected prospect
    const handleReactivateProspect = () => {
        if (!statusReason.trim()) {
            return;
        }

        router.post(`/staff/prospects/${user.id}/accept`, {
            acceptance_reason: statusReason,
        }, {
            onSuccess: () => {
                setReactivateProspectDialogOpen(false);
                setStatusReason('');
                router.reload();
            },
        });
    };

    // Handle deactivate account
    const handleDeactivateAccount = () => {
        if (!statusReason.trim()) {
            return;
        }

        router.post(`/staff/users/${user.id}/deactivate`, {
            reason: statusReason,
        }, {
            onSuccess: () => {
                setDeactivateDialogOpen(false);
                setStatusReason('');
                router.reload();
            },
        });
    };

    // Get profile picture
    const getProfilePicture = () => {
        if (userRole === 'user' && user?.profile?.profile_picture_path) {
            return `/storage/${user.profile.profile_picture_path}`;
        } else if (user?.profile_picture) {
            return `/storage/${user.profile_picture}`;
        }
        return null;
    };

    const profilePictureSrc = getProfilePicture();

    // Get banner image
    const getBannerImage = () => {
        if (userRole === 'user' && user?.profile?.banner_image_path) {
            return `/storage/${user.profile.banner_image_path}`;
        } else if (user?.banner_image_path) {
            return `/storage/${user.banner_image_path}`;
        }
        return null;
    };

    const bannerImageSrc = getBannerImage();
    const [bannerImageOverride, setBannerImageOverride] = useState(undefined);
    const [bannerImageError, setBannerImageError] = useState(false);
    const [bannerDeleteOpen, setBannerDeleteOpen] = useState(false);
    const effectiveBannerImageSrc = bannerImageOverride !== undefined ? bannerImageOverride : bannerImageSrc;

    useEffect(() => {
        setBannerImageError(false);
    }, [effectiveBannerImageSrc]);

    // Handle banner image upload
    const handleBannerUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        // Validate file type
        if (!file.type.startsWith('image/')) {
            showToast(t('profile.invalidImageType', { defaultValue: 'Please select a valid image file.' }), undefined, 'error');
            return;
        }

        // Validate file size (max 5MB)
        if (file.size > 5 * 1024 * 1024) {
            showToast(t('profile.imageTooLarge', { defaultValue: 'Image size must be less than 5MB.' }), undefined, 'error');
            return;
        }

        const formData = new FormData();
        formData.append('banner_image', file);
        formData.append('from_profile_page', '1'); // Flag to indicate we're coming from profile page

        router.post('/settings/profile', formData, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                // Reload the current page to show the new banner
                setBannerImageOverride(URL.createObjectURL(file));
                setBannerImageError(false);
                router.reload({ only: ['user', 'profile'] });
            },
            onError: (errors) => {
                if (errors.banner_image) {
                    showToast(t('profile.uploadError', { defaultValue: 'Error' }), errors.banner_image, 'error');
                } else {
                    showToast(t('profile.uploadError', { defaultValue: 'An error occurred while uploading the banner image.' }), undefined, 'error');
                }
            },
        });
    };

    // Handle banner image deletion
    const handleBannerDelete = () => {
        const formData = new FormData();
        formData.append('delete_banner', '1'); // Flag to indicate deletion
        formData.append('from_profile_page', '1'); // Flag to indicate we're coming from profile page

        router.post('/settings/profile', formData, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setBannerDeleteOpen(false);
                setBannerImageOverride(null);
                setBannerImageError(false);
                router.reload({ only: ['user', 'profile'] });
            },
            onError: (errors) => {
                showToast(t('profile.deleteError', { defaultValue: 'An error occurred while deleting the banner image.' }), undefined, 'error');
            },
        });
    };

    // Get skills/expertise tags (for matchmakers or based on profile data)
    const getExpertiseTags = () => {
        if (userRole === 'matchmaker') {
            return ['Capital Raising', 'Marketing & Sales', 'Consulting', 'Asset Management', 'Business Development'];
        }
        // For users, use actual profile data
        const tags = [];
        if (user?.profile?.secteur) tags.push(user.profile.secteur);
        if (user?.profile?.situation_professionnelle) tags.push(user.profile.situation_professionnelle);
        if (user?.profile?.niveau_etudes) tags.push(user.profile.niveau_etudes);
        if (user?.profile?.religion) tags.push(user.profile.religion);
        if (user?.profile?.origine) tags.push(user.profile.origine);
        return tags.slice(0, 5);
    };

    const expertiseTags = getExpertiseTags();

    // Get skills tags from profile data
    // const getSkillsTags = () => {
    //     const skills = [];
    //     if (user?.profile?.sport && user.profile.sport !== 'non') skills.push('Sports');
    //     if (user?.profile?.motorise === 'oui') skills.push('Motorized');
    //     if (user?.profile?.loisirs) {
    //         const hobbies = user.profile.loisirs.split(',').slice(0, 3);
    //         skills.push(...hobbies.map((h) => h.trim()));
    //     }
    //     // Default skills if none available
    //     if (skills.length === 0) {
    //         return ['Communication', 'Interpersonal Skills', 'Team work'];
    //     }
    //     return skills.slice(0, 5);
    // };

    // const skillsTags = getSkillsTags();

    // Get motivation tags from profile data
    const getMotivationTags = () => {
        const motivations = [];
        if (user?.profile?.apropos_description) {
            // Extract keywords or use default
            motivations.push('Helping others', 'Impact', 'Learning');
        }
        if (motivations.length === 0) {
            return ['Completing a task', 'Helping others', 'Impact', 'Learning'];
        }
        return motivations;
    };

    const motivationTags = getMotivationTags();

    // Active tab state - set default based on role
    const [activeTab, setActiveTab] = useState(() => {
        const role = user?.roles?.[0]?.name || 'user';
        return role === 'user' ? 'personal' : 'info';
    });

    // Active matchmaker action tab state (for matchmakers viewing user profiles)
    const [activeMatchmakerTab, setActiveMatchmakerTab] = useState('photos');
    const [requestPropositionOpen, setRequestPropositionOpen] = useState(false);
    const [acceptedProposeLink, setAcceptedProposeLink] = useState(null);
    const [respondRequestLink, setRespondRequestLink] = useState(null);
    const [createRdvOpen, setCreateRdvOpen] = useState(false);

    // Transfer dialog state
    const [transferDialogOpen, setTransferDialogOpen] = useState(false);
    const [matchmakers, setMatchmakers] = useState([]);
    const [selectedMatchmakerId, setSelectedMatchmakerId] = useState('');
    const [transferReason, setTransferReason] = useState('');
    const [loadingMatchmakers, setLoadingMatchmakers] = useState(false);
    const [transferring, setTransferring] = useState(false);

    // Activate/Deactivate dialog state
    const [activateDialogOpen, setActivateDialogOpen] = useState(false);
    const [deactivateDialogOpen, setDeactivateDialogOpen] = useState(false);
    const [reactivateProspectDialogOpen, setReactivateProspectDialogOpen] = useState(false);
    const [statusReason, setStatusReason] = useState('');
    const [resendCredentialsOpen, setResendCredentialsOpen] = useState(false);
    const [resendingCredentials, setResendingCredentials] = useState(false);
    const [credentialsEmailError, setCredentialsEmailError] = useState(null);

    const confirmResendCredentials = () => {
        if (resendingCredentials) return;
        setResendingCredentials(true);
        router.post(`/staff/prospects/${user.id}/resend-credentials`, {}, {
            preserveScroll: true,
            onSuccess: (page) => {
                setResendCredentialsOpen(false);
                showToast('Identifiants envoyés', page.props.flash?.credentials_sent || undefined, 'success');
            },
            onError: (errors) => {
                setResendCredentialsOpen(false);
                setCredentialsEmailError(errors.credentials || "Les identifiants n'ont pas pu être envoyés.");
            },
            onFinish: () => setResendingCredentials(false),
        });
    };

    // Actions from the staff profile header. Each one reuses the flow the old "Actions du membre" card used.
    const handleHeaderAction = (key, payload = null) => {
        switch (key) {
            case 'proposerDemande':
                if (payload) setAcceptedProposeLink(payload);
                break;
            case 'repondreDemande':
                if (payload) setRespondRequestLink(payload);
                break;
            case 'ouvrirOnglet':
                // Stats cards: open the matching profile tab, or the activity history page.
                if (payload === 'historique') {
                    router.visit(`/staff/prospects/${user.id}/activity`);
                } else if (payload) {
                    setActiveMatchmakerTab(payload);
                    document.getElementById('staff-profile-tabs')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
                break;
            case 'creerRdv':
                if (profileAbilities?.rdv_creation) setCreateRdvOpen(true);
                break;
            case 'repondreProposition':
                if (profileAbilities?.pending_proposition_id) {
                    setProfileRespondDialog({ open: true, propositionId: profileAbilities.pending_proposition_id });
                }
                break;
            case 'reactiver':
                setStatusReason('');
                setReactivateProspectDialogOpen(true);
                break;
            case 'activer':
                setStatusReason('');
                setActivateDialogOpen(true);
                break;
            case 'desactiver':
                setStatusReason('');
                setDeactivateDialogOpen(true);
                break;
            case 'transferer':
                handleTransferClick();
                break;
            case 'rappeler':
                router.post(`/staff/prospects/${user.id}/rappeler`, {}, {
                    onSuccess: () => router.reload(),
                });
                break;
            case 'creerFacture':
                router.visit(`/staff/prospects/${user.id}/subscription`);
                break;
            case 'marquerClient':
                router.post('/staff/mark-as-client', { user_id: user.id });
                break;
            case 'modifier':
            case 'completerProfil':
                router.visit(`/staff/prospects/${user.id}/profile/edit`);
                break;
            case 'validerProspect':
                prospectValidation.handleValidateClick({ ...user, profile });
                break;
            case 'historique':
                router.visit(`/staff/prospects/${user.id}/activity`);
                break;
            case 'renvoyerIdentifiants':
                setResendCredentialsOpen(true);
                break;
            case 'demander':
                setRequestPropositionOpen(true);
                break;
            case 'proposer':
                if (isStaffViewingUserWithActions) {
                    setActiveMatchmakerTab('matchmaking');
                } else {
                    router.visit(`/staff/match/results/${user.id}`);
                }
                break;
            default:
                break;
        }
    };

    // Check if current staff can see user action tabs (icon bar + tab content)
    // - Admin viewing any member profile
    // - Assigned matchmaker viewing their assigned user
    // - Manager viewing a user assigned to them OR validated by them
    // - Any staff viewing a deactivated account (activate) or rejected prospect (reactivate)
    const isStaffViewingUserWithActions =
        userRole === 'user' &&
        (
            viewerIsAdmin ||
            canActivateAccount ||
            canReactivateRejectedProspect ||
            // Assigned matchmaker
            (viewerIsMatchmaker &&
             user?.assigned_matchmaker_id != null &&
             (Number(user?.assigned_matchmaker_id) === Number(auth?.user?.id) ||
              String(user?.assigned_matchmaker_id) === String(auth?.user?.id)))
            ||
            // Manager: user assigned directly to them OR validated by them
            (viewerIsManager &&
             (
                 (user?.assigned_matchmaker_id != null &&
                  (Number(user?.assigned_matchmaker_id) === Number(auth?.user?.id) ||
                   String(user?.assigned_matchmaker_id) === String(auth?.user?.id)))
                 ||
                 user?.validated_by_manager_id === auth?.user?.id
             ))
        );

    // True when the viewer should see the full
    // profile card (same as the user sees).
    // Applies to: the user themselves, their
    // assigned matchmaker/manager, agency manager, and admin.
    const canSeeFullProfileCard =
        isOwnProfile ||
        viewerIsAdmin ||
        isStaffViewingUserWithActions ||
        (viewerIsManager && isMatchmakerFromManagerAgency());

    const canSeeMemberPhone = canSeeFullProfileCard;

    const viewerIsManagerOfSubjectAgency =
        viewerIsManager &&
        auth?.user?.agency_id &&
        user?.agency_id &&
        auth.user.agency_id === user.agency_id;

    const canSeePerformance =
        staffPerformance !== null && (
            viewerIsAdmin ||
            isOwnProfile ||
            viewerIsManagerOfSubjectAgency
        );

    const tabActiveClassName = 'rounded-none px-4 py-3 data-[state=active]:border-b-2 data-[state=active]:border-[#890505] data-[state=active]:text-[#890505]';

    const staffTabTriggerClassName =
        'inline-flex items-center rounded-none border-b-[3px] border-transparent bg-transparent px-6 py-3.5 text-sm font-medium text-gray-400 shadow-none transition-colors hover:text-gray-700 data-[state=active]:border-[#890505] data-[state=active]:bg-transparent data-[state=active]:font-semibold data-[state=active]:text-[#890505] data-[state=active]:shadow-none';

    const formatStaffVentes = (value) =>
        value >= 1000 ? `${Math.round(value / 1000)}k MAD` : `${value} MAD`;

    const formatStaffVentesTarget = (value) =>
        value >= 1000 ? `${Math.round(value / 1000)}k MAD` : `${value} MAD`;

    const getStaffProgressDisplay = (realized, target) => {
        if (target == null || target <= 0) return null;
        const percent = (realized / target) * 100;
        const rounded = Math.round(percent);
        const exceeded = percent > 100;

        return {
            percent,
            rounded,
            exceeded,
            barWidth: Math.min(percent, 100),
            goalMet: exceeded || percent >= 100,
        };
    };

    const StaffContactField = ({ icon: Icon, label, children, valueClassName = 'text-gray-900' }) => (
        <div className="flex gap-3">
            <Icon className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" strokeWidth={1.75} aria-hidden />
            <div className="min-w-0 flex-1">
                <div className="text-xs font-normal text-gray-500">{label}</div>
                <div className={`truncate text-sm font-semibold ${valueClassName}`}>{children}</div>
            </div>
        </div>
    );

    const StaffPerformanceMetricTile = ({
        icon: Icon,
        value,
        target,
        label,
        formatValue = (v) => String(v ?? 0),
        formatTarget = (t) => String(t),
        theme,
    }) => {
        const hasTarget = target != null && target > 0;
        const display = hasTarget ? getStaffProgressDisplay(value, target) : null;
        const statusText = hasTarget ? `sur ${formatTarget(target)} visé` : 'Aucun objectif défini';

        return (
            <div className={`relative flex min-h-[10.5rem] flex-col rounded-xl p-4 ${theme.bg}`}>
                <div className="mb-3 flex items-start justify-between">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white shadow-sm">
                        <Icon className={`h-4 w-4 ${theme.accentText}`} strokeWidth={2} aria-hidden />
                    </div>
                    {display?.goalMet && (
                        <div
                            className="flex h-5 w-5 items-center justify-center rounded-full bg-green-500 shadow-sm"
                            aria-label="Objectif atteint"
                        >
                            <Check className="h-3 w-3 text-white" strokeWidth={3} aria-hidden />
                        </div>
                    )}
                </div>

                <div className={`text-3xl font-bold leading-none tabular-nums ${theme.accentText}`}>
                    {formatValue(value ?? 0)}
                </div>

                <div className="mt-1.5 text-xs text-gray-500">{statusText}</div>

                <div className="mt-auto pt-3 text-sm font-semibold text-gray-900">{label}</div>

                {display && hasTarget && (
                    <div className="mt-2 flex items-center gap-2">
                        <div
                            className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/70"
                            role="progressbar"
                            aria-valuenow={Math.round(display.barWidth)}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-label={`${label} : ${display.rounded}%`}
                        >
                            <div
                                className="h-full rounded-full bg-green-500"
                                style={{ width: `${display.barWidth}%` }}
                            />
                        </div>
                        <span className="shrink-0 text-xs font-bold text-green-600">{display.rounded}%</span>
                    </div>
                )}
            </div>
        );
    };

    const staffPerformanceSubtitle = [
        staffPerformance ? `${frenchMonthNames[staffPerformance.month - 1]} ${staffPerformance.year}` : null,
        user?.name,
        [roleLabel, user?.agency?.name].filter(Boolean).join(', '),
    ]
        .filter(Boolean)
        .join(' · ');

    return (
        <AppLayout>
            <Head title={`${user?.name} - ${t('common.profile')}`}>
                <style>{`
                    input[type="checkbox"] {
                        -webkit-appearance: none;
                        -moz-appearance: none;
                        appearance: none;
                        width: 1rem;
                        height: 1rem;
                        border: 1px solid #d1d5db;
                        border-radius: 0.25rem;
                        background-color: white;
                        cursor: default;
                        position: relative;
                    }
                    input[type="checkbox"]:checked {
                        background-color: #16a34a !important;
                        border-color: #16a34a !important;
                    }
                    input[type="checkbox"]:checked:disabled {
                        background-color: #16a34a !important;
                        border-color: #16a34a !important;
                        opacity: 1 !important;
                    }
                    input[type="checkbox"]:checked::after {
                        content: "";
                        position: absolute;
                        left: 3px;
                        top: 0px;
                        width: 4px;
                        height: 8px;
                        border: solid white;
                        border-width: 0 2px 2px 0;
                        transform: rotate(45deg);
                    }
                `}</style>
            </Head>
            <div className="min-h-screen bg-gray-50">
                {/* Banner Image Section */}
                <div className="relative h-64 w-full overflow-hidden bg-gradient-to-r from-[#890505] to-[#6d0404] md:h-80">
                    {effectiveBannerImageSrc && !bannerImageError ? (
                        <img
                            src={effectiveBannerImageSrc}
                            alt={`${user?.name} banner`}
                            className="h-full w-full object-cover"
                            onError={() => setBannerImageError(true)}
                        />
                    ) : (
                        <div className="h-full w-full bg-gradient-to-r from-[#890505] to-[#6d0404]" />
                    )}
                    {(isOwnProfile || (isStaffViewingUserWithActions && canWrite)) && (
                        <div className="absolute top-4 right-4 z-20 flex gap-2">
                            <label htmlFor="banner-upload-input" className="cursor-pointer">
                                <input 
                                    type="file" 
                                    accept="image/*" 
                                    onChange={isOwnProfile ? handleBannerUpload : handleCoverPictureUpload} 
                                    className="hidden" 
                                    id="banner-upload-input" 
                                />
                                <Button
                                    type="button"
                                    variant="secondary"
                                    size="sm"
                                    className="border border-gray-200 bg-white text-gray-700 shadow-lg hover:bg-gray-50"
                                    onClick={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        document.getElementById('banner-upload-input')?.click();
                                    }}
                                >
                                    <Camera className="mr-2 h-4 w-4" />
                                    {effectiveBannerImageSrc
                                        ? t('profile.changeBanner', { defaultValue: 'Change' })
                                        : t('profile.uploadBanner', { defaultValue: 'Upload' })}
                                </Button>
                            </label>
                            {effectiveBannerImageSrc && (
                                <Button
                                    type="button"
                                    variant="destructive"
                                    size="sm"
                                    className="border border-gray-200 bg-white text-red-600 shadow-lg hover:bg-gray-50"
                                    onClick={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        setBannerDeleteOpen(true);
                                    }}
                                >
                                    <X className="mr-2 h-4 w-4" />
                                    {t('profile.removeBanner', { defaultValue: 'Remove' })}
                                </Button>
                            )}
                        </div>
                    )}
                </div>

                <div className="mx-auto max-w-7xl px-4 py-6">
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                        {/* Left Sidebar - Profile Card */}
                        <div className="lg:col-span-3">
                            <Card className="sticky top-6 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-md">
                                {/* Staff profile card (matchmaker / manager / admin) */}
                                {isStaffProfileCard ? (
                                <CardContent className="relative bg-gray-50 p-0 pt-1.5">
                                    <div className="absolute left-0 right-0 top-0 h-1.5 bg-[#8B2635]" aria-hidden />
                                    <div className="p-6 pt-6">
                                        <div className="mb-4 flex justify-center">
                                            <div className="relative">
                                                <div className="h-32 w-32 overflow-hidden rounded-full border-2 border-white shadow-md">
                                                    {profilePictureSrc ? (
                                                        <img src={profilePictureSrc} alt={user?.name} className="h-full w-full object-cover" />
                                                    ) : (
                                                        <div className="flex h-full w-full items-center justify-center bg-gray-200">
                                                            <span className="text-4xl font-bold text-gray-600">{user?.name?.charAt(0)}</span>
                                                        </div>
                                                    )}
                                                </div>
                                                {isOwnProfile && (
                                                    <label className="absolute -right-2 -bottom-2 cursor-pointer">
                                                        <input
                                                            type="file"
                                                            accept="image/*"
                                                            id="profile-picture-upload-matchmaker"
                                                            onChange={(e) => {
                                                                const file = e.target.files[0];
                                                                if (!file) return;
                                                                if (!file.type.startsWith('image/')) {
                                                                    showToast(t('profile.invalidImageType', { defaultValue: 'Please select a valid image file.' }), undefined, 'error');
                                                                    return;
                                                                }
                                                                if (file.size > 2 * 1024 * 1024) {
                                                                    showToast(t('profile.imageTooLarge', { defaultValue: 'Image size must be less than 2MB.' }), undefined, 'error');
                                                                    return;
                                                                }
                                                                const formData = new FormData();
                                                                formData.append('profile_picture', file);
                                                                formData.append('from_profile_page', '1');
                                                                router.post('/settings/profile', formData, { forceFormData: true, preserveScroll: true, onSuccess: () => router.reload({ only: ['user', 'profile'] }), onError: (errors) => showToast(errors?.profile_picture || t('profile.uploadError', { defaultValue: 'Error' }), undefined, 'error') });
                                                            }}
                                                            className="hidden"
                                                        />
                                                        <Button type="button" size="sm" variant="outline" className="h-8 w-8 rounded-full border-2 border-white bg-[#8B2635] p-0 hover:bg-[#721f2b]" onClick={() => document.getElementById('profile-picture-upload-matchmaker')?.click()}>
                                                            <Camera className="h-4 w-4 text-white" />
                                                        </Button>
                                                    </label>
                                                )}
                                            </div>
                                        </div>
                                        <h2 className="text-center text-xl font-bold tracking-tight text-gray-900">{user?.name}</h2>
                                        {user?.username && (
                                            <p className="text-center text-sm text-gray-400 mt-0.5">
                                                @{user.username}
                                            </p>
                                        )}
                                        {user?.agency?.name && user?.agency?.id && (
                                            <a
                                                href={`/agencies/${user.agency.id}`}
                                                className="mt-1 block text-center text-sm font-medium uppercase tracking-wider text-[#8B2635] transition-colors hover:text-[#721f2b] hover:underline"
                                            >
                                                {user.agency.name}
                                            </a>
                                        )}
                                        <div className="mt-2 flex justify-center">
                                            {roleLabel && (
                                                <span className="inline-flex rounded-md px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide bg-rose-100 text-red-700">
                                                    {roleLabel}
                                                </span>
                                            )}
                                        </div>
                                        {userRole === 'matchmaker' && !isOwnProfile && viewerIsStaff && (
                                            <Button
                                                className="mt-5 w-full gap-2 rounded-lg bg-[#8B2635] text-white hover:bg-[#721f2b]"
                                                onClick={() => router.visit('/appointment-request')}
                                            >
                                                <BookOpen className="h-4 w-4" />
                                                Book {user?.name?.split(' ')[0]}
                                            </Button>
                                        )}
                                        {userRole === 'matchmaker' && !isOwnProfile && !viewerIsStaff && (
                                            <Button
                                                className="mt-5 w-full gap-2 rounded-lg bg-[#8B2635] text-white hover:bg-[#721f2b]"
                                                onClick={() => {
                                                    if (assignedMatchmakerId === user?.id) router.get(`/messages?user=${user.id}`);
                                                    else router.post(`/user/matchmakers/${user.id}/select`);
                                                }}
                                            >
                                                <Mail className="h-4 w-4" />
                                                {assignedMatchmakerId === user?.id ? 'Get in Touch' : assignedMatchmakerId ? 'Changer Matchmaker' : 'Choisir Matchmaker' }
                                            </Button>
                                        )}
                                        <div className="mt-5 flex justify-center gap-2 border-t border-gray-100 pt-4">
                                            {user?.facebook_url && (
                                                <a href={user.facebook_url} target="_blank" rel="noopener noreferrer" className="flex h-9 w-9 items-center justify-center rounded-full border border-gray-200 bg-gray-100 text-gray-600 transition-colors hover:bg-gray-200" title="Facebook">
                                                    <Facebook className="h-4 w-4" color='blue' />
                                                </a>
                                            )}
                                            {user?.instagram_url && (
                                                <a href={user.instagram_url} target="_blank" rel="noopener noreferrer" className="flex h-9 w-9 items-center justify-center rounded-full border border-gray-200 bg-gray-100 text-gray-600 transition-colors hover:bg-gray-200" title="Instagram">
                                                    <Instagram className="h-4 w-4" color='pink' />
                                                </a>
                                            )}
                                            {user?.linkedin_url && (
                                                <a href={user.linkedin_url} target="_blank" rel="noopener noreferrer" className="flex h-9 w-9 items-center justify-center rounded-full border border-gray-200 bg-gray-100 text-gray-600 transition-colors hover:bg-gray-200" title="LinkedIn">
                                                    <Linkedin className="h-4 w-4" color='blue' />
                                                </a>
                                            )}
                                            {user?.youtube_url && (
                                                <a href={user.youtube_url} target="_blank" rel="noopener noreferrer" className="flex h-9 w-9 items-center justify-center rounded-full border border-gray-200 bg-gray-100 text-gray-600 transition-colors hover:bg-gray-200" title="YouTube">
                                                    <Youtube className="h-4 w-4" color='red' />
                                                </a>
                                            )}
                                        </div>
                                    </div>
                                </CardContent>
                                ) : (
                                <CardContent className="p-6">
                                    {/* Profile Picture - white border + light rose ring */}
                                    <div className="mb-4 flex justify-center">
                                        <div className="relative">
                                            <div className="h-32 w-32 overflow-hidden rounded-full border-4 border-white shadow-lg ring-4 ring-rose-200">
                                                {profilePictureSrc ? (
                                                    <img src={profilePictureSrc} alt={user?.name} className="h-full w-full object-cover" />
                                                ) : (
                                                    <div className="flex h-full w-full items-center justify-center bg-gray-200">
                                                        <span className="text-4xl font-bold text-gray-600">{user?.name?.charAt(0)}</span>
                                                    </div>
                                                )}
                                            </div>
                                            {(isOwnProfile || (isStaffViewingUserWithActions && canWrite)) && (
                                                <label className="absolute -right-2 -bottom-2 cursor-pointer">
                                                    <input
                                                        type="file"
                                                        accept="image/*"
                                                        id="profile-picture-upload"
                                                        onChange={isOwnProfile ? (e) => {
                                                            const file = e.target.files[0];
                                                            if (!file) return;

                                                            // Validate file type
                                                            if (!file.type.startsWith('image/')) {
                                                                showToast(
                                                                    t('profile.invalidImageType', {
                                                                        defaultValue: 'Please select a valid image file.',
                                                                    }),
                                                                    undefined,
                                                                    'error'
                                                                );
                                                                return;
                                                            }

                                                            // Validate file size (max 2MB)
                                                            if (file.size > 2 * 1024 * 1024) {
                                                                showToast(
                                                                    t('profile.imageTooLarge', { defaultValue: 'Image size must be less than 2MB.' }),
                                                                    undefined,
                                                                    'error'
                                                                );
                                                                return;
                                                            }

                                                            const formData = new FormData();
                                                            formData.append('profile_picture', file);
                                                            formData.append('from_profile_page', '1');

                                                            router.post('/settings/profile', formData, {
                                                                forceFormData: true,
                                                                preserveScroll: true,
                                                                onSuccess: () => {
                                                                    router.reload({ only: ['user', 'profile'] });
                                                                },
                                                                onError: (errors) => {
                                                                    if (errors.profile_picture) {
                                                                        showToast(t('profile.uploadError', { defaultValue: 'Error' }), errors.profile_picture, 'error');
                                                                    } else {
                                                                        showToast(
                                                                            t('profile.uploadError', {
                                                                                defaultValue:
                                                                                    'An error occurred while uploading the profile picture.',
                                                                            }),
                                                                            undefined,
                                                                            'error'
                                                                        );
                                                                    }
                                                                },
                                                            });
                                                        } : handleProfilePictureUpload}
                                                        className="hidden"
                                                    />
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        className="h-8 w-8 rounded-full border-2 border-white bg-[#8B2635] p-0 hover:bg-[#721f2b]"
                                                        onClick={(e) => {
                                                            e.preventDefault();
                                                            document.getElementById('profile-picture-upload')?.click();
                                                        }}
                                                    >
                                                        <Camera className="h-4 w-4 text-white" />
                                                    </Button>
                                                </label>
                                            )}
                                        </div>
                                    </div>

                                    {/* Name & Status badge & Location */}
                                    <div className="mb-3 text-center">
                                        <h2 className="text-xl font-bold tracking-tight text-gray-900">{user?.name}</h2>
                                        {user?.username && (
                                            <p className="text-sm text-gray-400 mt-0.5">
                                                @{user.username}
                                            </p>
                                        )}
                                        {staffCanViewMemberInsights && (
                                            <div className="mt-2 flex justify-center">
                                                {userRole === 'user' ? (() => {
                                                    const badge = getStatusBadgeInfo();
                                                    const StatusIcon = badge.icon;
                                                    return (
                                                        <span className={user?.status == 'prospect' ? 'inline-flex rounded-md px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide bg-rose-100 text-red-700' : badge.className}>
                                                            {StatusIcon && <StatusIcon className="h-3.5 w-3.5" strokeWidth={2.5} />}
                                                            {badge.label}
                                                        </span>
                                                    );
                                                })() : (
                                                    roleLabel && (
                                                        <span className="inline-flex rounded-md px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide bg-rose-100 text-red-700">
                                                            {roleLabel}
                                                        </span>
                                                    )
                                                )}
                                            </div>
                                        )}
                                        <div className="mt-2 flex items-center justify-center gap-1.5 text-sm text-gray-500">
                                            <MapPin className="h-4 w-4 shrink-0 text-[#8B2635]" />
                                            {(() => {
                                                const city =
                                                    profile?.villeResidence ||
                                                    profile?.ville_residence ||
                                                    user?.city ||
                                                    '';
                                                const country =
                                                    profile?.paysResidence ||
                                                    profile?.pays_residence ||
                                                    user?.country ||
                                                    '';
                                                const location = [city, country].filter(Boolean).join(', ');
                                                return location ? <span>{location}</span> : null;
                                            })()}
                                            {age !== null && (
                                                <>
                                                    <span className="text-gray-400">•</span>
                                                    <span>{age} ans</span>
                                                </>
                                            )}
                                        </div>
                                    </div>

                                    {/* Agency, Pack & Assigned Matchmaker - label above value, icon left, chevron right */}
                                    {userRole === 'user' && (
                                        (canSeeMemberPhone && user?.phone) ||
                                        (canSeeFullProfileCard && (
                                            getStatusBadgeInfo()?.label ||
                                            userSubscription?.matrimonial_pack?.name ||
                                            userSubscription?.matrimonialPack?.name ||
                                            subscriptions?.[0]?.matrimonial_pack?.name ||
                                            user?.profile?.matrimonialPack?.name ||
                                            user?.profile?.matrimonial_pack?.name ||
                                            user?.assignedMatchmaker?.name ||
                                            user?.assigned_matchmaker?.name ||
                                            agency?.name ||
                                            user?.agency?.name ||
                                            agencyManager?.name ||
                                            profile?.heard_about_us ||
                                            profile?.heardAboutUs ||
                                            profile?.heard_about_reference ||
                                            profile?.heardAboutReference
                                        )) ||
                                        (!canSeeFullProfileCard && staffCanViewMemberInsights && (
                                            resolvedAgencyName ||
                                            subscriptions?.[0]?.matrimonial_pack?.name ||
                                            user?.profile?.matrimonial_pack?.name ||
                                            user?.profile?.matrimonialPack?.name ||
                                            user?.assignedMatchmaker?.name ||
                                            user?.assigned_matchmaker?.name
                                        )) ||
                                        memberRdv?.exists ||
                                        memberFailedRdv?.exists ||
                                        memberProposition?.exists
                                    ) && (
                                        <div className="mb-5 rounded-lg border border-gray-100 bg-amber-50/80 px-4 py-3">
                                            {canSeeFullProfileCard && (() => {
                                                const badge = getStatusBadgeInfo();
                                                if (!badge?.label) return null;
                                                return (
                                                    <div className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                                                        <div className="flex min-w-0 flex-1 items-center gap-3">
                                                            <UserCircle className="h-5 w-5 shrink-0 text-rose-400" />
                                                            <div className="min-w-0">
                                                                <p className="text-xs font-medium uppercase tracking-wider text-gray-400">Statut</p>
                                                                <p className="truncate text-sm font-semibold text-gray-900">{badge.label}</p>
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            })()}
                                            {canSeeFullProfileCard && (() => {
                                                const packName =
                                                    userSubscription?.matrimonial_pack?.name ||
                                                    userSubscription?.matrimonialPack?.name ||
                                                    subscriptions?.[0]?.matrimonial_pack?.name ||
                                                    user?.profile?.matrimonialPack?.name ||
                                                    user?.profile?.matrimonial_pack?.name;
                                                if (!packName) return null;
                                                return (
                                                    <div className="flex items-center justify-between gap-3 border-t border-gray-100/80 py-2.5">
                                                        <div className="flex min-w-0 flex-1 items-center gap-3">
                                                            <Star className="h-5 w-5 shrink-0 text-rose-400" />
                                                            <div className="min-w-0">
                                                                <p className="text-xs font-medium uppercase tracking-wider text-gray-400">Pack</p>
                                                                <p className="truncate text-sm font-semibold text-gray-900">{packName}</p>
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            })()}
                                            {canSeeFullProfileCard && (user?.assignedMatchmaker?.name || user?.assigned_matchmaker?.name) && (
                                                <div className="flex items-center justify-between gap-3 border-t border-gray-100/80 py-2.5">
                                                    <div className="flex min-w-0 flex-1 items-center gap-3">
                                                        <UserCheck className="h-5 w-5 shrink-0 text-rose-400" />
                                                        <div className="min-w-0">
                                                            <p className="text-xs font-medium uppercase tracking-wider text-gray-400">Matchmaker</p>
                                                            <p className="truncate text-sm font-semibold text-gray-900">{user?.assignedMatchmaker?.name || user?.assigned_matchmaker?.name}</p>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                            {canSeeMemberPhone && user?.phone && (
                                                <div className="flex items-center justify-between gap-3 border-t border-gray-100/80 py-2.5">
                                                    <div className="flex min-w-0 flex-1 items-center gap-3">
                                                        <Phone className="h-5 w-5 shrink-0 text-rose-400" />
                                                        <div className="min-w-0">
                                                            <p className="text-xs font-medium uppercase tracking-wider text-gray-400">Téléphone</p>
                                                            <a
                                                                href={`tel:${user.phone}`}
                                                                className="truncate text-sm font-semibold text-gray-900 hover:text-[#890505] hover:underline"
                                                            >
                                                                {user.phone}
                                                            </a>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                            {canSeeFullProfileCard && resolvedAgencyName && (
                                                <div className="flex items-center justify-between gap-3 border-t border-gray-100/80 py-2.5">
                                                    <div className="flex min-w-0 flex-1 items-center gap-3">
                                                        <Building className="h-5 w-5 shrink-0 text-rose-400" />
                                                        <div className="min-w-0">
                                                            <p className="text-xs font-medium uppercase tracking-wider text-gray-400">Agence</p>
                                                            <p className="truncate text-sm font-semibold text-gray-900">{resolvedAgencyName}</p>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                            {canSeeFullProfileCard && agencyManager?.name && (
                                                <div className="flex items-center justify-between gap-3 border-t border-gray-100/80 py-2.5">
                                                    <div className="flex min-w-0 flex-1 items-center gap-3">
                                                        <Briefcase className="h-5 w-5 shrink-0 text-rose-400" />
                                                        <div className="min-w-0">
                                                            <p className="text-xs font-medium uppercase tracking-wider text-gray-400">Manager</p>
                                                            <p className="truncate text-sm font-semibold text-gray-900">{agencyManager.name}</p>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                            {canSeeFullProfileCard && (() => {
                                                const heardAboutUs = profile?.heard_about_us ?? profile?.heardAboutUs;
                                                if (!heardAboutUs || heardAboutUs === 'commercial_terrain') return null;
                                                const sourceLabel = getHeardAboutUsLabel(heardAboutUs);
                                                if (!sourceLabel) return null;
                                                return (
                                                    <div className="flex items-center justify-between gap-3 border-t border-gray-100/80 py-2.5">
                                                        <div className="flex min-w-0 flex-1 items-center gap-3">
                                                            <Link className="h-5 w-5 shrink-0 text-rose-400" />
                                                            <div className="min-w-0">
                                                                <p className="text-xs font-medium uppercase tracking-wider text-gray-400">{t('profile.heardAboutUs')}</p>
                                                                <p className="truncate text-sm font-semibold text-gray-900">{sourceLabel}</p>
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            })()}
                                            {canSeeFullProfileCard &&
                                                (profile?.heard_about_us ?? profile?.heardAboutUs) === 'commercial_terrain' &&
                                                (profile?.heard_about_reference ?? profile?.heardAboutReference) && (
                                                <div className="flex items-center justify-between gap-3 border-t border-gray-100/80 py-2.5">
                                                    <div className="flex min-w-0 flex-1 items-center gap-3">
                                                        <Tag className="h-5 w-5 shrink-0 text-rose-400" />
                                                        <div className="min-w-0">
                                                            <p className="text-xs font-medium uppercase tracking-wider text-gray-400">{t('profile.heardAboutCommercialCode', { defaultValue: 'Code commercial' })}</p>
                                                            <p className="truncate text-sm font-semibold text-gray-900">{profile?.heard_about_reference ?? profile?.heardAboutReference}</p>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                            {canSeeFullProfileCard &&
                                                (profile?.heard_about_us ?? profile?.heardAboutUs) !== 'commercial_terrain' &&
                                                (profile?.heard_about_reference ?? profile?.heardAboutReference) && (
                                                <div className="flex items-center justify-between gap-3 border-t border-gray-100/80 py-2.5">
                                                    <div className="flex min-w-0 flex-1 items-center gap-3">
                                                        <Tag className="h-5 w-5 shrink-0 text-rose-400" />
                                                        <div className="min-w-0">
                                                            <p className="text-xs font-medium uppercase tracking-wider text-gray-400">Référence</p>
                                                            <p className="truncate text-sm font-semibold text-gray-900">{profile?.heard_about_reference ?? profile?.heardAboutReference}</p>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                            {(() => {
                                                // Only for whoever may open that RDV (its organiser; manager/admin).
                                                if (memberRdv?.exists && memberRdvVisible) {
                                                    const rdvLabel = memberRdv.status === 'reussi' ? 'RDV réussi' : 'En RDV';
                                                    return (
                                                        <div className="flex items-center justify-between gap-3 border-t border-gray-100/80 py-2.5">
                                                            <div className="flex min-w-0 flex-1 items-center gap-3">
                                                                <UserCircle className="h-5 w-5 shrink-0 text-rose-400" />
                                                                <div className="min-w-0">
                                                                    <p className="text-xs font-medium uppercase tracking-wider text-gray-400">Statut</p>
                                                                    <p className="truncate text-sm font-semibold text-gray-900">{rdvLabel}</p>
                                                                </div>
                                                            </div>
                                                            <ChevronRight className="h-4 w-4 shrink-0 text-rose-400" />
                                                        </div>
                                                    );
                                                }

                                                // Only for whoever may open that proposition (its creator; managers/admin).
                                                if (memberProposition?.exists && memberPropositionVisible) {
                                                    const propositionForDisplay = latestMemberProposition?.exists ? latestMemberProposition : memberProposition;
                                                    // The proposition's status, not this member's own answer: a single "yes"
                                                    // keeps it "en cours" until both members have accepted.
                                                    const displayState = String(propositionForDisplay?.status ?? '').trim().toLowerCase();
                                                    const normalizedState = String(displayState ?? '').trim().toLowerCase();

                                                    const label =
                                                        normalizedState === 'pending'
                                                            ? 'Proposition en cours'
                                                            : normalizedState === 'interested'
                                                              ? 'Proposition acceptée'
                                                              : normalizedState === 'accepted'
                                                                ? 'Proposition acceptée'
                                                                : normalizedState === 'not_interested'
                                                                  ? 'Proposition non acceptée'
                                                                  : normalizedState === 'rejected'
                                                                    ? 'Proposition non acceptée'
                                                                    : normalizedState === 'cancelled'
                                                                      ? 'Proposition annulée'
                                                                      : normalizedState === 'expired'
                                                                        ? 'Proposition expirée'
                                                                        : null;

                                                    if (!label) {
                                                        return null;
                                                    }

                                                    return (
                                                        <div className="flex items-center justify-between gap-3 border-t border-gray-100/80 py-2.5">
                                                            <div className="flex min-w-0 flex-1 items-center gap-3">
                                                                <UserCircle className="h-5 w-5 shrink-0 text-rose-400" />
                                                                <div className="min-w-0">
                                                                    <p className="text-xs font-medium uppercase tracking-wider text-gray-400">Proposition status</p>
                                                                    <p className="truncate text-sm font-semibold text-gray-900">{label}</p>
                                                                </div>
                                                            </div>
                                                            <ChevronRight className="h-4 w-4 shrink-0 text-rose-400" />
                                                        </div>
                                                    );
                                                }

                                                return null;
                                            })()}
                                            {!canSeeFullProfileCard && staffCanViewMemberInsights && resolvedAgencyName && (
                                                <div className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                                                    <div className="flex min-w-0 flex-1 items-center gap-3">
                                                        <Building2 className="h-5 w-5 shrink-0 text-rose-400" />
                                                        <div className="min-w-0">
                                                            <p className="text-xs font-medium uppercase tracking-wider text-gray-400">Agency</p>
                                                            <p className="truncate text-sm font-semibold text-gray-900">{resolvedAgencyName}</p>
                                                        </div>
                                                    </div>
                                                    <ChevronRight className="h-4 w-4 shrink-0 text-rose-400" />
                                                </div>
                                            )}
                                            {!canSeeFullProfileCard && staffCanViewMemberInsights && (subscriptions?.[0]?.matrimonial_pack?.name || user?.profile?.matrimonial_pack?.name || user?.profile?.matrimonialPack?.name) && (
                                                <div className="flex items-center justify-between gap-3 border-t border-gray-100/80 py-2.5">
                                                    <div className="flex min-w-0 flex-1 items-center gap-3">
                                                        <CreditCard className="h-5 w-5 shrink-0 text-rose-400" />
                                                        <div className="min-w-0">
                                                            <p className="text-xs font-medium uppercase tracking-wider text-gray-400">Pack type</p>
                                                            <p className="truncate text-sm font-semibold text-gray-900">{subscriptions?.[0]?.matrimonial_pack?.name || user?.profile?.matrimonial_pack?.name || user?.profile?.matrimonialPack?.name}</p>
                                                        </div>
                                                    </div>
                                                    <ChevronRight className="h-4 w-4 shrink-0 text-rose-400" />
                                                </div>
                                            )}
                                            {!canSeeFullProfileCard && staffCanViewMemberInsights && (user?.assignedMatchmaker?.name || user?.assigned_matchmaker?.name) && (
                                                <div className="flex items-center justify-between gap-3 border-t border-gray-100/80 py-2.5">
                                                    <div className="flex min-w-0 flex-1 items-center gap-3">
                                                        <UserCircle className="h-5 w-5 shrink-0 text-rose-400" />
                                                        <div className="min-w-0">
                                                            <p className="text-xs font-medium uppercase tracking-wider text-gray-400">Assigned matchmaker</p>
                                                            <p className="truncate text-sm font-semibold text-gray-900">{user?.assignedMatchmaker?.name || user?.assigned_matchmaker?.name}</p>
                                                        </div>
                                                    </div>
                                                    <ChevronRight className="h-4 w-4 shrink-0 text-rose-400" />
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {/* Divider */}
                                    <div className="border-t border-gray-200" />

                                    {/* Action Buttons */}
                                    <div className="mt-4 flex gap-3">
                                        {/* Matchmaker selection buttons - users viewing a matchmaker profile */}
                                        {!viewerIsStaff && userRole === 'matchmaker' && !isOwnProfile && (
                                            <>
                                                {/* Case 1: No matchmaker assigned - Show "Select Matchmaker" */}
                                                {!assignedMatchmakerId && (
                                                    <Button
                                                        className="flex-1 gap-2 rounded-lg bg-[#8B2635] text-white hover:bg-[#721f2b]"
                                                        onClick={() => {
                                                            router.post(`/user/matchmakers/${user.id}/select`);
                                                        }}
                                                    >
                                                        <BookOpen className="h-4 w-4" />
                                                        Select Matchmaker
                                                    </Button>
                                                )}

                                                {/* Case 2: Visiting assigned matchmaker profile - Show "Contact Matchmaker" */}
                                                {assignedMatchmakerId === user?.id && (
                                                    <Button
                                                        className="flex-1 gap-2 rounded-lg bg-[#8B2635] text-white hover:bg-[#721f2b]"
                                                        onClick={() => {
                                                            // Navigate to messages or contact page
                                                            router.get(`/messages?user=${user.id}`);
                                                        }}
                                                    >
                                                        <Mail className="h-4 w-4" />
                                                        Contact Matchmaker
                                                    </Button>
                                                )}

                                                {/* Case 3: Has matchmaker but visiting different matchmaker - Show "Change Matchmaker" */}
                                                {assignedMatchmakerId && assignedMatchmakerId !== user?.id && (
                                                    <Button
                                                        className="flex-1 gap-2 rounded-lg bg-[#8B2635] text-white hover:bg-[#721f2b]"
                                                        onClick={() => {
                                                            router.post(`/user/matchmakers/${user.id}/select`);
                                                        }}
                                                    >
                                                        <BookOpen className="h-4 w-4" />
                                                        Change Matchmaker
                                                    </Button>
                                                )}
                                            </>
                                        )}
                                    </div>
                                </CardContent>
                                )}
                            </Card>
                        </div>

                        {/* Main Content Area */}
                        <div className="space-y-6 lg:col-span-9">
                            {/* Staff profile header: state, owner, counts, main action + grouped menu (server abilities) */}
                            {profileAbilities && (
                                <StaffProfileHeader
                                    user={user}
                                    displayName={user?.name}
                                    avatarUrl={profilePictureSrc}
                                    packName={user?.profile?.matrimonial_pack?.name ?? user?.profile?.matrimonialPack?.name ?? null}
                                    abilities={profileAbilities}
                                    stats={profileStats}
                                    authUserId={auth?.user?.id}
                                    onAction={handleHeaderAction}
                                />
                            )}
                            <RespondToPropositionRequestDialog
                                open={respondRequestLink !== null}
                                onOpenChange={(open) => {
                                    if (!open) setRespondRequestLink(null);
                                }}
                                request={respondRequestLink}
                                visitOptions={{ preserveScroll: true }}
                            />
                            {createRdvOpen && profileAbilities?.rdv_creation && (
                                <CreateRdvModal
                                    open={createRdvOpen}
                                    propositionId={profileAbilities.rdv_creation.is_recreation_context ? null : profileAbilities.rdv_creation.proposition_id}
                                    fromFailedRdvId={
                                        profileAbilities.rdv_creation.is_recreation_context
                                            ? profileAbilities.rdv_creation.recreate_from_failed_rdv_id
                                            : null
                                    }
                                    isRecreationContext={Boolean(profileAbilities.rdv_creation.is_recreation_context)}
                                    onClose={() => setCreateRdvOpen(false)}
                                    onSuccess={() => {
                                        setCreateRdvOpen(false);
                                        router.reload({ only: ['profileAbilities', 'profileStats', 'memberProposition', 'latestMemberProposition', 'memberRdv', 'memberFailedRdv'] });
                                    }}
                                />
                            )}
                            {acceptedProposeLink && (
                                <AcceptedRequestProposeModal
                                    key={acceptedProposeLink.id}
                                    link={acceptedProposeLink}
                                    onClose={() => setAcceptedProposeLink(null)}
                                    onSent={() => router.reload({ only: ['profileAbilities', 'profileStats', 'memberProposition', 'latestMemberProposition'] })}
                                />
                            )}
                            {profileAbilities?.actions?.demander?.allowed && (
                                <RequestPropositionDialog
                                    open={requestPropositionOpen}
                                    onOpenChange={setRequestPropositionOpen}
                                    subject={user}
                                    onSent={() => router.reload({ only: ['profileAbilities', 'profileStats'] })}
                                />
                            )}
                            {/* Staff Action Tabs Navigation - for assigned matchmaker or manager with rights */}
                            {isStaffViewingUserWithActions && (
                                <div className="w-full" id="staff-profile-tabs">
                                    {/* <div className="mb-2 flex items-center justify-end">
                                        <span className="rounded bg-red-600 px-3 py-1 text-sm font-semibold text-white">
                                            Message prive
                                        </span>
                                    </div> */}
                                    <div className="flex items-center gap-1 rounded-lg border border-black bg-[#F5F5DC] p-1">
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.preventDefault();
                                                setActiveMatchmakerTab('photos');
                                            }}
                                            className={`flex flex-1 items-center justify-center gap-2 rounded px-3 py-2 text-sm font-medium transition-colors ${
                                                activeMatchmakerTab === 'photos'
                                                    ? 'bg-red-600 text-white'
                                                    : 'text-red-600 hover:bg-red-50'
                                            }`}
                                        >
                                            <Image className="h-5 w-5" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.preventDefault();
                                                setActiveMatchmakerTab('likes');
                                            }}
                                            className={`flex flex-1 items-center justify-center gap-2 rounded px-3 py-2 text-sm font-medium transition-colors ${
                                                activeMatchmakerTab === 'likes'
                                                    ? 'bg-red-600 text-white'
                                                    : 'text-red-600 hover:bg-red-50'
                                            }`}
                                        >
                                            <ThumbsUp className="h-5 w-5" />
                                        </button>
                                        <button
                                            type="button"
                                            aria-label={t('profile.tabPropositions')}
                                            title={t('profile.tabPropositions')}
                                            onClick={(e) => {
                                                e.preventDefault();
                                                setActiveMatchmakerTab('propositions');
                                            }}
                                            className={`flex flex-1 items-center justify-center gap-2 rounded px-3 py-2 text-sm font-medium transition-colors ${
                                                activeMatchmakerTab === 'propositions'
                                                    ? 'bg-red-600 text-white'
                                                    : 'text-red-600 hover:bg-red-50'
                                            }`}
                                        >
                                            <Heart className="h-5 w-5" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.preventDefault();
                                                setActiveMatchmakerTab('rdv');
                                            }}
                                            className={`flex flex-1 items-center justify-center gap-2 rounded px-3 py-2 text-sm font-medium transition-colors ${
                                                activeMatchmakerTab === 'rdv'
                                                    ? 'bg-red-600 text-white'
                                                    : 'text-red-600 hover:bg-red-50'
                                            }`}
                                        >
                                            {/* <CheckCircle className="h-5 w-5" /> */}
                                            <Coffee className="h-5 w-5" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.preventDefault();
                                                setActiveMatchmakerTab('orders');
                                            }}
                                            className={`flex flex-1 items-center justify-center gap-2 rounded px-3 py-2 text-sm font-medium transition-colors ${
                                                activeMatchmakerTab === 'orders'
                                                    ? 'bg-red-600 text-white'
                                                    : 'text-red-600 hover:bg-red-50'
                                            }`}
                                        >
                                            <ShoppingCart className="h-5 w-5" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.preventDefault();
                                                setActiveMatchmakerTab('subscription');
                                            }}
                                            className={`flex flex-1 items-center justify-center gap-2 rounded px-3 py-2 text-sm font-medium transition-colors ${
                                                activeMatchmakerTab === 'subscription'
                                                    ? 'bg-red-600 text-white'
                                                    : 'text-red-600 hover:bg-red-50'
                                            }`}
                                        >
                                            <CreditCard className="h-5 w-5" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.preventDefault();
                                                setActiveMatchmakerTab('matchmaking');
                                            }}
                                            className={`flex flex-1 items-center justify-center gap-2 rounded px-3 py-2 text-sm font-medium transition-colors ${
                                                activeMatchmakerTab === 'matchmaking'
                                                    ? 'bg-red-600 text-white'
                                                    : 'text-red-600 hover:bg-red-50'
                                            }`}
                                        >
                                            <Lightbulb className="h-5 w-5" />
                                        </button>
                                    </div>
                                </div>
                            )}
                            {/* Staff Action Tabs Content - for assigned matchmaker or manager with rights */}
                            {isStaffViewingUserWithActions && (
                                <div className="w-full">
                                        {/* Subscription Details Tab */}
                                        {activeMatchmakerTab === 'subscription' && (
                                            <div className="mt-6 space-y-4">
                                                <Card className="border-gray-200 bg-white">
                                                    <CardContent className="p-6">
                                                        <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold text-gray-900">
                                                            <CreditCard className="h-5 w-5 text-red-600" />
                                                            Détails de l'abonnement
                                                        </h3>
                                                        {subscriptions && subscriptions.length > 0 ? (
                                                            <div className="space-y-4">
                                                                {subscriptions.map((subscription) => (
                                                                    <Card
                                                                        key={subscription.id}
                                                                        className="cursor-pointer border-gray-200 transition-colors hover:bg-rose-50/40"
                                                                        onClick={() => router.visit(`/staff/subscriptions/${subscription.id}`)}
                                                                    >
                                                                        <CardContent className="p-4">
                                                                            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                                                                                <div>
                                                                                    <p className="text-sm font-medium text-gray-600">Pack</p>
                                                                                    <p className="text-base font-semibold">{subscription.matrimonial_pack?.name || 'N/A'}</p>
                                                                                </div>
                                                                                <div>
                                                                                    <p className="text-sm font-medium text-gray-600">Statut</p>
                                                                                    <Badge className={subscription.status === 'active' ? 'bg-green-600' : subscription.status === 'expired' ? 'bg-red-600' : 'bg-gray-600'}>
                                                                                        {subscription.status === 'active' ? 'Actif' : subscription.status === 'expired' ? 'Expiré' : 'Annulé'}
                                                                                    </Badge>
                                                                                </div>
                                                                                <div>
                                                                                    <p className="text-sm font-medium text-gray-600">Date de début</p>
                                                                                    <p className="text-base">{subscription.subscription_start ? new Date(subscription.subscription_start).toLocaleDateString('fr-FR') : 'N/A'}</p>
                                                                                </div>
                                                                                <div>
                                                                                    <p className="text-sm font-medium text-gray-600">Date de fin</p>
                                                                                    <p className="text-base">{subscription.subscription_end ? new Date(subscription.subscription_end).toLocaleDateString('fr-FR') : 'N/A'}</p>
                                                                                </div>
                                                                                <div>
                                                                                    <p className="text-sm font-medium text-gray-600">Durée</p>
                                                                                    <p className="text-base">{subscription.duration_months} mois</p>
                                                                                </div>
                                                                                <div>
                                                                                    <p className="text-sm font-medium text-gray-600">Prix</p>
                                                                                    <p className="text-base font-semibold">{subscription.pack_price} MAD</p>
                                                                                </div>
                                                                                {subscription.days_remaining !== null && subscription.days_remaining > 0 && (
                                                                                    <div>
                                                                                        <p className="text-sm font-medium text-gray-600">Jours restants</p>
                                                                                        <p className="text-base">{subscription.days_remaining} jours</p>
                                                                                    </div>
                                                                                )}
                                                                            </div>
                                                                        </CardContent>
                                                                    </Card>
                                                                ))}
                                                            </div>
                                                        ) : (
                                                            <p className="text-gray-500">Aucun abonnement trouvé</p>
                                                        )}
                                                    </CardContent>
                                                </Card>
                                            </div>
                                        )}

                                        {/* Order Details (Bills) Tab */}
                                        {activeMatchmakerTab === 'orders' && (
                                            <div className="mt-6 space-y-4">
                                                <Card className="border-gray-200 bg-white">
                                                    <CardContent className="p-6">
                                                        <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold text-gray-900">
                                                            <FileText className="h-5 w-5 text-red-600" />
                                                            Détails des commandes (Factures)
                                                        </h3>
                                                        {bills && bills.length > 0 ? (
                                                            <div className="overflow-x-auto">
                                                                <Table>
                                                                    <TableHeader>
                                                                        <TableRow>
                                                                            <TableHead>Numéro de facture</TableHead>
                                                                            <TableHead>Numéro de commande</TableHead>
                                                                            <TableHead>Date</TableHead>
                                                                            <TableHead>Pays</TableHead>
                                                                            <TableHead>Genre</TableHead>
                                                                            <TableHead>Montant</TableHead>
                                                                            <TableHead>Statut</TableHead>
                                                                            <TableHead>Mode de paiement</TableHead>
                                                                        </TableRow>
                                                                    </TableHeader>
                                                                    <TableBody>
                                                                        {bills.map((bill) => (
                                                                            <TableRow
                                                                                key={bill.id}
                                                                                className="cursor-pointer hover:bg-rose-50/40"
                                                                                onClick={() => router.visit(`/staff/bills/${bill.id}`)}
                                                                            >
                                                                                <TableCell className="font-medium">{bill.bill_number}</TableCell>
                                                                                <TableCell>{bill.order_number}</TableCell>
                                                                                <TableCell>{bill.bill_date ? new Date(bill.bill_date).toLocaleDateString('fr-FR') : 'N/A'}</TableCell>
                                                                                <TableCell>{bill.member_country || '—'}</TableCell>
                                                                                <TableCell>{formatMemberGender(bill.member_gender)}</TableCell>
                                                                                <TableCell>{bill.total_amount} {bill.currency}</TableCell>
                                                                                <TableCell>
                                                                                    <Badge className={bill.status === 'paid' ? 'bg-green-600' : bill.status === 'unpaid' ? 'bg-red-600' : 'bg-gray-600'}>
                                                                                        {bill.status === 'paid' ? 'Payé' : bill.status === 'unpaid' ? 'Non payé' : bill.status}
                                                                                    </Badge>
                                                                                </TableCell>
                                                                                <TableCell>{bill.payment_method}</TableCell>
                                                                            </TableRow>
                                                                        ))}
                                                                    </TableBody>
                                                                </Table>
                                                            </div>
                                                        ) : (
                                                            <p className="text-gray-500">Aucune facture trouvée</p>
                                                        )}
                                                    </CardContent>
                                                </Card>
                                            </div>
                                        )}

                                        {/* Rendez-vous Details Tab */}
                                        {activeMatchmakerTab === 'rdv' && (
                                            <div className="mt-6 space-y-4">
                                                <ProfileRdvsHistory userId={user.id} />
                                            </div>
                                        )}

                                        {activeMatchmakerTab === 'propositions' && (
                                            <div className="mt-6 space-y-4">
                                                <ProfilePropositionsHistory userId={user.id} profileName={user?.name} />
                                            </div>
                                        )}

                                        {/* Matchmaking Search Tab */}
                                        {activeMatchmakerTab === 'matchmaking' && (
                                            <div className="mt-6 space-y-4">
                                                <Card className="border-gray-200 bg-white">
                                                    <CardContent className="p-6">
                                                        <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold text-gray-900">
                                                            <Search className="h-5 w-5 text-red-600" />
                                                            Recherche de Matchmaking
                                                        </h3>
                                                        {matchmakingSearch ? (
                                                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                                                {matchmakingSearch.age_minimum && matchmakingSearch.age_maximum && (
                                                                    <div>
                                                                        <p className="text-sm font-medium text-gray-600">Tranche d'âge</p>
                                                                        <p className="text-base">{matchmakingSearch.age_minimum} - {matchmakingSearch.age_maximum} ans</p>
                                                                    </div>
                                                                )}
                                                                {matchmakingSearch.situation_matrimoniale_recherche && (
                                                                    <div>
                                                                        <p className="text-sm font-medium text-gray-600">Situation matrimoniale recherchée</p>
                                                                        <p className="text-base">
                                                                            {Array.isArray(matchmakingSearch.situation_matrimoniale_recherche)
                                                                                ? matchmakingSearch.situation_matrimoniale_recherche.join(', ')
                                                                                : matchmakingSearch.situation_matrimoniale_recherche}
                                                                        </p>
                                                                    </div>
                                                                )}
                                                                {matchmakingSearch.pays_recherche && (
                                                                    <div>
                                                                        <p className="text-sm font-medium text-gray-600">Pays recherché</p>
                                                                        <p className="text-base">
                                                                            {Array.isArray(matchmakingSearch.pays_recherche)
                                                                                ? matchmakingSearch.pays_recherche.join(', ')
                                                                                : matchmakingSearch.pays_recherche}
                                                                        </p>
                                                                    </div>
                                                                )}
                                                                {matchmakingSearch.villes_recherche && matchmakingSearch.villes_recherche.length > 0 && (
                                                                    <div>
                                                                        <p className="text-sm font-medium text-gray-600">Villes recherchées</p>
                                                                        <p className="text-base">
                                                                            {Array.isArray(matchmakingSearch.villes_recherche)
                                                                                ? matchmakingSearch.villes_recherche.join(', ')
                                                                                : matchmakingSearch.villes_recherche}
                                                                        </p>
                                                                    </div>
                                                                )}
                                                                {matchmakingSearch.niveau_etudes_recherche && (
                                                                    <div>
                                                                        <p className="text-sm font-medium text-gray-600">Niveau d'études recherché</p>
                                                                        <p className="text-base">{matchmakingSearch.niveau_etudes_recherche}</p>
                                                                    </div>
                                                                )}
                                                                {matchmakingSearch.statut_emploi_recherche && (
                                                                    <div>
                                                                        <p className="text-sm font-medium text-gray-600">Statut d'emploi recherché</p>
                                                                        <p className="text-base">{matchmakingSearch.statut_emploi_recherche}</p>
                                                                    </div>
                                                                )}
                                                                {matchmakingSearch.revenu_minimum && (
                                                                    <div>
                                                                        <p className="text-sm font-medium text-gray-600">Revenu minimum recherché</p>
                                                                        <p className="text-base">{matchmakingSearch.revenu_minimum}</p>
                                                                    </div>
                                                                )}
                                                                {matchmakingSearch.religion_recherche && (
                                                                    <div>
                                                                        <p className="text-sm font-medium text-gray-600">Religion recherchée</p>
                                                                        <p className="text-base">{matchmakingSearch.religion_recherche}</p>
                                                                    </div>
                                                                )}
                                                                {matchmakingSearch.profil_recherche_description && (
                                                                    <div className="md:col-span-2">
                                                                        <p className="text-sm font-medium text-gray-600">Description du profil recherché</p>
                                                                        <p className="text-base">{matchmakingSearch.profil_recherche_description}</p>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        ) : (
                                                            <p className="text-gray-500">Aucune information de recherche de matchmaking disponible</p>
                                                        )}
                                                    </CardContent>
                                                </Card>

                                                {/* A prospect must be validated before matchmaking */}
                                                {user?.status === 'prospect' && <ProspectMatchmakingNotice />}

                                                {/* Matchmaking Results (À proposer) */}
                                                {staffCanViewMemberInsights &&
                                                    user?.status !== 'prospect' &&
                                                    ((staffMatchmakingRows && staffMatchmakingRows.length > 0) ||
                                                        memberProposition?.exists ||
                                                        memberRdv?.exists) && (
                                                    <Card className="border-gray-200 bg-white">
                                                        <CardContent className="p-6">
                                                            {memberRdv?.exists ? (
                                                                <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
                                                                    <Badge
                                                                        className={
                                                                            memberRdv.status === 'reussi'
                                                                                ? 'bg-green-700 text-white hover:bg-green-700'
                                                                                : 'bg-amber-700 text-white hover:bg-amber-700'
                                                                        }
                                                                    >
                                                                        {memberRdv.status === 'reussi' ? 'RDV réussi' : 'En RDV'}
                                                                    </Badge>
                                                                    {canCancelMatch && (
                                                                        <Button
                                                                            type="button"
                                                                            size="sm"
                                                                            variant="outline"
                                                                            className="border-red-300 text-red-700 hover:bg-red-50"
                                                                            onClick={() => setCancelMatchDialogOpen(true)}
                                                                        >
                                                                            Annuler le match
                                                                        </Button>
                                                                    )}
                                                                </div>
                                                            ) : memberProposition?.exists ? (
                                                                <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
                                                                    <Badge className="bg-amber-700 text-white hover:bg-amber-700">
                                                                        Proposition en cours
                                                                    </Badge>
                                                                    {memberProposition.status ? (
                                                                        <Badge variant="outline" className="border-amber-300 text-amber-950">
                                                                            {String(memberProposition.status)}
                                                                        </Badge>
                                                                    ) : null}
                                                                    <Button
                                                                        type="button"
                                                                        size="sm"
                                                                        variant="outline"
                                                                        className="border-amber-400 text-amber-950"
                                                                        onClick={() => setManagePropositionModalOpen(true)}
                                                                    >
                                                                        Gérer la proposition
                                                                    </Button>
                                                                </div>
                                                            ) : null}
                                                            <h3 className="mb-4 flex flex-wrap items-center gap-2 text-lg font-semibold text-gray-900">
                                                                <Heart className="h-5 w-5 shrink-0 text-red-600" />
                                                                {memberRdv?.exists ? (
                                                                    <>
                                                                        {memberRdv.status === 'reussi'
                                                                            ? 'RDV réussi avec '
                                                                            : 'Le profil est en cours de RDV avec '}
                                                                        <span className="text-gray-900">
                                                                            {staffLockedPairCounterpartName ?? 'le partenaire'}
                                                                        </span>
                                                                    </>
                                                                ) : memberProposition?.exists ? (
                                                                    <>
                                                                        Le profil est en cours de proposition avec{' '}
                                                                        <span className="text-gray-900">
                                                                            {staffLockedPairCounterpartName ?? 'le partenaire'}
                                                                        </span>
                                                                    </>
                                                                ) : (
                                                                    <>
                                                                        Résultats de Matchmaking (
                                                                        {staffMatchmakingRows.length} profil
                                                                        {staffMatchmakingRows.length > 1 ? 's' : ''} compatible
                                                                        {staffMatchmakingRows.length > 1 ? 's' : ''})
                                                                    </>
                                                                )}
                                                            </h3>
                                                            {!memberProposition?.exists && !memberRdv?.exists && (staffMatchmakingRows.length > 0 || canFilterMatchmaking) && (
                                                                <div className="mb-4">
                                                                    <MatchResultsToolbar browser={profileResultsBrowser}>
                                                                        {canFilterMatchmaking && (
                                                                            <>
                                                                                <Button
                                                                                    type="button"
                                                                                    variant="outline"
                                                                                    size="sm"
                                                                                    className="h-9 rounded-lg"
                                                                                    onClick={() => profileMatchFilters.setShowFilters(true)}
                                                                                >
                                                                                    <Filter className="mr-1 h-4 w-4" />
                                                                                    Filtres
                                                                                    {profileMatchFilters.activeFilterCount > 0 && (
                                                                                        <span className="ml-2 rounded-full bg-primary px-1.5 py-0.5 text-xs font-medium text-primary-foreground">
                                                                                            {profileMatchFilters.activeFilterCount}
                                                                                        </span>
                                                                                    )}
                                                                                </Button>
                                                                                <Button
                                                                                    type="button"
                                                                                    variant="ghost"
                                                                                    size="sm"
                                                                                    className="h-9 rounded-lg"
                                                                                    onClick={profileMatchFilters.handleResetFilters}
                                                                                    disabled={profileMatchFilters.isLoading}
                                                                                >
                                                                                    <RotateCcw className="mr-1 h-4 w-4" />
                                                                                    Réinitialiser
                                                                                </Button>
                                                                            </>
                                                                        )}
                                                                    </MatchResultsToolbar>
                                                                    {canFilterMatchmaking && (
                                                                        <MatchmakingFiltersSheet filtersState={profileMatchFilters} gender={user?.gender} />
                                                                    )}
                                                                    {profileResultsBrowser.hasCriteria && profileResultsBrowser.total === 0 && !profileResultsBrowser.loading && (
                                                                        <p className="mt-4 text-center text-sm text-gray-500">
                                                                            Aucun profil ne correspond à cette recherche.
                                                                        </p>
                                                                    )}
                                                                </div>
                                                            )}
                                                            {memberProposition?.exists &&
                                                            (!staffMatchmakingRows || staffMatchmakingRows.length === 0) ? (
                                                                <div className="space-y-3 py-6 text-center">
                                                                    <p className="text-gray-600">
                                                                        Une proposition est en cours, mais aucun profil compatible n’a été
                                                                        chargé. Actualisez la page.
                                                                    </p>
                                                                    <Button
                                                                        type="button"
                                                                        variant="outline"
                                                                        onClick={() =>
                                                                            router.reload({
                                                                                only: ['matchmakingResults', 'memberProposition', 'latestMemberProposition', 'memberRdv', 'memberFailedRdv'],
                                                                            })
                                                                        }
                                                                    >
                                                                        Actualiser
                                                                    </Button>
                                                                </div>
                                                            ) : showStaffActivePairMissingInList ? (
                                                                <div className="space-y-3 py-6 text-center">
                                                                    <p className="text-gray-600">
                                                                        Le profil partenaire de la proposition/RDV en cours n’apparaît pas dans
                                                                        cette liste. Ajustez les critères ou actualisez.
                                                                    </p>
                                                                    <Button
                                                                        type="button"
                                                                        variant="outline"
                                                                        onClick={() =>
                                                                            router.reload({
                                                                                only: ['matchmakingResults', 'memberProposition', 'latestMemberProposition', 'memberRdv', 'memberFailedRdv'],
                                                                            })
                                                                        }
                                                                    >
                                                                        Actualiser
                                                                    </Button>
                                                                </div>
                                                            ) : isEnrichedStaffMatchmaking || (viewerIsMatchmaker && profileResultsBrowser.serverMode) ? (
                                                                <div className="grid gap-4 grid-cols-[repeat(auto-fill,minmax(min(100%,max(17rem,calc((100%-2rem)/3))),1fr))]">
                                                                    {profileResultsBrowser.pageRows.map((match) => {
                                                                        const isActivePairCard =
                                                                            Boolean(memberProposition?.exists || memberRdv?.exists) &&
                                                                            Number(match.user?.id) ===
                                                                                lockedPairCounterpartIdProfile;
                                                                        return (
                                                                            <MatchResultMatchCard
                                                                                key={match.user.id}
                                                                                match={match}
                                                                                compactTypography
                                                                                onCardClick={() =>
                                                                                    window.open(
                                                                                        `/staff/match/results/${user.id}`,
                                                                                        '_blank',
                                                                                        'noopener,noreferrer',
                                                                                    )
                                                                                }
                                                                                onOpenPropose={proposeFlow.openProposeModal}
                                                                                onOpenRequest={proposeFlow.openRequestModal}
                                                                                onCancelProposition={handleProfileMatchCancel}
                                                                                cancellingPropositionId={profileMmCancellingId}
                                                                                onOpenRespondDialog={(propositionId) =>
                                                                                    setProfileRespondDialog({
                                                                                        open: true,
                                                                                        propositionId,
                                                                                    })
                                                                                }
                                                                                referenceActivePairMode={isActivePairCard}
                                                                                referencePendingResponsePropositionId={
                                                                                    isActivePairCard
                                                                                        ? memberProposition?.pending_response_proposition_id ??
                                                                                          null
                                                                                        : null
                                                                                }
                                                                                activePairCancelPropositionId={
                                                                                    isActivePairCard
                                                                                        ? match.cancellable_proposition?.id ??
                                                                                          memberProposition?.proposition_id ??
                                                                                          null
                                                                                        : null
                                                                                }
                                                                                activePairStatus={
                                                                                    isActivePairCard
                                                                                        ? getEngagedPairStatusLabel(user?.id, match.user?.id, memberProposition, memberRdv)
                                                                                        : null
                                                                                }
                                                                            />
                                                                        );
                                                                    })}
                                                                </div>
                                                            ) : (
                                                                <div className="grid gap-4 grid-cols-[repeat(auto-fill,minmax(min(100%,max(17rem,calc((100%-2rem)/3))),1fr))]">
                                                                    {profileResultsBrowser.pageRows.map((match) => (
                                                                        <Card
                                                                            key={match.user.id}
                                                                            className="hover:shadow-md transition-shadow"
                                                                        >
                                                                            <CardContent className="p-4">
                                                                                <div className="mb-3 flex flex-wrap items-start gap-3">
                                                                                    <div className="flex min-w-[min(100%,10.5rem)] flex-1 items-start gap-3">
                                                                                        <img
                                                                                            src={getMatchProfilePicture(match.user, match.profile)}
                                                                                            alt={match.user.name}
                                                                                            className="h-12 w-12 shrink-0 rounded-full object-cover"
                                                                                        />
                                                                                        <div className="min-w-0 flex-1">
                                                                                            <h4 className="text-sm font-semibold">
                                                                                                <ProfileLink user={match.user} />
                                                                                            </h4>
                                                                                            <p className="truncate text-xs text-gray-500">
                                                                                                {match.user.email}
                                                                                            </p>
                                                                                        </div>
                                                                                    </div>
                                                                                    <Badge
                                                                                        variant="outline"
                                                                                        className={`${getScoreColor(match.score)} ml-auto shrink-0 text-xs font-semibold`}
                                                                                    >
                                                                                        {Number(match.score).toFixed(1)}%
                                                                                    </Badge>
                                                                                </div>
                                                                                <div className="space-y-1.5 text-xs text-gray-600">
                                                                                    {getAge(match.profile) && (
                                                                                        <div className="flex items-center gap-1">
                                                                                            <Calendar className="h-3 w-3" />
                                                                                            <span>{getAge(match.profile)} ans</span>
                                                                                        </div>
                                                                                    )}
                                                                                    <div className="flex items-center gap-1">
                                                                                        <MapPin className="h-3 w-3" />
                                                                                        <span className="truncate">
                                                                                            {getLocation(match.profile)}
                                                                                        </span>
                                                                                    </div>
                                                                                    <div className="flex items-center gap-1">
                                                                                        <UserCheck className="h-3 w-3" />
                                                                                        <span className="truncate">
                                                                                            {match.assigned_matchmaker
                                                                                                ? `Assigné à : ${match.assigned_matchmaker.name}`
                                                                                                : 'Non assigné'}
                                                                                            {match.agency?.name ? ` · ${match.agency.name}` : ''}
                                                                                        </span>
                                                                                    </div>
                                                                                    {match.outside_compatible && (
                                                                                        <div className="text-gray-500 italic">Hors résultats compatibles</div>
                                                                                    )}
                                                                                    {match.restriction && (
                                                                                        <div className="rounded border border-amber-300 bg-amber-50 px-2 py-1 font-medium text-amber-900">
                                                                                            {match.restriction.label}
                                                                                        </div>
                                                                                    )}
                                                                                    {match.profile.niveau_etudes && (
                                                                                        <div className="flex items-center gap-1">
                                                                                            <GraduationCap className="h-3 w-3" />
                                                                                            <span className="truncate">
                                                                                                {match.profile.niveau_etudes}
                                                                                            </span>
                                                                                        </div>
                                                                                    )}
                                                                                    {match.profile.situation_professionnelle && (
                                                                                        <div className="flex items-center gap-1">
                                                                                            <Briefcase className="h-3 w-3" />
                                                                                            <span className="truncate">
                                                                                                {
                                                                                                    match.profile
                                                                                                        .situation_professionnelle
                                                                                                }
                                                                                            </span>
                                                                                        </div>
                                                                                    )}
                                                                                </div>
                                                                                <div className="mt-3 border-t pt-3">
                                                                                    <Button
                                                                                        variant="outline"
                                                                                        size="sm"
                                                                                        className="w-full text-xs"
                                                                                        onClick={() =>
                                                                                            window.open(
                                                                                                `/profile/${match.user.username || match.user.id}`,
                                                                                                '_blank',
                                                                                                'noopener,noreferrer',
                                                                                            )
                                                                                        }
                                                                                    >
                                                                                        <User className="mr-1 h-3 w-3" />
                                                                                        Voir le profil
                                                                                    </Button>
                                                                                </div>
                                                                            </CardContent>
                                                                        </Card>
                                                                    ))}
                                                                </div>
                                                            )}
                                                            <MatchResultsPagination browser={profileResultsBrowser} />
                                                        </CardContent>
                                                    </Card>
                                                )}
                                            </div>
                                        )}

                                        {/* Photos Tab (reuse existing photos tab) */}
                                        {activeMatchmakerTab === 'photos' && (
                                            <div className="mt-6 space-y-6">
                                                <Card className="border-gray-200 bg-white">
                                                    <CardContent className="p-6">
                                                        <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold text-gray-900">
                                                            <Image className="h-5 w-5 text-red-600" />
                                                            Photos
                                                        </h3>
                                                        {photos && photos.length > 0 ? (
                                                            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
                                                                {photos.map((photo) => (
                                                                    <div
                                                                        key={photo.id}
                                                                        className="group relative aspect-square overflow-hidden rounded-lg border border-gray-200 bg-gray-100"
                                                                    >
                                                                        <img
                                                                            src={photo.url}
                                                                            alt={photo.file_name || 'User photo'}
                                                                            className="h-full w-full object-cover"
                                                                        />
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        ) : (
                                                            <div className="py-12 text-center text-gray-500">
                                                                <Image className="mx-auto mb-4 h-12 w-12 text-gray-400" />
                                                                <p>Aucune photo téléchargée</p>
                                                            </div>
                                                        )}
                                                    </CardContent>
                                                </Card>
                                            </div>
                                        )}

                                        {/* Likes Tab (placeholder) */}
                                        {activeMatchmakerTab === 'likes' && (
                                            <div className="mt-6 space-y-4">
                                                <Card className="border-gray-200 bg-white">
                                                    <CardContent className="p-6">
                                                        <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold text-gray-900">
                                                            <ThumbsUp className="h-5 w-5 text-red-600" />
                                                            J'aimes
                                                        </h3>
                                                        <p className="text-gray-500">Fonctionnalité à venir</p>
                                                    </CardContent>
                                                </Card>
                                            </div>
                                        )}
                                </div>
                            )}

                            <Tabs
                                value={activeTab}
                                onValueChange={setActiveTab}
                                className={
                                    userRole === 'matchmaker' || userRole === 'admin' || userRole === 'manager'
                                        ? 'w-full overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm'
                                        : 'w-full'
                                }
                            >
                                {/* Tabs for regular users */}
                                {userRole === 'user' && (
                                    <TabsList
                                        className={`grid h-auto w-full rounded-none border-b bg-white p-0 ${
                                            canViewNotes && canViewPhotos
                                                ? 'grid-cols-5'
                                                : canViewNotes
                                                  ? 'grid-cols-4'
                                                  : canViewPhotos
                                                    ? 'grid-cols-4'
                                                    : 'grid-cols-3'
                                        }`}
                                    >
                                        <TabsTrigger
                                            value="personal"
                                            className={tabActiveClassName}
                                        >
                                            Informations personnelles
                                        </TabsTrigger>
                                        <TabsTrigger
                                            value="lifestyle"
                                            className={tabActiveClassName}
                                        >
                                            Mode de vie
                                        </TabsTrigger>
                                        <TabsTrigger
                                            value="partner"
                                            className={tabActiveClassName}
                                        >
                                            Profil recherché
                                        </TabsTrigger>
                                        {canViewPhotos && (
                                            <TabsTrigger
                                                value="photos"
                                                className={tabActiveClassName}
                                            >
                                                Photos
                                            </TabsTrigger>
                                        )}
                                        {canViewNotes && (
                                            <TabsTrigger
                                                value="notes"
                                                className={tabActiveClassName}
                                            >
                                                {canViewEvaluation ? 'Notes et Évaluation du Matchmaker' : 'Notes du Matchmaker'}
                                            </TabsTrigger>
                                        )}
                                    </TabsList>
                                )}

                                {/* Tabs for matchmaker/admin/manager */}
                                {(userRole === 'matchmaker' || userRole === 'admin' || userRole === 'manager') && (
                                    <TabsList className="flex h-auto w-full justify-start gap-8 rounded-none border-b border-gray-200 bg-white px-2 pt-1 shadow-none">
                                        <TabsTrigger value="info" className={staffTabTriggerClassName}>
                                            Informations
                                        </TabsTrigger>
                                        <TabsTrigger value="posts" className={staffTabTriggerClassName}>
                                            Posts
                                        </TabsTrigger>
                                    </TabsList>
                                )}

                                {/* Tab: Informations for matchmaker/admin/manager */}
                                {(userRole === 'matchmaker' || userRole === 'admin' || userRole === 'manager') && (
                                    <TabsContent value="info" className="mt-0 space-y-4 bg-gray-50 p-4 sm:p-5">
                                        {userRole === 'matchmaker' && user?.matchmaker_bio && (
                                            <Card className="rounded-xl border-0 bg-white shadow-sm">
                                                <CardContent className="p-5 sm:p-6">
                                                    <div className="mb-4 flex items-center gap-3">
                                                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-green-100">
                                                            <User className="h-5 w-5 text-green-700" strokeWidth={2} aria-hidden />
                                                        </div>
                                                        <h3 className="text-lg font-bold text-gray-900">Bio</h3>
                                                    </div>
                                                    <p className="leading-relaxed text-gray-700">{user.matchmaker_bio}</p>
                                                </CardContent>
                                            </Card>
                                        )}

                                        <Card className="rounded-xl border-0 bg-white shadow-sm">
                                            <CardContent className="p-5 sm:p-6">
                                                <div className="mb-5 flex items-center gap-3">
                                                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-green-100">
                                                        <User className="h-5 w-5 text-green-700" strokeWidth={2} aria-hidden />
                                                    </div>
                                                    <h3 className="text-lg font-bold text-gray-900">Informations de contact</h3>
                                                </div>

                                                <div className="grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2">
                                                    <StaffContactField icon={User} label="Nom">
                                                        {user?.name || '—'}
                                                    </StaffContactField>
                                                    <StaffContactField icon={Mail} label="Email">
                                                        {user?.email || '—'}
                                                    </StaffContactField>
                                                    <StaffContactField icon={Phone} label="Téléphone">
                                                        {user?.phone || '—'}
                                                    </StaffContactField>
                                                    <StaffContactField icon={MapPin} label="Localisation">
                                                        {user?.city && user?.country
                                                            ? `${user.city}, ${user.country}`
                                                            : user?.city || user?.country || '—'}
                                                    </StaffContactField>
                                                    {user?.agency && (
                                                        <StaffContactField icon={Building2} label="Agence" valueClassName="text-gray-900">
                                                            {user.agency.id ? (
                                                                <a
                                                                    href={`/agencies/${user.agency.id}`}
                                                                    className="font-semibold text-gray-900 transition-colors hover:text-[#890505] hover:underline"
                                                                >
                                                                    {user.agency.name || '—'}
                                                                </a>
                                                            ) : (
                                                                user.agency.name || '—'
                                                            )}
                                                        </StaffContactField>
                                                    )}
                                                    <StaffContactField icon={ShieldCheck} label="Rôle">
                                                        {roleLabel || userRole || '—'}
                                                    </StaffContactField>
                                                </div>
                                            </CardContent>
                                        </Card>

                                        {canSeePerformance && staffPerformance && (
                                            <Card className="rounded-xl border-0 bg-white shadow-sm">
                                                <CardContent className="p-5 sm:p-6">
                                                    <div className="mb-5">
                                                        <h3 className="text-lg font-bold text-gray-900">Performance</h3>
                                                        <p className="mt-1 text-sm text-gray-500">{staffPerformanceSubtitle}</p>
                                                    </div>

                                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                                        <StaffPerformanceMetricTile
                                                            icon={User}
                                                            value={staffPerformance.prospects}
                                                            target={null}
                                                            label="Prospects actifs"
                                                            theme={{
                                                                bg: 'bg-violet-50',
                                                                accentText: 'text-violet-600',
                                                            }}
                                                        />
                                                        <StaffPerformanceMetricTile
                                                            icon={Users}
                                                            value={staffPerformance.membres}
                                                            target={staffPerformance.target_membres}
                                                            label="Membres validés"
                                                            formatTarget={(t) => String(t)}
                                                            theme={{
                                                                bg: 'bg-green-50',
                                                                accentText: 'text-green-600',
                                                            }}
                                                        />
                                                        <StaffPerformanceMetricTile
                                                            icon={ShoppingCart}
                                                            value={staffPerformance.ventes}
                                                            target={staffPerformance.target_ventes}
                                                            label="Ventes du mois"
                                                            formatValue={formatStaffVentes}
                                                            formatTarget={formatStaffVentesTarget}
                                                            theme={{
                                                                bg: 'bg-sky-50',
                                                                accentText: 'text-sky-600',
                                                            }}
                                                        />
                                                        <StaffPerformanceMetricTile
                                                            icon={Calendar}
                                                            value={staffPerformance.rdv}
                                                            target={null}
                                                            label="RDV ce mois"
                                                            theme={{
                                                                bg: 'bg-orange-50',
                                                                accentText: 'text-orange-500',
                                                            }}
                                                        />
                                                    </div>
                                                </CardContent>
                                            </Card>
                                        )}
                                    </TabsContent>
                                )}

                                {/* Posts Tab for matchmaker/admin/manager */}
                                {(userRole === 'matchmaker' || userRole === 'admin' || userRole === 'manager') && (
                                    <TabsContent value="posts" className="mt-0 bg-gray-50 p-4 sm:p-5">
                                        <Card className="rounded-xl border-0 bg-white shadow-sm">
                                            <CardContent className="p-5 sm:p-6">
                                                <div className="mb-5 flex items-center gap-3">
                                                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-green-100">
                                                        <FileText className="h-5 w-5 text-green-700" strokeWidth={2} aria-hidden />
                                                    </div>
                                                    <h3 className="text-lg font-bold text-gray-900">
                                                        {t('profile.userProfile.posts')}
                                                    </h3>
                                                </div>
                                                {isOwnProfile && (userRole === 'matchmaker' || userRole === 'admin' || userRole === 'manager') && (
                                                    <div className="mb-4">
                                                        <CreatePost />
                                                    </div>
                                                )}

                                                {/* Display Posts */}
                                                {user.posts && user.posts.length > 0 ? (
                                                    <div className="space-y-4">
                                                        {user.posts.map((post) => (
                                                            <PostCard key={post.id} post={post} />
                                                        ))}
                                                    </div>
                                                ) : (
                                                    <div className="py-8 text-center text-gray-500">
                                                        {isOwnProfile ? t('profile.userProfile.shareFirstPost') : t('profile.userProfile.noPostsYet')}
                                                    </div>
                                                )}
                                            </CardContent>
                                        </Card>
                                    </TabsContent>
                                )}

                                {/* Tab 1: Informations personnelles - Only for users */}
                                {userRole === 'user' && (
                                    <TabsContent value="personal" className="mt-6 space-y-6">
                                        {/* About Me Description */}
                                        {profile?.apropos_description && (
                                            <Card className="border-gray-200 bg-white">
                                                <CardContent className="p-6">
                                                    <h3 className="mb-4 text-lg font-semibold text-gray-900">À propos de moi</h3>
                                                    <div>
                                                        <label className="mb-1 block text-sm font-medium text-gray-700">
                                                            {t('profile.userProfile.aboutMe')}
                                                        </label>
                                                        <textarea
                                                            value={profile.apropos_description}
                                                            disabled
                                                            rows={6}
                                                            className="w-full rounded-lg border-2 border-red-500 bg-gray-50 px-4 py-3 text-gray-700 disabled:cursor-not-allowed"
                                                        />
                                                    </div>
                                                </CardContent>
                                            </Card>
                                        )}

                                        {/* Basic Information */}
                                        <Card className="border-gray-200 bg-white">
                                            <CardContent className="p-6">
                                                <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold text-gray-900">
                                                    <User className="h-5 w-5 text-[#096725]" />
                                                    {t('profile.userProfile.basicInfo')}
                                                </h3>
                                                <div className="space-y-6">
                                                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                                    <div>
                                                            <label className="mb-1 block text-sm font-medium text-gray-700">
                                                            {t('profile.userProfile.matrimonialSituation')}
                                                            </label>
                                                            <input
                                                                type="text"
                                                                value={user?.profile?.etat_matrimonial || ''}
                                                                disabled
                                                                className="w-full rounded-lg border-2 border-red-500 bg-gray-50 px-4 py-3 text-gray-700 disabled:cursor-not-allowed"
                                                            />
                                                    </div>
                                                    <div>
                                                            <label className="mb-1 block text-sm font-medium text-gray-700">
                                                                {t('profile.userProfile.haveChildren')}
                                                            </label>
                                                            <input
                                                                type="text"
                                                                value={
                                                                    user?.profile?.has_children == 1
                                                                ? `${t('profile.yes')}${user?.profile?.children_count ? ` (${user.profile.children_count})` : ''}`
                                                                : user?.profile?.has_children == 0
                                                                  ? t('profile.no')
                                                                          : ''
                                                                }
                                                                disabled
                                                                className="w-full rounded-lg border-2 border-red-500 bg-gray-50 px-4 py-3 text-gray-700 disabled:cursor-not-allowed"
                                                            />
                                                    </div>
                                                    <div>
                                                            <label className="mb-1 block text-sm font-medium text-gray-700">
                                                                {t('profile.userProfile.educationLevel')}
                                                            </label>
                                                            <input
                                                                type="text"
                                                                value={user?.profile?.niveau_etudes || ''}
                                                                disabled
                                                                className="w-full rounded-lg border-2 border-red-500 bg-gray-50 px-4 py-3 text-gray-700 disabled:cursor-not-allowed"
                                                            />
                                                    </div>
                                                    <div>
                                                            <label className="mb-1 block text-sm font-medium text-gray-700">
                                                            {t('profile.userProfile.professionalSituation')}
                                                            </label>
                                                            <input
                                                                type="text"
                                                                value={user?.profile?.situation_professionnelle || ''}
                                                                disabled
                                                                className="w-full rounded-lg border-2 border-red-500 bg-gray-50 px-4 py-3 text-gray-700 disabled:cursor-not-allowed"
                                                            />
                                                    </div>
                                                    <div>
                                                            <label className="mb-1 block text-sm font-medium text-gray-700">
                                                                {t('profile.userProfile.activitySector')}
                                                            </label>
                                                            <input
                                                                type="text"
                                                                value={user?.profile?.secteur || ''}
                                                                disabled
                                                                className="w-full rounded-lg border-2 border-red-500 bg-gray-50 px-4 py-3 text-gray-700 disabled:cursor-not-allowed"
                                                            />
                                                    </div>
                                                    <div>
                                                            <label className="mb-1 block text-sm font-medium text-gray-700">
                                                                {t('profile.userProfile.monthlyIncome')}
                                                            </label>
                                                            <input
                                                                type="text"
                                                                value={user?.profile?.revenu || ''}
                                                                disabled
                                                                className="w-full rounded-lg border-2 border-red-500 bg-gray-50 px-4 py-3 text-gray-700 disabled:cursor-not-allowed"
                                                            />
                                                    </div>
                                                    <div>
                                                            <label className="mb-1 block text-sm font-medium text-gray-700">
                                                                {t('profile.userProfile.height')}
                                                            </label>
                                                            <input
                                                                type="text"
                                                                value={user?.profile?.taille ? `${user.profile.taille} cm` : ''}
                                                                disabled
                                                                className="w-full rounded-lg border-2 border-red-500 bg-gray-50 px-4 py-3 text-gray-700 disabled:cursor-not-allowed"
                                                            />
                                                    </div>
                                                    <div>
                                                            <label className="mb-1 block text-sm font-medium text-gray-700">
                                                                {t('profile.userProfile.weight')}
                                                            </label>
                                                            <input
                                                                type="text"
                                                                value={user?.profile?.poids ? `${user.profile.poids} kg` : ''}
                                                                disabled
                                                                className="w-full rounded-lg border-2 border-red-500 bg-gray-50 px-4 py-3 text-gray-700 disabled:cursor-not-allowed"
                                                            />
                                                    </div>
                                                    <div>
                                                            <label className="mb-1 block text-sm font-medium text-gray-700">Origine</label>
                                                            <input
                                                                type="text"
                                                                value={user?.profile?.origine || ''}
                                                                disabled
                                                                className="w-full rounded-lg border-2 border-red-500 bg-gray-50 px-4 py-3 text-gray-700 disabled:cursor-not-allowed"
                                                            />
                                                    </div>
                                                    <div>
                                                            <label className="mb-1 block text-sm font-medium text-gray-700">Pays de résidence</label>
                                                            <input
                                                                type="text"
                                                                value={user?.profile?.pays_residence || ''}
                                                                disabled
                                                                className="w-full rounded-lg border-2 border-red-500 bg-gray-50 px-4 py-3 text-gray-700 disabled:cursor-not-allowed"
                                                            />
                                                    </div>
                                                    <div>
                                                            <label className="mb-1 block text-sm font-medium text-gray-700">Ville de résidence</label>
                                                            <input
                                                                type="text"
                                                                value={user?.profile?.ville_residence || ''}
                                                                disabled
                                                                className="w-full rounded-lg border-2 border-red-500 bg-gray-50 px-4 py-3 text-gray-700 disabled:cursor-not-allowed"
                                                            />
                                                    </div>
                                                    <div>
                                                            <label className="mb-1 block text-sm font-medium text-gray-700">Pays d'origine</label>
                                                            <input
                                                                type="text"
                                                                value={user?.profile?.pays_origine || ''}
                                                                disabled
                                                                className="w-full rounded-lg border-2 border-red-500 bg-gray-50 px-4 py-3 text-gray-700 disabled:cursor-not-allowed"
                                                            />
                                                    </div>
                                                    <div>
                                                            <label className="mb-1 block text-sm font-medium text-gray-700">Ville d'origine</label>
                                                            <input
                                                                type="text"
                                                                value={user?.profile?.ville_origine || ''}
                                                                disabled
                                                                className="w-full rounded-lg border-2 border-red-500 bg-gray-50 px-4 py-3 text-gray-700 disabled:cursor-not-allowed"
                                                            />
                                                    </div>
                                                    <div>
                                                            <label className="mb-1 block text-sm font-medium text-gray-700">Religion</label>
                                                            <input
                                                                type="text"
                                                                value={user?.profile?.religion || ''}
                                                                disabled
                                                                className="w-full rounded-lg border-2 border-red-500 bg-gray-50 px-4 py-3 text-gray-700 disabled:cursor-not-allowed"
                                                            />
                                                    </div>
                                                    <div>
                                                            <label className="mb-1 block text-sm font-medium text-gray-700">Logement</label>
                                                            <input
                                                                type="text"
                                                                value={user?.profile?.logement || ''}
                                                                disabled
                                                                className="w-full rounded-lg border-2 border-red-500 bg-gray-50 px-4 py-3 text-gray-700 disabled:cursor-not-allowed"
                                                            />
                                                        </div>
                                                    </div>
                                                </div>
                                            </CardContent>
                                        </Card>

                                        {propositionToRespond && (
                                            <Card className="border border-rose-100/60 bg-rose-50/30">
                                                <CardContent className="p-6">
                                                    <h3 className="mb-2 text-center text-lg font-semibold text-rose-900">
                                                        Proposition en attente
                                                    </h3>
                                                    <p className="mb-4 text-center text-sm text-muted-foreground">
                                                        Votre matchmaker vous a proposé un profil. Consultez la proposition et
                                                        répondez depuis la page dédiée.
                                                    </p>
                                                    <div className="flex justify-center">
                                                        <Button
                                                            type="button"
                                                            className="bg-[#890505] text-white hover:bg-[#721f2b]"
                                                            onClick={() => router.visit(`/propositions/${propositionToRespond.id}`)}
                                                        >
                                                            Voir la proposition
                                                        </Button>
                                                    </div>
                                                </CardContent>
                                            </Card>
                                        )}
                                    </TabsContent>
                                )}

                                {/* Tab 2: Mode de vie - Only for users */}
                                {userRole === 'user' && (
                                    <TabsContent value="lifestyle" className="mt-6 space-y-6">
                                        {/* Lifestyle Information */}
                                        <Card className="border-gray-200 bg-white">
                                            <CardContent className="p-6">
                                                <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold text-gray-900">
                                                    <Heart className="h-5 w-5 text-[#ff343a]" />
                                                    Mode de vie & Santé
                                                </h3>
                                                <div className="space-y-6">
                                                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                                        <div className="md:col-span-2">
                                                            <label className="mb-2 block text-sm font-medium text-gray-700">
                                                            {t('profile.healthSituation', { defaultValue: 'Situation de santé' })}
                                                            </label>
                                                            <div className="grid grid-cols-2 gap-3 rounded-lg border-2 border-red-500 bg-gray-50 p-4">
                                                            {(() => {
                                                                const situationSante = user?.profile?.situation_sante;
                                                                    const situations = Array.isArray(situationSante) ? situationSante : (situationSante ? [situationSante] : []);
                                                                    
                                                                    const allOptions = [
                                                                        { value: 'sante_tres_bonne', label: t('profile.healthSituationVeryGood', { defaultValue: 'Santé très bonne' }) },
                                                                        { value: 'maladie_chronique', label: t('profile.healthSituationChronicDisease', { defaultValue: 'Maladie chronique' }) },
                                                                        { value: 'personne_handicap', label: t('profile.healthSituationDisabled', { defaultValue: 'Personne en situation de handicap' }) },
                                                                        { value: 'non_voyant_malvoyant', label: t('profile.healthSituationBlindLowVision', { defaultValue: 'Non voyant / Malvoyant' }) },
                                                                        { value: 'cecite_totale', label: t('profile.healthSituationTotalBlindness', { defaultValue: 'مكفوف (Cécité totale)' }) },
                                                                        { value: 'troubles_psychiques', label: t('profile.healthSituationMentalDisorder', { defaultValue: 'Troubles psychiques' }) },
                                                                        { value: 'autres', label: t('profile.healthSituationOther', { defaultValue: 'Autres' }) },
                                                                    ];

                                                                    return allOptions.map((option) => {
                                                                        const isChecked = situations.includes(option.value);
                                                                        return (
                                                                            <label key={option.value} className="flex items-center gap-2 cursor-default">
                                                                                <input
                                                                                    type="checkbox"
                                                                                    checked={isChecked}
                                                                                    disabled
                                                                                    className="h-4 w-4 rounded border-gray-300 checked:bg-green-600 checked:border-green-600 focus:ring-green-500 disabled:cursor-not-allowed disabled:opacity-100"
                                                                                    style={{ accentColor: '#16a34a' }}
                                                                                />
                                                                                <span className="text-sm text-gray-700">{option.label}</span>
                                                                            </label>
                                                                        );
                                                                    });
                                                            })()}
                                                        </div>
                                                    </div>
                                                    <div>
                                                            <label className="mb-1 block text-sm font-medium text-gray-700">
                                                                {t('profile.userProfile.healthStatus')}
                                                            </label>
                                                            <textarea
                                                                value={user?.profile?.etat_sante || ''}
                                                                disabled
                                                                rows={3}
                                                                className="w-full rounded-lg border-2 border-red-500 bg-gray-50 px-4 py-3 text-gray-700 disabled:cursor-not-allowed"
                                                            />
                                                    </div>
                                                    <div>
                                                            <label className="mb-1 block text-sm font-medium text-gray-700">
                                                                {t('profile.smoker')}
                                                            </label>
                                                            <input
                                                                type="text"
                                                                value={user?.profile?.fumeur || ''}
                                                                disabled
                                                                className="w-full rounded-lg border-2 border-red-500 bg-gray-50 px-4 py-3 text-gray-700 disabled:cursor-not-allowed"
                                                            />
                                                    </div>
                                                    <div>
                                                            <label className="mb-1 block text-sm font-medium text-gray-700">
                                                                {t('profile.drinker')}
                                                            </label>
                                                            <input
                                                                type="text"
                                                                value={user?.profile?.buveur || ''}
                                                                disabled
                                                                className="w-full rounded-lg border-2 border-red-500 bg-gray-50 px-4 py-3 text-gray-700 disabled:cursor-not-allowed"
                                                            />
                                                    </div>
                                                    <div>
                                                            <label className="mb-1 block text-sm font-medium text-gray-700">
                                                                {t('profile.sport')}
                                                            </label>
                                                            <input
                                                                type="text"
                                                                value={user?.profile?.sport || ''}
                                                                disabled
                                                                className="w-full rounded-lg border-2 border-red-500 bg-gray-50 px-4 py-3 text-gray-700 disabled:cursor-not-allowed"
                                                            />
                                                    </div>
                                                    <div>
                                                            <label className="mb-1 block text-sm font-medium text-gray-700">
                                                                {t('profile.motorized')}
                                                            </label>
                                                            <input
                                                                type="text"
                                                                value={user?.profile?.motorise || ''}
                                                                disabled
                                                                className="w-full rounded-lg border-2 border-red-500 bg-gray-50 px-4 py-3 text-gray-700 disabled:cursor-not-allowed"
                                                            />
                                                    </div>
                                                    <div className="md:col-span-2">
                                                            <label className="mb-1 block text-sm font-medium text-gray-700">
                                                                {t('profile.hobbies')}
                                                            </label>
                                                            <input
                                                                type="text"
                                                                value={user?.profile?.loisirs || ''}
                                                                disabled
                                                                className="w-full rounded-lg border-2 border-red-500 bg-gray-50 px-4 py-3 text-gray-700 disabled:cursor-not-allowed"
                                                            />
                                                    </div>
                                                    </div>

                                                    {/* Female-only fields */}
                                                    {user?.gender === 'female' && (
                                                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                                            {/* 1. Voile */}
                                                            <div>
                                                                <label className="mb-1 block text-sm font-medium text-gray-700">
                                                                    {t('profile.veil')}
                                                                </label>
                                                                <input
                                                                    type="text"
                                                                    value={(() => {
                                                                        const veil = user?.profile?.veil;
                                                                        if (!veil) return '';
                                                                        const translations = {
                                                                            veiled: t('profile.veiled'),
                                                                            non_veiled: t('profile.nonVeiled'),
                                                                        };
                                                                        return translations[veil] || veil;
                                                                    })()}
                                                                    disabled
                                                                    className="w-full rounded-lg border-2 border-red-500 bg-gray-50 px-4 py-3 text-gray-700 disabled:cursor-not-allowed"
                                                                />
                                                            </div>

                                                            {/* 2. Souhait de porter un voile particulier */}
                                                            <div>
                                                                <label className="mb-1 block text-sm font-medium text-gray-700">
                                                                    {t('profile.specificVeilWish')}
                                                                </label>
                                                                <input
                                                                    type="text"
                                                                    value={(() => {
                                                                        const specificVeilWish = user?.profile?.specific_veil_wish;
                                                                        if (!specificVeilWish) return '';
                                                                        const translations = {
                                                                            hijab: t('profile.veilHijab'),
                                                                            niqab: t('profile.veilNiqab'),
                                                                            neither: t('profile.veilNeither'),
                                                                        };
                                                                        return translations[specificVeilWish] || specificVeilWish;
                                                                    })()}
                                                                    disabled
                                                                    className="w-full rounded-lg border-2 border-red-500 bg-gray-50 px-4 py-3 text-gray-700 disabled:cursor-not-allowed"
                                                                />
                                                            </div>

                                                            {/* 3. Acceptation du niqab */}
                                                            <div>
                                                                <label className="mb-1 block text-sm font-medium text-gray-700">
                                                                    {t('profile.niqabAcceptance')}
                                                                </label>
                                                                <input
                                                                    type="text"
                                                                    value={(() => {
                                                                        const niqabAcceptance = user?.profile?.niqab_acceptance;
                                                                        if (!niqabAcceptance) return '';
                                                                        const translations = {
                                                                            yes: t('profile.yes'),
                                                                            no: t('profile.no'),
                                                                            to_discuss: t('profile.toDiscuss'),
                                                                        };
                                                                        return translations[niqabAcceptance] || niqabAcceptance;
                                                                    })()}
                                                                    disabled
                                                                    className="w-full rounded-lg border-2 border-red-500 bg-gray-50 px-4 py-3 text-gray-700 disabled:cursor-not-allowed"
                                                                />
                                                            </div>

                                                            {/* 4. Polygamie */}
                                                            <div>
                                                                <label className="mb-1 block text-sm font-medium text-gray-700">
                                                                    {t('profile.polygamy')}
                                                                </label>
                                                                <input
                                                                    type="text"
                                                                    value={(() => {
                                                                        const polygamy = user?.profile?.polygamy;
                                                                        if (!polygamy) return '';
                                                                        const translations = {
                                                                            accepted: t('profile.accepted'),
                                                                            not_accepted: t('profile.notAccepted'),
                                                                            to_discuss: t('profile.toDiscuss'),
                                                                        };
                                                                        return translations[polygamy] || polygamy;
                                                                    })()}
                                                                    disabled
                                                                    className="w-full rounded-lg border-2 border-red-500 bg-gray-50 px-4 py-3 text-gray-700 disabled:cursor-not-allowed"
                                                                />
                                                            </div>

                                                            {/* 5. Mariage avec une personne étrangère */}
                                                            <div>
                                                                <label className="mb-1 block text-sm font-medium text-gray-700">
                                                                    {t('profile.foreignMarriage')}
                                                                </label>
                                                                <input
                                                                    type="text"
                                                                    value={(() => {
                                                                        const foreignMarriage = user?.profile?.foreign_marriage;
                                                                        if (!foreignMarriage) return '';
                                                                        const translations = {
                                                                            yes: t('profile.yes'),
                                                                            no: t('profile.no'),
                                                                            maybe_discuss: t('profile.maybeDiscuss'),
                                                                        };
                                                                        return translations[foreignMarriage] || foreignMarriage;
                                                                    })()}
                                                                    disabled
                                                                    className="w-full rounded-lg border-2 border-red-500 bg-gray-50 px-4 py-3 text-gray-700 disabled:cursor-not-allowed"
                                                                />
                                                            </div>

                                                            {/* 6. Travail après le mariage */}
                                                            <div>
                                                                <label className="mb-1 block text-sm font-medium text-gray-700">
                                                                    {t('profile.workAfterMarriage')}
                                                                </label>
                                                                <input
                                                                    type="text"
                                                                    value={(() => {
                                                                        const workAfterMarriage = user?.profile?.work_after_marriage;
                                                                        if (!workAfterMarriage) return '';
                                                                        const translations = {
                                                                            yes: t('profile.yes'),
                                                                            no: t('profile.no'),
                                                                            maybe: t('profile.maybe'),
                                                                            depending_situation: t('profile.dependingOnSituation'),
                                                                        };
                                                                        return translations[workAfterMarriage] || workAfterMarriage;
                                                                    })()}
                                                                    disabled
                                                                    className="w-full rounded-lg border-2 border-red-500 bg-gray-50 px-4 py-3 text-gray-700 disabled:cursor-not-allowed"
                                                                />
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            </CardContent>
                                        </Card>
                                    </TabsContent>
                                )}

                                {/* Tab 3: Profil recherché - Only for users */}
                                {userRole === 'user' && (
                                    <TabsContent value="partner" className="mt-6 space-y-6">
                                        {/* Partner Preferences */}
                                        <Card className="border-gray-200 bg-white">
                                            <CardContent className="p-6">
                                                <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold text-gray-900">
                                                    <Heart className="h-5 w-5 text-[#ff343a]" />
                                                    {t('profile.userProfile.soughtProfile')}
                                                </h3>
                                                <div className="space-y-6">
                                                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                                    <div>
                                                            <label className="mb-1 block text-sm font-medium text-gray-700">
                                                            {t('profile.userProfile.minimumAge')} / {t('profile.maximumAge')}
                                                            </label>
                                                            <input
                                                                type="text"
                                                                value={
                                                                    user?.profile?.age_minimum && user?.profile?.age_maximum
                                                                ? `${user.profile.age_minimum} - ${user.profile.age_maximum} ${t('profile.years')}`
                                                                : user?.profile?.age_minimum
                                                                  ? `${user.profile.age_minimum} ${t('profile.years')}`
                                                                          : ''
                                                                }
                                                                disabled
                                                                className="w-full rounded-lg border-2 border-red-500 bg-gray-50 px-4 py-3 text-gray-700 disabled:cursor-not-allowed"
                                                            />
                                                        </div>
                                                        <div className="md:col-span-2">
                                                            <label className="mb-2 block text-sm font-medium text-gray-700">
                                                            {t('profile.userProfile.matrimonialSituation')}
                                                            </label>
                                                            <div className="grid grid-cols-2 gap-3 rounded-lg border-2 border-red-500 bg-gray-50 p-4">
                                                                {[
                                                                    { value: 'celibataire', label: t('profile.matrimonialSituationSingle') },
                                                                    { value: 'marie', label: t('profile.matrimonialSituationMarried') },
                                                                    { value: 'divorce', label: t('profile.matrimonialSituationDivorced') },
                                                                    { value: 'veuf', label: t('profile.matrimonialSituationWidowed') },
                                                                ].filter((option) => option.value !== 'marie' || user?.gender !== 'male').map((option) => {
                                                                    const selectedValues = Array.isArray(user?.profile?.situation_matrimoniale_recherche)
                                                                        ? user.profile.situation_matrimoniale_recherche
                                                                        : user?.profile?.situation_matrimoniale_recherche
                                                                          ? [user.profile.situation_matrimoniale_recherche]
                                                                          : [];
                                                                    const isChecked = selectedValues.includes(option.value);
                                                                    return (
                                                                        <label key={option.value} className="flex items-center gap-2 cursor-default">
                                                                            <input
                                                                                type="checkbox"
                                                                                checked={isChecked}
                                                                                disabled
                                                                                className="h-4 w-4 rounded border-gray-300 checked:bg-green-600 checked:border-green-600 focus:ring-green-500 disabled:cursor-not-allowed disabled:opacity-100"
                                                                                style={{ accentColor: '#16a34a' }}
                                                                            />
                                                                            <span className="text-sm text-gray-700">{option.label}</span>
                                                                        </label>
                                                                    );
                                                                })}
                                                        </div>
                                                        </div>
                                                        <div className="md:col-span-2">
                                                            <label className="mb-2 block text-sm font-medium text-gray-700">
                                                                {t('profile.soughtCountry')}
                                                            </label>
                                                            {(() => {
                                                                const selectedCountries = Array.isArray(user?.profile?.pays_recherche)
                                                                    ? user.profile.pays_recherche
                                                                    : user?.profile?.pays_recherche
                                                                      ? [user.profile.pays_recherche]
                                                                      : [];
                                                                
                                                                if (selectedCountries.length === 0) {
                                                                    return (
                                                                        <div className="rounded-lg border-2 border-red-500 bg-gray-50 px-4 py-3">
                                                                            <span className="text-sm text-gray-700">—</span>
                                                    </div>
                                                                    );
                                                                }
                                                                
                                                                // Get country names for selected country codes
                                                                const selectedCountryNames = selectedCountries.map((code) => {
                                                                    const country = countries.find((c) => c.iso2 === code);
                                                                    return country ? country.frenchName : code;
                                                                });
                                                                
                                                                return (
                                                                    <div className="grid grid-cols-2 gap-3 rounded-lg border-2 border-red-500 bg-gray-50 p-4">
                                                                        {selectedCountryNames.map((countryName, index) => {
                                                                            const countryCode = selectedCountries[index];
                                                                            return (
                                                                                <label key={countryCode || index} className="flex items-center gap-2 cursor-default">
                                                                                    <input
                                                                                        type="checkbox"
                                                                                        checked={true}
                                                                                        disabled
                                                                                        className="h-4 w-4 rounded border-gray-300 checked:bg-green-600 checked:border-green-600 focus:ring-green-500 disabled:cursor-not-allowed disabled:opacity-100"
                                                                                        style={{ accentColor: '#16a34a' }}
                                                                                    />
                                                                                    <span className="text-sm text-gray-700">{countryName}</span>
                                                                                </label>
                                                                            );
                                                                        })}
                                                        </div>
                                                                );
                                                            })()}
                                                    </div>
                                                        <div className="md:col-span-2">
                                                            <label className="mb-2 block text-sm font-medium text-gray-700">
                                                                {t('profile.userProfile.residenceLocation')}
                                                            </label>
                                                            <div className="grid grid-cols-2 gap-3 rounded-lg border-2 border-red-500 bg-gray-50 p-4 max-h-60 overflow-y-auto">
                                                                {(() => {
                                                                    const villes = user?.profile?.villes_recherche && user?.profile?.villes_recherche.length > 0
                                                                ? (() => {
                                                                              const villesData =
                                                                          typeof user?.profile?.villes_recherche === 'string'
                                                                              ? JSON.parse(user?.profile?.villes_recherche)
                                                                              : user?.profile?.villes_recherche;
                                                                              return Array.isArray(villesData) && villesData.length > 0 ? villesData : [];
                                                                          })()
                                                                        : [];
                                                                    
                                                                    // Get cities from selected countries
                                                                    const selectedCountries = Array.isArray(user?.profile?.pays_recherche)
                                                                        ? user.profile.pays_recherche
                                                                        : user?.profile?.pays_recherche
                                                                          ? [user.profile.pays_recherche]
                                                                          : [];
                                                                    
                                                                    const allCities = [];
                                                                    selectedCountries.forEach((code) => {
                                                                        const countryCities = countryCodeToCities[code] || [];
                                                                        allCities.push(...countryCities);
                                                                    });
                                                                    const uniqueCities = [...new Set(allCities)].sort();
                                                                    
                                                                    // Show selected cities and available cities
                                                                    const citiesToShow = uniqueCities.length > 0 ? uniqueCities : villes;
                                                                    
                                                                    return citiesToShow.length > 0 ? citiesToShow.map((city) => {
                                                                        const isChecked = villes.includes(city);
                                                                        return (
                                                                            <label key={city} className="flex items-center gap-2 cursor-default">
                                                                                <input
                                                                                    type="checkbox"
                                                                                    checked={isChecked}
                                                                                    disabled
                                                                                    className="h-4 w-4 rounded border-gray-300 checked:bg-green-600 checked:border-green-600 focus:ring-green-500 disabled:cursor-not-allowed disabled:opacity-100"
                                                                                    style={{ accentColor: '#16a34a' }}
                                                                                />
                                                                                <span className="text-sm text-gray-700">{city}</span>
                                                                            </label>
                                                                        );
                                                                    }) : (
                                                                        <div className="col-span-2 text-sm text-gray-500">Aucune ville sélectionnée</div>
                                                                    );
                                                                })()}
                                                        </div>
                                                    </div>
                                                    <div>
                                                            <label className="mb-1 block text-sm font-medium text-gray-700">
                                                                {t('profile.userProfile.educationLevel')}
                                                            </label>
                                                            <input
                                                                type="text"
                                                                value={user?.profile?.niveau_etudes_recherche || ''}
                                                                disabled
                                                                className="w-full rounded-lg border-2 border-red-500 bg-gray-50 px-4 py-3 text-gray-700 disabled:cursor-not-allowed"
                                                            />
                                                    </div>
                                                    <div>
                                                            <label className="mb-1 block text-sm font-medium text-gray-700">
                                                                {t('profile.userProfile.employmentStatus')}
                                                            </label>
                                                            <input
                                                                type="text"
                                                                value={user?.profile?.statut_emploi_recherche || ''}
                                                                disabled
                                                                className="w-full rounded-lg border-2 border-red-500 bg-gray-50 px-4 py-3 text-gray-700 disabled:cursor-not-allowed"
                                                            />
                                                    </div>
                                                    <div>
                                                            <label className="mb-1 block text-sm font-medium text-gray-700">
                                                                {t('profile.minimumIncome')}
                                                            </label>
                                                            <input
                                                                type="text"
                                                                value={user?.profile?.revenu_minimum || ''}
                                                                disabled
                                                                className="w-full rounded-lg border-2 border-red-500 bg-gray-50 px-4 py-3 text-gray-700 disabled:cursor-not-allowed"
                                                            />
                                                    </div>
                                                    <div>
                                                            <label className="mb-1 block text-sm font-medium text-gray-700">
                                                                {t('profile.soughtReligion')}
                                                            </label>
                                                            <input
                                                                type="text"
                                                                value={user?.profile?.religion_recherche || ''}
                                                                disabled
                                                                className="w-full rounded-lg border-2 border-red-500 bg-gray-50 px-4 py-3 text-gray-700 disabled:cursor-not-allowed"
                                                            />
                                                    </div>
                                                </div>
                                                {profile?.profil_recherche_description && (
                                                        <div>
                                                            <label className="mb-1 block text-sm font-medium text-gray-700">
                                                                {t('profile.userProfile.description')}
                                                            </label>
                                                            <textarea
                                                                value={profile.profil_recherche_description}
                                                                disabled
                                                                rows={6}
                                                                className="w-full rounded-lg border-2 border-red-500 bg-gray-50 px-4 py-3 text-gray-700 disabled:cursor-not-allowed"
                                                            />
                                                    </div>
                                                )}
                                                </div>
                                            </CardContent>
                                        </Card>

                                    </TabsContent>
                                )}

                                {/* Notes & Evaluation Tab: notes for every staff viewer, evaluation for authorized staff */}
                                {userRole === 'user' && canViewNotes && (
                                    <TabsContent value="notes" className="mt-6 space-y-6">
                                        <Card className="border-gray-200 bg-white">
                                            <CardContent className="p-6">
                                                <h3 className="mb-4 text-lg font-semibold text-gray-900">
                                                    {canViewEvaluation ? t('profile.userProfile.notesAndEvaluation') : 'Notes du Matchmaker'}
                                                </h3>
                                                {canViewEvaluation && !canManageEvaluation && (
                                                    <div className="mb-6 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                                                        Vue seule: cet acces est accorde suite a une demande de proposition acceptee.
                                                    </div>
                                                )}

                                                {/* Notes list */}
                                                <div className="mb-6">
                                                    <div className="mb-2 text-sm text-gray-600">
                                                        {t('profile.userProfile.assignedMatchmakerNotes')}
                                                    </div>
                                                    <div className="space-y-3">
                                                        {Array.isArray(matchmakerNotes) && matchmakerNotes.length > 0 ? (
                                                            matchmakerNotes.map((n) => {
                                                                const isAuthor = n.author_id === auth?.user?.id;
                                                                return (
                                                                    <div key={n.id} className="rounded-md border border-gray-200 bg-gray-50 p-3">
                                                                        <div className="mb-1 flex items-center justify-between">
                                                                            <div className="text-xs text-gray-500">
                                                                                {n.author?.name} · {new Date(n.created_at).toLocaleString()}
                                                                                {n.contact_type && (
                                                                                    <span className="ml-2 inline-flex items-center rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-800">
                                                                                        {n.contact_type === 'distance' ? 'À distance' : 'Présentiel'}
                                                                                    </span>
                                                                                )}
                                                                                {Boolean(n.created_during_validation) && (
                                                                                    <span className="ml-2 inline-flex items-center rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">
                                                                                        Prise lors de la validation
                                                                                    </span>
                                                                                )}
                                                                            </div>
                                                                        </div>
                                                                        <div className="text-sm text-gray-900">{n.content}</div>
                                                                        <div className="mt-2 space-y-1">
                                                                            {n.contact_type && (
                                                                                <div className="text-xs text-gray-600">
                                                                                    <span className="font-medium">Type de contact:</span>{' '}
                                                                                    {n.contact_type === 'distance' ? 'À distance' : 'Présentiel'}
                                                                                </div>
                                                                            )}
                                                                            {Boolean(n.created_during_validation) && (
                                                                                <div className="text-xs text-gray-600">
                                                                                    <span className="font-medium">Contexte:</span> Cette note a été
                                                                                    prise lors de la validation du prospect
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })
                                                        ) : (
                                                            <div className="text-sm text-gray-500">{t('profile.userProfile.noNotes')}</div>
                                                        )}
                                                    </div>
                                                </div>

                                                {/* Add note - For assigned matchmaker or manager who validated the prospect */}
                                                {canManageEvaluation && (
                                                    <div className="mb-6">
                                                        <button
                                                            type="button"
                                                            onClick={() => setIsNoteModalOpen(true)}
                                                            className="inline-flex items-center rounded-md bg-[#096725] px-4 py-2 text-white hover:bg-[#07501d]"
                                                        >
                                                            {t('profile.userProfile.addNoteButton')}
                                                        </button>

                                                        <Dialog open={isNoteModalOpen} onOpenChange={setIsNoteModalOpen}>
                                                            <DialogContent>
                                                                <DialogHeader>
                                                                    <DialogTitle>{t('profile.userProfile.addNote')}</DialogTitle>
                                                                    <DialogDescription>
                                                                        {t('profile.userProfile.addNoteDescription', {
                                                                            defaultValue: 'Ajoutez une note pour ce prospect',
                                                                        })}
                                                                    </DialogDescription>
                                                                </DialogHeader>
                                                                <form onSubmit={addNote} className="space-y-4">
                                                                    <div>
                                                                        <label className="mb-2 block text-sm font-medium text-gray-700">
                                                                            {t('profile.userProfile.noteContent', {
                                                                                defaultValue: 'Contenu de la note',
                                                                            })}
                                                                        </label>
                                                                        <textarea
                                                                            className="w-full rounded-md border border-gray-300 p-3 focus:border-[#096725] focus:ring-1 focus:ring-[#096725] focus:outline-none"
                                                                            rows={4}
                                                                            value={newNote}
                                                                            onChange={(e) => setNewNote(e.target.value)}
                                                                            placeholder={t('profile.userProfile.enterNote')}
                                                                            required
                                                                        />
                                                                    </div>
                                                                    <div>
                                                                        <label className="mb-2 block text-sm font-medium text-gray-700">
                                                                            {t('profile.userProfile.contactType', {
                                                                                defaultValue: 'Type de contact',
                                                                            })}
                                                                        </label>
                                                                        <Select value={contactType} onValueChange={setContactType}>
                                                                            <SelectTrigger className="w-full">
                                                                                <SelectValue
                                                                                    placeholder={t('profile.userProfile.selectContactType', {
                                                                                        defaultValue: 'Sélectionnez le type de contact',
                                                                                    })}
                                                                                />
                                                                            </SelectTrigger>
                                                                            <SelectContent>
                                                                                <SelectItem value="distance">À distance</SelectItem>
                                                                                <SelectItem value="presentiel">Présentiel</SelectItem>
                                                                            </SelectContent>
                                                                        </Select>
                                                                    </div>
                                                                    <DialogFooter>
                                                                        <Button
                                                                            type="button"
                                                                            variant="outline"
                                                                            onClick={() => {
                                                                                setIsNoteModalOpen(false);
                                                                                setNewNote('');
                                                                                setContactType('');
                                                                            }}
                                                                        >
                                                                            {t('common.cancel', { defaultValue: 'Annuler' })}
                                                                        </Button>
                                                                        <Button
                                                                            type="submit"
                                                                            className="bg-[#096725] hover:bg-[#07501d]"
                                                                            disabled={!newNote.trim()}
                                                                        >
                                                                            {t('profile.userProfile.addNoteButton')}
                                                                        </Button>
                                                                    </DialogFooter>
                                                                </form>
                                                            </DialogContent>
                                                        </Dialog>
                                                    </div>
                                                )}

                                                {/* Evaluation - Editable for assigned matchmaker or manager who validated the prospect */}
                                                {canViewEvaluation && (
                                                <form onSubmit={canManageEvaluation ? saveEvaluation : (e) => e.preventDefault()} className={`space-y-4 ${!canManageEvaluation ? 'opacity-90' : ''}`}>
                                                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                                        <div>
                                                            <div className="mb-2 text-sm text-gray-600">{t('profile.userProfile.status')}</div>
                                                            <div className="flex gap-4 text-sm">
                                                                {['prospect', 'member', 'client'].map((val) => (
                                                                    <label
                                                                        key={val}
                                                                        className={`inline-flex items-center gap-2 ${!canManageEvaluation ? 'cursor-not-allowed opacity-60' : ''}`}
                                                                    >
                                                                        <input
                                                                            type="radio"
                                                                            name="status"
                                                                            value={val}
                                                                            checked={evaluation?.status === val}
                                                                            onChange={(e) =>
                                                                                canManageEvaluation && setEvaluation({ ...evaluation, status: e.target.value })
                                                                            }
                                                                            disabled={!canManageEvaluation}
                                                                            className="text-[#096725] focus:ring-[#096725] disabled:cursor-not-allowed"
                                                                        />
                                                                        <span className="capitalize">{t(`profile.userProfile.${val}`)}</span>
                                                                    </label>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {[
                                                        ['appearance', t('profile.userProfile.generalAppearance')],
                                                        ['communication', t('profile.userProfile.communication')],
                                                        ['seriousness', t('profile.userProfile.seriousness')],
                                                        ['emotional_psychological', t('profile.userProfile.emotionalPsychological')],
                                                        ['values_principles', t('profile.userProfile.valuesPrinciples')],
                                                        ['social_compatibility', t('profile.userProfile.socialCompatibility')],
                                                        ['qualities', t('profile.userProfile.qualities')],
                                                        ['defects', t('profile.userProfile.defects')],
                                                    ].map(([key, label]) => (
                                                        <div key={key}>
                                                            <label className="mb-1 block text-sm text-gray-600">{label}</label>
                                                            <textarea
                                                                rows={2}
                                                                disabled={!canManageEvaluation}
                                                                className={`w-full rounded-md border border-gray-300 p-3 focus:border-[#096725] focus:ring-1 focus:ring-[#096725] focus:outline-none ${!canManageEvaluation ? 'cursor-not-allowed bg-gray-50 opacity-60' : ''}`}
                                                                value={evaluation[key] || ''}
                                                                onChange={(e) => canManageEvaluation && setEvaluation({ ...evaluation, [key]: e.target.value })}
                                                            />
                                                        </div>
                                                    ))}

                                                    <div>
                                                        <div className="mb-2 text-sm text-gray-600">
                                                            {t('profile.userProfile.matchmakerRecommendation')}
                                                        </div>
                                                        <div className="flex gap-6 text-sm">
                                                            {[
                                                                ['ready', t('profile.userProfile.ready')],
                                                                ['accompany', t('profile.userProfile.accompany')],
                                                                ['not_ready', t('profile.userProfile.notReady')],
                                                            ].map(([val, label]) => (
                                                                <label
                                                                    key={val}
                                                                    className={`inline-flex items-center gap-2 ${!canManageEvaluation ? 'cursor-not-allowed opacity-60' : ''}`}
                                                                >
                                                                    <input
                                                                        type="radio"
                                                                        name="recommendation"
                                                                        value={val}
                                                                        checked={evaluation.recommendation === val}
                                                                        onChange={(e) =>
                                                                            canManageEvaluation &&
                                                                            setEvaluation({ ...evaluation, recommendation: e.target.value })
                                                                        }
                                                                        disabled={!canManageEvaluation}
                                                                        className="text-[#096725] focus:ring-[#096725] disabled:cursor-not-allowed"
                                                                    />
                                                                    <span>{label}</span>
                                                                </label>
                                                            ))}
                                                        </div>
                                                    </div>

                                                    <div>
                                                        <label className="mb-1 block text-sm text-gray-600">
                                                            {t('profile.userProfile.additionalRemarks')}
                                                        </label>
                                                        <textarea
                                                            rows={2}
                                                            disabled={!canManageEvaluation}
                                                            className={`w-full rounded-md border border-gray-300 p-3 focus:border-[#096725] focus:ring-1 focus:ring-[#096725] focus:outline-none ${!canManageEvaluation ? 'cursor-not-allowed bg-gray-50 opacity-60' : ''}`}
                                                            value={evaluation.remarks}
                                                            onChange={(e) => canManageEvaluation && setEvaluation({ ...evaluation, remarks: e.target.value })}
                                                        />
                                                    </div>
                                                            {/* this must be moved to rdv feedback later  */}
                                                    {/* <div>
                                                        <div className="mb-2 text-sm font-medium text-gray-900">
                                                            {t('profile.userProfile.feedbackAfterAppointment')}
                                                        </div>
                                                        <div className="space-y-3">
                                                            <div>
                                                                <label className="mb-1 block text-sm text-gray-600">
                                                                    {t('profile.userProfile.behaviorDuringAppointment')}
                                                                </label>
                                                                <textarea
                                                                    rows={2}
                                                                    disabled={!canWrite}
                                                                    className={`w-full rounded-md border border-gray-300 p-3 focus:border-[#096725] focus:ring-1 focus:ring-[#096725] focus:outline-none ${!canWrite ? 'cursor-not-allowed bg-gray-50 opacity-60' : ''}`}
                                                                    value={evaluation.feedback_behavior}
                                                                    onChange={(e) =>
                                                                        canWrite &&
                                                                        setEvaluation({ ...evaluation, feedback_behavior: e.target.value })
                                                                    }
                                                                />
                                                            </div>
                                                            <div>
                                                                <label className="mb-1 block text-sm text-gray-600">
                                                                    {t('profile.userProfile.partnerImpression')}
                                                                </label>
                                                                <textarea
                                                                    rows={2}
                                                                    disabled={!canWrite}
                                                                    className={`w-full rounded-md border border-gray-300 p-3 focus:border-[#096725] focus:ring-1 focus:ring-[#096725] focus:outline-none ${!canWrite ? 'cursor-not-allowed bg-gray-50 opacity-60' : ''}`}
                                                                    value={evaluation.feedback_partner_impression}
                                                                    onChange={(e) =>
                                                                        canWrite &&
                                                                        setEvaluation({ ...evaluation, feedback_partner_impression: e.target.value })
                                                                    }
                                                                />
                                                            </div>
                                                            <div>
                                                                <label className="mb-1 block text-sm text-gray-600">
                                                                    {t('profile.userProfile.positiveNegativePoints')}
                                                                </label>
                                                                <textarea
                                                                    rows={2}
                                                                    disabled={!canWrite}
                                                                    className={`w-full rounded-md border border-gray-300 p-3 focus:border-[#096725] focus:ring-1 focus:ring-[#096725] focus:outline-none ${!canWrite ? 'cursor-not-allowed bg-gray-50 opacity-60' : ''}`}
                                                                    value={evaluation.feedback_pos_neg}
                                                                    onChange={(e) =>
                                                                        canWrite && setEvaluation({ ...evaluation, feedback_pos_neg: e.target.value })
                                                                    }
                                                                />
                                                            </div>
                                                        </div>
                                                    </div> */}

                                                    {canManageEvaluation && (
                                                        <div>
                                                            <button
                                                                type="submit"
                                                                className="inline-flex items-center rounded-md bg-[#096725] px-4 py-2 text-white hover:bg-[#07501d]"
                                                            >
                                                                {t('profile.userProfile.saveEvaluation')}
                                                            </button>
                                                        </div>
                                                    )}
                                                </form>
                                                )}
                                            </CardContent>
                                        </Card>
                                    </TabsContent>
                                )}

                                {/* Tab: Photos - Only for users, visible to user, matchmaker, and manager */}
                                {userRole === 'user' && canViewPhotos && (
                                    <TabsContent value="photos" className="mt-6 space-y-6">
                                        <Card className="border-gray-200 bg-white">
                                            <CardContent className="p-6">
                                                <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold text-gray-900">
                                                    <Camera className="h-5 w-5 text-[#096725]" />
                                                    Photos
                                                </h3>
                                                {photos && photos.length > 0 ? (
                                                    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
                                                        {photos.map((photo) => (
                                                            <div
                                                                key={photo.id}
                                                                className="group relative aspect-square overflow-hidden rounded-lg border border-gray-200 bg-gray-100"
                                                            >
                                                                <img
                                                                    src={photo.url}
                                                                    alt={photo.file_name || 'User photo'}
                                                                    className="h-full w-full object-cover"
                                                                    onError={(e) => {
                                                                        e.target.onerror = null;
                                                                        e.target.src =
                                                                            'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="200" height="200"%3E%3Crect fill="%23e5e7eb" width="200" height="200"/%3E%3Ctext x="50%25" y="50%25" text-anchor="middle" dominant-baseline="middle" fill="%239ca3af" font-family="Arial" font-size="14"%3EImage non disponible%3C/text%3E%3C/svg%3E';
                                                                    }}
                                                                />
                                                                {/* Delete button - Only show if user can delete this specific photo */}
                                                                {photo.can_delete && (
                                                                    <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                                        <DropdownMenu>
                                                                            <DropdownMenuTrigger asChild>
                                                                                <Button
                                                                                    variant="ghost"
                                                                                    size="sm"
                                                                                    className="h-8 w-8 p-0 bg-black/50 hover:bg-black/70 text-white"
                                                                                >
                                                                                    <MoreVertical className="h-4 w-4" />
                                                                                </Button>
                                                                            </DropdownMenuTrigger>
                                                                            <DropdownMenuContent align="end">
                                                                                <DropdownMenuItem
                                                                                    onClick={() => handleDeletePhoto(photo.id)}
                                                                                    className="text-red-600 focus:text-red-600 focus:bg-red-50"
                                                                                >
                                                                                    <Trash2 className="w-4 h-4 mr-2" />
                                                                                    Supprimer
                                                                                </DropdownMenuItem>
                                                                            </DropdownMenuContent>
                                                                        </DropdownMenu>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        ))}
                                                    </div>
                                                ) : (
                                                    <div className="py-12 text-center text-gray-500">
                                                        <Camera className="mx-auto mb-4 h-12 w-12 text-gray-400" />
                                                        <p>Aucune photo téléchargée</p>
                                                    </div>
                                                )}
                                            </CardContent>
                                        </Card>
                                    </TabsContent>
                                )}
                            </Tabs>

                            
                        </div>
                    </div>
                </div>
            </div>

            {/* Delete Banner Confirmation Dialog */}
            <Dialog open={bannerDeleteOpen} onOpenChange={setBannerDeleteOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>{t('profile.removeBanner', { defaultValue: 'Remove' })}</DialogTitle>
                        <DialogDescription>
                            {t('profile.deleteBannerConfirm', { defaultValue: 'Are you sure you want to remove your banner image?' })}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setBannerDeleteOpen(false)}>
                            {t('common.cancel', { defaultValue: 'Cancel' })}
                        </Button>
                        <Button variant="destructive" onClick={handleBannerDelete}>
                            {t('profile.removeBanner', { defaultValue: 'Remove' })}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Delete Photo Confirmation Dialog */}
            <Dialog open={!!photoToDelete} onOpenChange={(open) => { if (!open) setPhotoToDelete(null); }}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Supprimer la photo</DialogTitle>
                        <DialogDescription>
                            Êtes-vous sûr de vouloir supprimer cette photo ? Cette action est irréversible.
                            {photoToDelete && (
                                <span className="block mt-2 text-sm font-medium">{photoToDelete.file_name}</span>
                            )}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={() => setPhotoToDelete(null)}
                        >
                            Annuler
                        </Button>
                        <Button
                            variant="destructive"
                            onClick={confirmDeletePhoto}
                        >
                            Supprimer
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Transfer Dialog */}
            <Dialog open={transferDialogOpen} onOpenChange={setTransferDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Transférer le membre</DialogTitle>
                        <DialogDescription>
                            Sélectionnez le matchmaker vers lequel transférer {user?.name}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                        {loadingMatchmakers ? (
                            <p className="text-sm text-gray-500">Chargement des matchmakers...</p>
                        ) : (
                            <>
                                <div className="space-y-2">
                                    <Label>Matchmaker</Label>
                                    <Select
                                        value={selectedMatchmakerId}
                                        onValueChange={setSelectedMatchmakerId}
                                    >
                                        <SelectTrigger>
                                            <SelectValue placeholder="Sélectionnez un matchmaker" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {matchmakers.map((matchmaker) => (
                                                <SelectItem key={matchmaker.id} value={String(matchmaker.id)}>
                                                    {matchmaker.name} {matchmaker.email ? `(${matchmaker.email})` : ''}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-2">
                                    <Label>Raison (optionnel)</Label>
                                    <textarea
                                        className="w-full min-h-[100px] rounded-md border border-gray-300 px-3 py-2"
                                        value={transferReason}
                                        onChange={(e) => setTransferReason(e.target.value)}
                                        placeholder="Raison du transfert..."
                                    />
                                </div>
                            </>
                        )}
                    </div>
                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={() => setTransferDialogOpen(false)}
                            disabled={transferring}
                        >
                            Annuler
                        </Button>
                        <Button
                            onClick={handleTransferSubmit}
                            disabled={!selectedMatchmakerId || transferring || loadingMatchmakers}
                        >
                            {transferring ? 'Envoi...' : 'Envoyer la demande'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Activate Account Dialog */}
            <Dialog open={activateDialogOpen} onOpenChange={setActivateDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Activer le compte</DialogTitle>
                        <DialogDescription>
                            Vous êtes sur le point d'activer le compte de {user?.name}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                        {hasOwnershipEffect(profileAbilities, 'activer') && <OwnershipEffectNote />}
                        <div className="space-y-2">
                            <Label>Raison *</Label>
                            <textarea
                                className="w-full min-h-[100px] rounded-md border border-gray-300 px-3 py-2"
                                value={statusReason}
                                onChange={(e) => setStatusReason(e.target.value)}
                                placeholder="Raison de l'activation..."
                                required
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={() => setActivateDialogOpen(false)}
                        >
                            Annuler
                        </Button>
                        <Button
                            onClick={handleActivateAccount}
                            className="bg-green-600 hover:bg-green-700"
                            disabled={!statusReason.trim()}
                        >
                            <CheckCircle className="w-4 h-4 mr-2" />
                            {hasOwnershipEffect(profileAbilities, 'activer') ? 'Activer et prendre en charge' : 'Activer'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Reactivate Rejected Prospect Dialog */}
            <Dialog open={reactivateProspectDialogOpen} onOpenChange={setReactivateProspectDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Réactiver le prospect</DialogTitle>
                        <DialogDescription>
                            Vous êtes sur le point de réactiver le prospect {user?.name}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                        {hasOwnershipEffect(profileAbilities, 'reactiver') && <OwnershipEffectNote />}
                        {user?.rejection_reason && (
                            <div className="rounded-md bg-red-50 p-3">
                                <p className="text-sm font-semibold mb-1">Raison du rejet précédent:</p>
                                <p className="text-sm text-red-700">{user.rejection_reason}</p>
                            </div>
                        )}
                        <div className="space-y-2">
                            <Label>Raison de l'acceptation *</Label>
                            <textarea
                                className="w-full min-h-[100px] rounded-md border border-gray-300 px-3 py-2"
                                value={statusReason}
                                onChange={(e) => setStatusReason(e.target.value)}
                                placeholder="Expliquez pourquoi vous réactivez ce prospect..."
                                required
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={() => setReactivateProspectDialogOpen(false)}
                        >
                            Annuler
                        </Button>
                        <Button
                            onClick={handleReactivateProspect}
                            className="bg-green-600 hover:bg-green-700"
                            disabled={!statusReason.trim()}
                        >
                            <CheckCircle className="w-4 h-4 mr-2" />
                            {hasOwnershipEffect(profileAbilities, 'reactiver') ? 'Réactiver et prendre en charge' : 'Réactiver'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Deactivate Account Dialog */}
            <Dialog open={deactivateDialogOpen} onOpenChange={setDeactivateDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Désactiver le compte</DialogTitle>
                        <DialogDescription>
                            Vous êtes sur le point de désactiver le compte de {user?.name}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                        <div className="space-y-2">
                            <Label>Raison *</Label>
                            <textarea
                                className="w-full min-h-[100px] rounded-md border border-gray-300 px-3 py-2"
                                value={statusReason}
                                onChange={(e) => setStatusReason(e.target.value)}
                                placeholder="Raison de la désactivation..."
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={() => setDeactivateDialogOpen(false)}
                        >
                            Annuler
                        </Button>
                        <Button
                            onClick={handleDeactivateAccount}
                            variant="destructive"
                            disabled={!statusReason.trim()}
                        >
                            <X className="w-4 h-4 mr-2" />
                            Désactiver
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {staffCanViewMemberInsights && memberProposition?.exists ? (
                <Dialog open={managePropositionModalOpen} onOpenChange={setManagePropositionModalOpen}>
                    <DialogContent className="max-w-md rounded-xl border border-gray-200 bg-white">
                        <DialogHeader>
                            <DialogTitle>Gérer la proposition</DialogTitle>
                            <DialogDescription>
                                Actions disponibles pour la proposition en cours sur ce profil.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="flex flex-col gap-2 py-2">
                            {memberProposition.pending_response_proposition_id ? (
                                <Button
                                    type="button"
                                    className="w-full"
                                    onClick={() => {
                                        setManagePropositionModalOpen(false);
                                        setProfileRespondDialog({
                                            open: true,
                                            propositionId: memberProposition.pending_response_proposition_id,
                                        });
                                    }}
                                >
                                    Répondre à la proposition
                                </Button>
                            ) : null}
                            <Button
                                type="button"
                                variant="outline"
                                className="w-full border-destructive/40 text-destructive hover:bg-destructive/10"
                                disabled={manageModalCancelling || !memberProposition.proposition_id}
                                onClick={() => void handleManageModalCancelProposition()}
                            >
                                {manageModalCancelling
                                    ? 'Annulation...'
                                    : manageModalCancelConfirm
                                      ? 'Confirmer l’annulation'
                                      : 'Annuler la proposition'}
                            </Button>
                            {manageModalCancelConfirm ? (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    className="w-full text-xs text-muted-foreground"
                                    onClick={() => setManageModalCancelConfirm(false)}
                                >
                                    Retour
                                </Button>
                            ) : null}
                            <Button
                                type="button"
                                variant="secondary"
                                className="w-full"
                                onClick={() => setManagePropositionModalOpen(false)}
                            >
                                Fermer
                            </Button>
                        </div>
                    </DialogContent>
                </Dialog>
            ) : null}

            {viewerIsMatchmaker && matchmakingUserA?.id ? (
                <MatchmakingProposeRequestModals userA={matchmakingUserA} {...proposeFlow} />
            ) : null}

            {staffCanViewMemberInsights ? (
                <MatchmakerRespondToPropositionDialog
                    open={profileRespondDialog.open}
                    onOpenChange={(open) => setProfileRespondDialog((prev) => ({ ...prev, open }))}
                    propositionId={profileRespondDialog.propositionId}
                    onSuccess={() =>
                        router.reload({
                            only: ['matchmakingResults', 'memberProposition', 'latestMemberProposition', 'memberRdv', 'memberFailedRdv', 'profileAbilities', 'profileStats'],
                        })
                    }
                />
            ) : null}

            <Dialog open={cancelMatchDialogOpen} onOpenChange={setCancelMatchDialogOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Annuler le match</DialogTitle>
                        <DialogDescription>
                            Les deux profils seront à nouveau disponibles pour de nouvelles propositions.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="gap-2 sm:gap-0">
                        <Button
                            type="button"
                            variant="outline"
                            disabled={cancelMatchLoading}
                            onClick={() => setCancelMatchDialogOpen(false)}
                        >
                            Retour
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            disabled={cancelMatchLoading}
                            onClick={() => void handleCancelMatch()}
                        >
                            {cancelMatchLoading ? 'Annulation...' : 'Confirmer l’annulation'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <Dialog open={restoreMatchDialogOpen} onOpenChange={setRestoreMatchDialogOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Restaurer le match</DialogTitle>
                        <DialogDescription>
                            Le RDV sera à nouveau marqué comme réussi et les deux profils ne pourront plus recevoir de
                            nouvelles propositions tant que le match est actif.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="gap-2 sm:gap-0">
                        <Button
                            type="button"
                            variant="outline"
                            disabled={restoreMatchLoading}
                            onClick={() => setRestoreMatchDialogOpen(false)}
                        >
                            Retour
                        </Button>
                        <Button
                            type="button"
                            disabled={restoreMatchLoading}
                            onClick={() => void handleRestoreMatch()}
                        >
                            {restoreMatchLoading ? 'Restauration...' : 'Confirmer la restauration'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            {profileAbilities?.actions?.validerProspect?.allowed && <ProspectProfileActionsModals {...prospectValidation} />}
            <ResendCredentialsDialog
                open={resendCredentialsOpen}
                onOpenChange={setResendCredentialsOpen}
                email={user?.email}
                sending={resendingCredentials}
                onConfirm={confirmResendCredentials}
            />
            <CredentialsEmailFailedAlert message={credentialsEmailError} onClose={() => setCredentialsEmailError(null)} />
        </AppLayout>
    );
}
