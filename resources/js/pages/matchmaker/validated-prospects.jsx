import { Head, router, usePage } from '@inertiajs/react';
import ProfileLink from '@/components/profile/ProfileLink';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import AppLayout from '@/layouts/app-layout';
import { useState, useEffect, useRef } from 'react';
import { LayoutGrid, Table2, Mail, MapPin, CheckCircle, Pencil, TestTube, Link as LinkIcon, Copy, Check, Search, Phone, ArrowRightLeft, AlertCircle, ChevronLeft, ChevronRight, UserCog, Eye, EyeOff, CreditCard, MessageSquare, UserX, UserCheck, KeyRound, FileText } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';
import { getCommercialCodeDisplay } from '@/lib/heard-about';
import ResendCredentialsDialog from '@/components/resend-credentials-dialog';
import CredentialsEmailFailedAlert from '@/components/credentials-email-failed-alert';

const DOCUMENT_TYPE_OPTIONS = [
    { value: 'cin', label: 'CIN' },
    { value: 'passport', label: 'Passport' },
    { value: 'driver_license', label: 'Driver License' },
];

const VALIDATION_ADVANTAGES = [
    'Suivi et accompagnement personnalisé',
    'Suivi et accompagnement approfondi',
    'Suivi et accompagnement premium',
    'Suivi et accompagnement exclusif avec assistance personnalisée',
    'Rendez-vous avec des profils compatibles',
    'Rendez-vous avec des profils correspondant à vos attentes',
    'Rendez-vous avec des profils soigneusement sélectionnés',
    'Rendez-vous illimités avec des profils rigoureusement sélectionnés',
    'Formations pré-mariage avec le profil choisi',
    'Formations pré-mariage avancées avec le profil choisi',
    'Accès prioritaire aux nouveaux profils',
    'Accès prioritaire aux profils VIP',
    'Réduction à vie sur les séances de conseil conjugal et coaching familial (-10% à -25%)',
];

const getDocumentLabel = (documentType) => {
    if (documentType === 'passport') return 'Passport';
    if (documentType === 'driver_license') return 'Driver License';
    return 'CIN';
};

const getDocumentRegex = () => /^[A-Za-z0-9-]{5,20}$/;

export default function ValidatedProspects() {
    const { t } = useTranslation();
    const { showToast } = useToast();
    const { prospects, status, commercialOnly = false, scope, search: initialSearch = '', assignedMatchmaker, auth, services: validationServices = [], matrimonialPacks: validationPacks = [] } = usePage().props;
    const [isLoading, setIsLoading] = useState(false);

    const withLoadingVisit = (options = {}) => {
        const { onFinish: userOnFinish, ...rest } = options;
        return {
            onStart: () => setIsLoading(true),
            onFinish: () => {
                setIsLoading(false);
                userOnFinish?.();
            },
            ...rest,
        };
    };
    
    // Handle pagination data structure
    const prospectsData = prospects?.data || prospects || [];
    const pagination = prospects?.links || null;
    const currentPageNum = prospects?.current_page || 1;
    const lastPage = prospects?.last_page || 1;
    
    const [loading, setLoading] = useState({});
    const [subscriptionOpen, setSubscriptionOpen] = useState(false);
    const [selectedUser, setSelectedUser] = useState(null);
    const [subscriptionData, setSubscriptionData] = useState({
        matrimonial_pack_id: '',
        pack_price: '',
        pack_advantages: [],
        payment_mode: ''
    });
    const [matrimonialPacks, setMatrimonialPacks] = useState([]);
    const [viewMode, setViewMode] = useState('table'); // 'cards' or 'table'
    const [testExpirationOpen, setTestExpirationOpen] = useState(false);
    const [testThreeDayReminderOpen, setTestThreeDayReminderOpen] = useState(false);
    const [testUser, setTestUser] = useState(null);
    const [testThreeDayUser, setTestThreeDayUser] = useState(null);
    const [activateDialogOpen, setActivateDialogOpen] = useState(false);
    const [deactivateDialogOpen, setDeactivateDialogOpen] = useState(false);
    const [selectedUserForStatus, setSelectedUserForStatus] = useState(null);
    const [statusReason, setStatusReason] = useState('');
    const [statusSubmitting, setStatusSubmitting] = useState(false);
    const [userInfoModalOpen, setUserInfoModalOpen] = useState(false);
    const [selectedUserForInfo, setSelectedUserForInfo] = useState(null);
    const [validationModalOpen, setValidationModalOpen] = useState(false);
    const [selectedUserForValidation, setSelectedUserForValidation] = useState(null);
    const [validationSubmitting, setValidationSubmitting] = useState(false);
    const [validationErrors, setValidationErrors] = useState({});
    const [validationCinDecryptFailed, setValidationCinDecryptFailed] = useState(false);
    const [validationData, setValidationData] = useState({
        notes: '',
        document_type: 'cin',
        cin: '',
        identity_card_front: null,
        service_id: '',
        matrimonial_pack_id: '',
        pack_price: '',
        pack_advantages: [],
        payment_mode: '',
    });
    const [userFormData, setUserFormData] = useState({
        firstName: '',
        lastName: '',
        email: '',
        username: ''
    });
    const [searchQuery, setSearchQuery] = useState(initialSearch);
    const searchDebounceRef = useRef(null);
    const pendingSearchRef = useRef(null);
    
    // Password dialog state
    const [passwordDialogOpen, setPasswordDialogOpen] = useState(false);
    const [passwordOld, setPasswordOld] = useState('');
    const [showOldPassword, setShowOldPassword] = useState(false);
    const [passwordNew, setPasswordNew] = useState('');
    const [passwordConfirm, setPasswordConfirm] = useState('');
    const [passwordSubmitting, setPasswordSubmitting] = useState(false);
    const [passwordErrors, setPasswordErrors] = useState({});
    const [resendCredentialsOpen, setResendCredentialsOpen] = useState(false);
    const [resendingCredentials, setResendingCredentials] = useState(false);
    const [credentialsEmailError, setCredentialsEmailError] = useState(null);

    // Transfer dialog state
    const [transferDialogOpen, setTransferDialogOpen] = useState(false);
    const [selectedUserForTransfer, setSelectedUserForTransfer] = useState(null);
    const [matchmakers, setMatchmakers] = useState([]);
    const [selectedMatchmakerId, setSelectedMatchmakerId] = useState('');
    const [transferReason, setTransferReason] = useState('');
    const [loadingMatchmakers, setLoadingMatchmakers] = useState(false);
    const [transferring, setTransferring] = useState(false);
    
    const { role: userRole } = usePage().props;
    const currentUser = auth?.user;
    const userId = currentUser?.id || null;
    const userAgencyId = currentUser?.agency_id || null;
    const isManager = userRole === 'manager';
    const membersScope = scope === 'mine' ? 'mine' : 'agency';

    const switchMembersScope = (newScope) => {
        const url = new URL(window.location.href);
        if (newScope === 'mine') {
            url.searchParams.set('scope', 'mine');
        } else {
            url.searchParams.delete('scope');
        }
        if (searchQuery.trim()) url.searchParams.set('search', searchQuery.trim());
        else url.searchParams.delete('search');
        url.searchParams.delete('page');
        router.visit(url.toString(), withLoadingVisit({ preserveScroll: true, preserveState: true, replace: true }));
    };

    useEffect(() => {
        const pending = pendingSearchRef.current;
        if (pending !== null && pending !== initialSearch) {
            const url = new URL(window.location.href);
            url.searchParams.set('page', '1');
            if (pending) url.searchParams.set('search', pending);
            else url.searchParams.delete('search');
            router.visit(url.toString(), withLoadingVisit({
                preserveState: true,
                replace: true,
                onFinish: () => {
                    pendingSearchRef.current = null;
                },
            }));
        } else {
            setSearchQuery(initialSearch);
        }
    }, [initialSearch]);

    useEffect(() => {
        if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
        const trimmed = searchQuery.trim();
        searchDebounceRef.current = setTimeout(() => {
            const url = new URL(window.location.href);
            const currentSearch = url.searchParams.get('search') ?? '';
            if (currentSearch === trimmed) return;
            pendingSearchRef.current = trimmed;
            if (trimmed) url.searchParams.set('search', trimmed);
            else url.searchParams.delete('search');
            url.searchParams.set('page', '1');
            router.visit(url.toString(), withLoadingVisit({
                preserveState: true,
                replace: true,
                onFinish: () => {
                    pendingSearchRef.current = null;
                },
            }));
        }, 400);
        return () => {
            if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
        };
    }, [searchQuery]);
    
    // Pagination handlers
    const handlePageChange = (page) => {
        const url = new URL(window.location.href);
        url.searchParams.set('page', page);
        if (searchQuery.trim()) url.searchParams.set('search', searchQuery.trim());
        else url.searchParams.delete('search');
        router.visit(url.toString(), withLoadingVisit({
            preserveState: true,
            preserveScroll: false,
            replace: true,
        }));
    };
    
    const showingStart = prospects?.from ?? (prospectsData.length > 0 ? 1 : 0);
    const showingEnd = prospects?.to ?? prospectsData.length;
    const total = prospects?.total ?? prospectsData.length;
    const hasPagination = lastPage > 1 || (pagination && pagination.length > 1);

    const handleMarkAsClient = (userId) => {
        setLoading(prev => ({ ...prev, [userId]: true }));
        
        router.post('/staff/mark-as-client', {
            user_id: userId
        }, {
            onSuccess: () => {
                setLoading(prev => ({ ...prev, [userId]: false }));
            },
            onError: () => {
                setLoading(prev => ({ ...prev, [userId]: false }));
            }
        });
    };

    const handleCreateSubscription = (user) => {
        setSelectedUser(user);
        setSubscriptionOpen(true);
        
        // Fetch subscription form data
        fetch(`/staff/subscription-form-data/${user.id}`)
            .then(response => response.json())
            .then(data => {
                if (data.error) {
                    showToast('Erreur', data.error, 'error');
                    return;
                }
                
                setMatrimonialPacks(data.matrimonial_packs);
                
                // Pre-fill form with existing data
                // matrimonial_pack_id/pack_price must be strings to match SelectItem values and controlled Input state
                setSubscriptionData({
                    matrimonial_pack_id: data.profile.matrimonial_pack_id ? String(data.profile.matrimonial_pack_id) : '',
                    pack_price: data.profile.pack_price != null ? String(data.profile.pack_price) : '',
                    pack_advantages: data.profile.pack_advantages || [],
                    payment_mode: data.profile.payment_mode || ''
                });
            })
            .catch(error => {
                console.error('Error fetching subscription data:', error);
                showToast('Erreur', 'Error loading subscription data', 'error');
            });
    };

    const handleBillSubmit = () => {
        if (!selectedUser) return;
        
        setLoading(prev => ({ ...prev, bill: true }));
        
        router.post('/staff/create-bill', {
            user_id: selectedUser.id,
            ...subscriptionData
        }, {
            onSuccess: () => {
                setLoading(prev => ({ ...prev, bill: false }));
                setSubscriptionOpen(false);
                setSelectedUser(null);
                setSubscriptionData({
                    matrimonial_pack_id: '',
                    pack_price: '',
                    pack_advantages: [],
                    payment_mode: ''
                });
                // Reload page to refresh prospect data and show updated buttons
                router.reload({ only: ['prospects'] });
            },
            onError: () => {
                setLoading(prev => ({ ...prev, bill: false }));
            }
        });
    };

    const confirmTestExpiration = () => {
        if (!testUser) return;
        
        setLoading(prev => ({ ...prev, [`test_${testUser.id}`]: true }));
        
        router.post('/staff/test-subscription-expiration', {
            user_id: testUser.id
        }, {
            onSuccess: () => {
                setLoading(prev => ({ ...prev, [`test_${testUser.id}`]: false }));
                setTestExpirationOpen(false);
                setTestUser(null);
                router.reload({ only: ['prospects'] });
            },
            onError: () => {
                setLoading(prev => ({ ...prev, [`test_${testUser.id}`]: false }));
            }
        });
    };

    const confirmTestThreeDayReminder = () => {
        if (!testThreeDayUser) return;
        
        setLoading(prev => ({ ...prev, [`test_3day_${testThreeDayUser.id}`]: true }));
        
        router.post('/staff/test-three-day-reminder', {
            user_id: testThreeDayUser.id
        }, {
            onSuccess: () => {
                setLoading(prev => ({ ...prev, [`test_3day_${testThreeDayUser.id}`]: false }));
                setTestThreeDayReminderOpen(false);
                setTestThreeDayUser(null);
                router.reload({ only: ['prospects'] });
            },
            onError: () => {
                setLoading(prev => ({ ...prev, [`test_3day_${testThreeDayUser.id}`]: false }));
            }
        });
    };

    const handleAdvantageChange = (advantage, checked) => {
        if (checked) {
            setSubscriptionData(prev => ({
                ...prev,
                pack_advantages: [...prev.pack_advantages, advantage]
            }));
        } else {
            setSubscriptionData(prev => ({
                ...prev,
                pack_advantages: prev.pack_advantages.filter(a => a !== advantage)
            }));
        }
    };
    
    // Helper function to get profile picture URL
    const getProfilePicture = (user) => {
        if (user.profile?.profile_picture_path) {
            return `/storage/${user.profile.profile_picture_path}`;
        }
        return `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}&background=random`;
    };

    // Helper function to get location
    const getLocation = (user) => {
        const city = user.profile?.ville_residence || user.profile?.pays_residence || '';
        const district = user.profile?.heard_about_reference || '';
        if (city && district && district !== '-') {
            return `${city}, ${district}`;
        }
        return city || 'Other, None';
    };

    // Helper function to get step/status
    const getStep = (user) => {
        // Use matrimonial pack name or service name as step
        // Default to 'coding school' if none available
        return user.profile?.matrimonial_pack?.name || 
               (user.profile?.service_id ? 'Service' : null) || 
               'coding school';
    };

    // Helper function to get status label and variant
    const getStatusInfo = (userStatus) => {
        switch (userStatus) {
            case 'member':
                return { label: 'Member', variant: 'default', className: 'bg-blue-500 text-white' };
            case 'client':
                return { label: 'Client', variant: 'default', className: 'bg-green-500 text-white' };
            case 'client_expire':
                return { label: 'Client Expiré', variant: 'default', className: 'bg-orange-500 text-white' };
            default:
                return { label: userStatus || 'Unknown', variant: 'default', className: 'bg-gray-500 text-white' };
        }
    };

    // Helper function to check if current user can edit profile
    // Matches backend authorization logic in MatchmakerController::editProspectProfile
    const canEditProfile = (user) => {
        if (!auth?.user || !user) {
            return false;
        }

        const viewerRole = auth?.user?.roles?.[0]?.name || 'user';
        const userId = auth?.user?.id;
        const profile = user.profile;

        // Admin should NOT see edit profile button
        if (viewerRole === 'admin') {
            return false;
        }

        // Matchmaker can edit if:
        // 1. User is assigned to them (always allowed, regardless of profile completion), OR
        // 2. User is a member/client/client_expire with incomplete profile AND was approved by them
        if (viewerRole === 'matchmaker') {
            // If assigned, always allow editing (matches backend updateProspectProfile logic)
            if (user.assigned_matchmaker_id === userId) {
                return true;
            }
            // If not assigned but approved by them, only allow if profile is incomplete
            if (user.approved_by === userId && ['member', 'client', 'client_expire'].includes(user.status)) {
                return !profile || !profile.is_completed;
            }
            return false;
        }

        // Manager can edit if:
        // 1. Prospect is not dispatched yet (assigned_matchmaker_id is null) and from their agency, OR
        // 2. Prospect/member/client is assigned to them, OR
        // 3. User is a member/client/client_expire with incomplete profile AND was validated by them
        if (viewerRole === 'manager') {
            // If prospect is not dispatched and from manager's agency, manager can edit
            if (user.status === 'prospect' && !user.assigned_matchmaker_id && user.agency_id === auth?.user?.agency_id) {
                return true;
            }
            // If assigned to manager, always allow editing
            if (user.assigned_matchmaker_id === userId) {
                return true;
            }
            // If not assigned but validated by them, only allow if profile is incomplete
            if (user.validated_by_manager_id === userId && ['member', 'client', 'client_expire'].includes(user.status)) {
                return !profile || !profile.is_completed;
            }
            return false;
        }

        return false;
    };

    // Handle user info modal
    const handleUserInfoClick = (user) => {
        const nameParts = (user.name || '').split(' ');
        const firstName = nameParts[0] || '';
        const lastName = nameParts.slice(1).join(' ') || '';
        
        setSelectedUserForInfo(user);
        setUserFormData({
            firstName: firstName,
            lastName: lastName,
            email: user.email || '',
            username: user.username || ''
        });
        setUserInfoModalOpen(true);
    };

    const handleOpenActions = (user) => {
        setSelectedUserForInfo(user);
        setUserInfoModalOpen(true);
    };

    // Handle copy link
    const handleCopyLink = () => {
        if (selectedUserForInfo) {
            const profileUrl = `${window.location.origin}/profile/${selectedUserForInfo.username || selectedUserForInfo.id}`;
            navigator.clipboard.writeText(profileUrl).then(() => {
                // You could add a toast notification here
            });
        }
    };

    // Handle view profile
    const handleViewProfile = () => {
        if (selectedUserForInfo) {
            window.open(`/profile/${selectedUserForInfo.username || selectedUserForInfo.id}`, '_blank', 'noopener,noreferrer');
        }
    };

    const openValidationUpdateModal = (user) => {
        const profile = user?.profile || {};
        setSelectedUserForValidation(user);
        setValidationErrors({});
        // profile.cin is the raw encrypted value; if it exists but the backend couldn't
        // decrypt it (e.g. stored under a previous APP_KEY), cin_decrypted comes back empty.
        // Surface that distinction instead of silently showing a blank field.
        setValidationCinDecryptFailed(Boolean(profile.cin) && !profile.cin_decrypted);
        setValidationData({
            notes: profile.notes || '',
            document_type: profile.document_type || 'cin',
            cin: profile.cin_decrypted || '',
            identity_card_front: null,
            service_id: profile.service_id ? String(profile.service_id) : '',
            matrimonial_pack_id: profile.matrimonial_pack_id ? String(profile.matrimonial_pack_id) : '',
            pack_price: profile.pack_price ? String(profile.pack_price) : '',
            pack_advantages: Array.isArray(profile.pack_advantages) ? profile.pack_advantages : [],
            payment_mode: profile.payment_mode || '',
        });
        setValidationModalOpen(true);
    };

    const submitValidationUpdate = () => {
        if (!selectedUserForValidation) return;
        const documentRegex = getDocumentRegex();
        const currentCin = (validationData.cin || '').trim();
        const errors = {};
        if (!currentCin || !documentRegex.test(currentCin)) {
            errors.cin = `${getDocumentLabel(validationData.document_type)} invalide`;
        }
        if (!validationData.service_id) errors.service_id = 'Service requis';
        if (!validationData.matrimonial_pack_id) errors.matrimonial_pack_id = 'Pack requis';
        if (!validationData.pack_price) errors.pack_price = 'Prix requis';
        if (!validationData.payment_mode) errors.payment_mode = 'Mode de paiement requis';
        if (!validationData.pack_advantages || validationData.pack_advantages.length === 0) errors.pack_advantages = 'Au moins un avantage est requis';
        if (Object.keys(errors).length > 0) {
            setValidationErrors(errors);
            return;
        }

        const formData = new FormData();
        formData.append('notes', validationData.notes || '');
        formData.append('document_type', validationData.document_type || 'cin');
        formData.append('cin', currentCin);
        formData.append('service_id', validationData.service_id);
        formData.append('matrimonial_pack_id', validationData.matrimonial_pack_id);
        formData.append('pack_price', validationData.pack_price);
        validationData.pack_advantages.forEach((item, index) => {
            formData.append(`pack_advantages[${index}]`, item);
        });
        formData.append('payment_mode', validationData.payment_mode);
        if (validationData.identity_card_front) {
            formData.append('identity_card_front', validationData.identity_card_front);
        }

        setValidationSubmitting(true);
        router.post(`/staff/prospects/${selectedUserForValidation.id}/validation-info`, formData, {
            forceFormData: true,
            preserveScroll: true,
            onError: (err) => {
                setValidationSubmitting(false);
                setValidationErrors(err || {});
            },
            onSuccess: () => {
                setValidationSubmitting(false);
                setValidationModalOpen(false);
                setSelectedUserForValidation(null);
                setValidationErrors({});
                setValidationCinDecryptFailed(false);
                router.reload({ only: ['prospects'] });
            },
        });
    };

    const openPasswordDialog = async () => {
        setShowOldPassword(false);
        setPasswordNew('');
        setPasswordConfirm('');
        setPasswordErrors({});
        if (selectedUserForInfo?.id) {
            try {
                const res = await fetch(`/staff/prospects/${selectedUserForInfo.id}/current-password`);
                const data = await res.json().catch(() => ({}));
                if (res.ok && data.current_password != null) {
                    setPasswordOld(data.current_password);
                } else {
                    setPasswordOld('');
                }
            } catch (_) {
                setPasswordOld('');
            }
        } else {
            setPasswordOld('');
        }
        setPasswordDialogOpen(true);
    };

    const handleUpdatePassword = () => {
        setPasswordErrors({});
        if (!passwordNew.trim()) {
            setPasswordErrors({ password: ['Le mot de passe est requis.'] });
            return;
        }
        if (passwordNew !== passwordConfirm) {
            setPasswordErrors({ password: ['Les mots de passe ne correspondent pas.'] });
            return;
        }
        if (passwordNew.length < 8) {
            setPasswordErrors({ password: ['Le mot de passe doit contenir au moins 8 caractères.'] });
            return;
        }
        if (!selectedUserForInfo?.id) return;
        setPasswordSubmitting(true);
        router.put(`/staff/prospects/${selectedUserForInfo.id}/password`, {
            password: passwordNew,
            password_confirmation: passwordConfirm,
        }, {
            preserveScroll: true,
            onSuccess: () => {
                setPasswordDialogOpen(false);
                setUserInfoModalOpen(false);
                setPasswordOld('');
                setShowOldPassword(false);
                setPasswordNew('');
                setPasswordConfirm('');
                setPasswordSubmitting(false);
                showToast?.('Mot de passe mis à jour', 'Le mot de passe a été modifié avec succès.', 'success');
            },
            onError: (errors) => {
                setPasswordErrors(errors);
                setPasswordSubmitting(false);
            },
        });
    };

    // Mirrors UserProfileActionPolicy::resendCredentials (the server still decides).
    const canResendCredentials = (member) => {
        if (!member || !userRole || member.profile?.account_status === 'desactivated') return false;
        if (userRole === 'admin') return true;
        if (member.assigned_matchmaker_id != null && Number(member.assigned_matchmaker_id) === Number(userId)) return true;
        return userRole === 'manager' && member.agency_id != null && Number(member.agency_id) === Number(userAgencyId);
    };

    const confirmResendCredentials = () => {
        if (!selectedUserForInfo?.id || resendingCredentials) return;
        setResendingCredentials(true);
        router.post(`/staff/prospects/${selectedUserForInfo.id}/resend-credentials`, {}, {
            preserveScroll: true,
            onSuccess: (page) => {
                setResendCredentialsOpen(false);
                setUserInfoModalOpen(false);
                showToast?.('Identifiants envoyés', page.props.flash?.credentials_sent || undefined, 'success');
            },
            onError: (errors) => {
                setResendCredentialsOpen(false);
                setCredentialsEmailError(errors.credentials || "Les identifiants n'ont pas pu être envoyés.");
            },
            onFinish: () => setResendingCredentials(false),
        });
    };
    
    // Check if user can mark as "A rappeler" (only for expired clients)
    const canMarkAsRappeler = (user) => {
        if (!auth?.user || !user) return false;
        
        // Only allow for expired clients
        if (user.status !== 'client_expire') return false;
        
        const userId = auth?.user?.id;
        const userRole = auth?.user?.roles?.[0]?.name || 'user';
        
        if (userRole === 'admin') return true;
        
        // For matchmakers: can mark if they validated the user or if assigned to them
        if (userRole === 'matchmaker') {
            return user.approved_by === userId || user.assigned_matchmaker_id === userId;
        }
        
        // For managers: can mark if user is from their agency or they validated them
        if (userRole === 'manager') {
            return user.agency_id === auth?.user?.agency_id || user.validated_by_manager_id === userId;
        }
        
        return false;
    };
    
    // Check if current user can transfer a user
    const canTransferUser = (user) => {
        if (!user || !userRole || !userId) {
            return false;
        }
        // Matchmaker can transfer if user is assigned to them
        if (userRole === 'matchmaker') {
            return user.assigned_matchmaker_id === userId;
        }
        // Manager can transfer if user is from their agency
        if (userRole === 'manager') {
            return user.agency_id === userAgencyId;
        }
        // Admin can transfer anyone
        if (userRole === 'admin') {
            return true;
        }
        return false;
    };
    
    // Handle transfer click
    const handleTransferClick = async (user) => {
        setSelectedUserForTransfer(user);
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
    
    // Handle transfer submission
    const handleTransferSubmit = () => {
        if (!selectedUserForTransfer || !selectedMatchmakerId) {
            return;
        }
        
        setTransferring(true);
        router.post('/staff/transfer-requests', {
            user_id: selectedUserForTransfer.id,
            to_matchmaker_id: selectedMatchmakerId,
            reason: transferReason,
        }, {
            onSuccess: () => {
                setTransferDialogOpen(false);
                setSelectedUserForTransfer(null);
                setSelectedMatchmakerId('');
                setTransferReason('');
                setTransferring(false);
            },
            onError: () => {
                setTransferring(false);
            }
        });
    };
    
    const handleMarkAsRappeler = (user) => {
        router.post(`/staff/prospects/${user.id}/rappeler`, {}, {
            onSuccess: () => {
                router.reload({ only: ['prospects'] });
            },
            onError: () => {
                // Error handled by redirect
            }
        });
    };

    return (
        <AppLayout>
            <Head title="Participants" />
            <div className="flex h-full flex-1 flex-col gap-4 rounded-xl p-4">
                {/* Header with View Toggle and Pagination Info */}
                <div className="flex flex-col gap-3">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                        {/* View Toggle */}
                        <div className="flex items-center gap-2">
                            <Button
                                variant={viewMode === 'cards' ? 'default' : 'outline'}
                                size="sm"
                                onClick={() => setViewMode('cards')}
                                className="flex items-center gap-2"
                            >
                                <LayoutGrid className="w-4 h-4" />
                                Cards
                            </Button>
                            <Button
                                variant={viewMode === 'table' ? 'default' : 'outline'}
                                size="sm"
                                onClick={() => setViewMode('table')}
                                className="flex items-center gap-2"
                            >
                                <Table2 className="w-4 h-4" />
                                Table
                            </Button>
                            {/* <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setTestExpirationOpen(true)}
                                className="flex items-center gap-2 border-warning text-warning hover:bg-warning-light"
                            >
                                <TestTube className="w-4 h-4" />
                                Test Expiration
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setTestThreeDayReminderOpen(true)}
                                className="flex items-center gap-2 border-warning text-warning hover:bg-warning-light"
                            >
                                <TestTube className="w-4 h-4" />
                                Test 3-Day Reminder
                            </Button> */}
                        </div>
                        
                        {/* Pagination Info */}
                        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 text-sm text-muted-foreground">
                            <div>
                                Affichage de {showingStart} à {showingEnd} sur {total} participants
                            </div>
                            {lastPage > 1 && (
                                <div>
                                    Page {currentPageNum} sur {lastPage}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Search Bar */}
                    <div className="mb-3">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                            <Input
                                type="text"
                                placeholder="Rechercher par nom, email, username, téléphone, document ou code commercial..."
                                value={searchQuery}
                                onChange={(e) => {
                                    setSearchQuery(e.target.value);
                                }}
                                className="pl-10"
                            />
                        </div>
                    </div>

                    {prospectsData.length === 0 && (initialSearch || '').trim() && (
                        <div className="mb-4 p-4 bg-info-light border border-info rounded-lg">
                            <p className="text-info-foreground text-sm">
                                Aucun résultat trouvé pour "{initialSearch}". Veuillez essayer une autre recherche.
                            </p>
                        </div>
                    )}
                    
                    {prospectsData.length === 0 && !(initialSearch || '').trim() && !isLoading && (
                        <div className="mb-4 p-4 bg-info-light border border-info rounded-lg">
                            <p className="text-info-foreground text-sm">
                                Aucun participant trouvé.
                            </p>
                        </div>
                    )}

                    {isManager && (
                        <div className="flex items-center gap-2 mb-3">
                            <Button
                                variant={membersScope === 'mine' ? 'default' : 'outline'}
                                size="sm"
                                onClick={() => switchMembersScope('mine')}
                            >
                                {t('navigation.myMembers', { defaultValue: 'Mes membres' })}
                            </Button>
                            <Button
                                variant={membersScope === 'agency' ? 'default' : 'outline'}
                                size="sm"
                                onClick={() => switchMembersScope('agency')}
                            >
                                {t('navigation.agencyMembers', { defaultValue: "Membres d'agence" })}
                            </Button>
                        </div>
                    )}

                    {/* Filters */}
                    <div className="flex flex-wrap items-center gap-3 bg-card rounded-lg p-3 border">
                        <div className="flex items-center gap-2">
                            <Label className="text-sm text-muted-foreground">Status</Label>
                            <Select value={status || 'all'} onValueChange={(v) => {
                                const url = new URL(window.location.href);
                                url.searchParams.set('status', v);
                                if (commercialOnly) url.searchParams.set('commercial_only', '1');
                                else url.searchParams.delete('commercial_only');
                                if (searchQuery.trim()) url.searchParams.set('search', searchQuery.trim());
                                else url.searchParams.delete('search');
                                url.searchParams.delete('page');
                                router.visit(url.toString(), withLoadingVisit({ preserveScroll: true, preserveState: true, replace: true }));
                            }}>
                                <SelectTrigger className="h-9 w-[230px]"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All</SelectItem>
                                    <SelectItem value="member">Member</SelectItem>
                                    <SelectItem value="client">Client</SelectItem>
                                    <SelectItem value="client_expire">Client Expiré</SelectItem>
                                    <SelectItem value="expiring_in_3_days">Expire dans 3 jours</SelectItem>
                                    <SelectItem value="rappeler">A rappeler</SelectItem>
                                    <SelectItem value="en_attente_paiement">En attente de paiement</SelectItem>
                                    <SelectItem value="en_rdv">Clients en RDV</SelectItem>
                                    <SelectItem value="attente_rdv">Proposition acceptée sans RDV</SelectItem>
                                    <SelectItem value="pas_a_jour">Membres pas à jour</SelectItem>
                                    <SelectItem value="deactivated">Désactivé</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="flex items-center gap-2">
                            <Label className="text-sm text-muted-foreground">{t('profile.heardAboutCommercialCode')}</Label>
                            <Select value={commercialOnly ? 'commercial' : 'all'} onValueChange={(v) => {
                                const url = new URL(window.location.href);
                                if (v === 'commercial') url.searchParams.set('commercial_only', '1');
                                else url.searchParams.delete('commercial_only');
                                if (searchQuery.trim()) url.searchParams.set('search', searchQuery.trim());
                                else url.searchParams.delete('search');
                                url.searchParams.delete('page');
                                router.visit(url.toString(), withLoadingVisit({ preserveScroll: true, preserveState: true, replace: true }));
                            }}>
                                <SelectTrigger className="h-9 w-[200px]"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">{t('profile.filterAll')}</SelectItem>
                                    <SelectItem value="commercial">{t('profile.filterCommercialOnly')}</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                </div>

                {/* Cards View */}
                {viewMode === 'cards' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                        {isLoading ? (
                            [1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                                <Card key={i} className="overflow-hidden">
                                    <Skeleton className="w-full h-48" />
                                    <CardContent className="p-4 space-y-3">
                                        <Skeleton className="h-6 w-3/4" />
                                        <Skeleton className="h-4 w-full" />
                                        <Skeleton className="h-4 w-2/3" />
                                        <Skeleton className="h-10 w-full" />
                                    </CardContent>
                                </Card>
                            ))
                        ) : (
                            prospectsData.map((u) => (
                            <Card key={u.id} className="overflow-hidden hover:shadow-lg transition-shadow">
                                <div className="relative">
                                    <img
                                        src={getProfilePicture(u)}
                                        alt={u.name}
                                        className="w-full h-48 object-cover"
                                        onError={(e) => {
                                            e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(u.name)}&background=random`;
                                        }}
                                    />
                                    {/* Overlay Tags */}
                                    <div className="absolute top-2 right-2 flex flex-col gap-2">
                                        <div className="flex gap-2">
                                            <Badge className="bg-foreground text-background text-xs px-2 py-1">
                                                {getStep(u)}
                                            </Badge>
                                            <Badge className="bg-success text-success-foreground text-xs px-2 py-1 flex items-center gap-1">
                                                <CheckCircle className="w-3 h-3" />
                                                Confirmed
                                            </Badge>
                                        </div>
                                        <div className="flex gap-2">
                                            <Badge className={`${getStatusInfo(u.status).className} text-xs px-2 py-1`}>
                                                {getStatusInfo(u.status).label}
                                            </Badge>
                                            {u.profile?.account_status === 'desactivated' ? (
                                                <Badge variant="destructive" className="text-xs px-2 py-1">Désactivé</Badge>
                                            ) : u.rejection_reason ? (
                                                <Badge className="bg-error text-error-foreground text-xs px-2 py-1">Rejeté</Badge>
                                            ) : null}
                                            {!!u.to_rappeler && (
                                                <Badge className="bg-warning text-warning-foreground text-xs px-2 py-1">
                                                    A rappeler
                                                </Badge>
                                            )}
                                            {u.expiring_in_3_days && (
                                                <Badge className="bg-warning text-warning-foreground text-xs px-2 py-1">
                                                    Expire dans 3 jours
                                                </Badge>
                                            )}
                                        </div>
                                    </div>
                                </div>
                                <CardContent className="p-4 space-y-3">
                                    <div>
                                        <h3 className="font-semibold text-lg"><ProfileLink user={u} /></h3>
                                    </div>
                                    
                                    <div className="flex items-start gap-2 text-sm text-muted-foreground">
                                        <Mail className="w-4 h-4 mt-0.5 flex-shrink-0" />
                                        <span className="truncate">{u.email || 'N/A'}</span>
                                    </div>
                                    
                                    <div className="flex items-start gap-2 text-sm text-muted-foreground">
                                        <MapPin className="w-4 h-4 mt-0.5 flex-shrink-0" />
                                        <span className="truncate">{getLocation(u)}</span>
                                    </div>
                                    
                                    <div className="flex items-start gap-2 text-sm">
                                        <CheckCircle className="w-4 h-4 mt-0.5 flex-shrink-0 text-green-600" />
                                        <span>Approved by {u.approvedBy?.name || u.approved_by?.name || 'Unknown'}</span>
                                    </div>
                                    
                                    {u.expiring_in_3_days && (
                                        <div className="flex items-start gap-2 text-sm bg-warning-light border border-warning rounded-lg p-2">
                                            <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0 text-warning" />
                                            <div className="flex flex-col">
                                                <span className="font-semibold text-warning-foreground">Expire dans 3 jours</span>
                                                {u.expiration_date && (
                                                    <span className="text-xs text-warning-foreground">Date: {u.expiration_date}</span>
                                                )}
                                                {u.expiring_pack_name && (
                                                    <span className="text-xs text-warning-foreground">Pack: {u.expiring_pack_name}</span>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                    
                                    <div className="pt-2">
                                        {/* Primary Actions - Compact Grid */}
                                        <div className="grid grid-cols-2 gap-1.5 mb-1.5">
                                            {u.profile?.account_status === 'desactivated' ? (
                                                <Button
                                                    variant="default"
                                                    size="sm"
                                                    className="text-xs"
                                                    onClick={() => {
                                                        setSelectedUserForStatus(u);
                                                        setStatusReason('');
                                                        setActivateDialogOpen(true);
                                                    }}
                                                >
                                                    {t('staff.activate')}
                                                </Button>
                                            ) : (
                                                <Button
                                                    variant="destructive"
                                                    size="sm"
                                                    className="text-xs"
                                                    onClick={() => {
                                                        setSelectedUserForStatus(u);
                                                        setStatusReason('');
                                                        setDeactivateDialogOpen(true);
                                                    }}
                                                >
                                                    {t('staff.deactivate')}
                                                </Button>
                                            )}
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                className="text-xs hover:bg-[#096725] hover:text-white"
                                                onClick={() => window.open(`/profile/${u.username || u.id}`, '_blank', 'noopener,noreferrer')}
                                            >
                                                {t('staff.validatedProspects.findStory')}
                                            </Button>
                                        </div>
                                        
                                        {/* Secondary Actions - Compact Grid */}
                                        <div className="grid grid-cols-2 gap-1.5 mb-1.5">
                                            {canMarkAsRappeler(u) && !u.to_rappeler && (
                                                <Button
                                                    variant="default"
                                                    size="sm"
                                                    className="text-xs bg-warning hover:opacity-90"
                                                    onClick={() => handleMarkAsRappeler(u)}
                                                >
                                                    <Phone className="w-3 h-3 mr-1" />
                                                    Rappeler
                                                </Button>
                                            )}
                                            {(u.status === 'member' || u.status === 'client_expire') && !u.has_bill && (
                                                <Button
                                                    variant="default"
                                                    size="sm"
                                                    className="text-xs bg-info hover:opacity-90"
                                                    onClick={() => handleCreateSubscription(u)}
                                                >
                                                    Abonnement
                                                </Button>
                                            )}
                                            {(u.status === 'member' || u.status === 'client_expire') && u.has_bill && (
                                                <Button
                                                    variant="default"
                                                    size="sm"
                                                    className="text-xs bg-success hover:opacity-90"
                                                    onClick={() => handleMarkAsClient(u.id)}
                                                    disabled={loading[u.id]}
                                                >
                                                    {loading[u.id] ? '...' : 'Client'}
                                                </Button>
                                            )}
                                            {canEditProfile(u) && (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    className="text-xs border-blue-500 text-blue-600 hover:bg-blue-50"
                                                    onClick={() => router.visit(`/staff/prospects/${u.id}/profile/edit`)}
                                                >
                                                    <Pencil className="w-3 h-3 mr-1" />
                                                    Modifier
                                                </Button>
                                            )}
                                            {(userRole === 'admin' || userRole === 'matchmaker' || userRole === 'manager') && (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    className="text-xs"
                                                    onClick={() => router.visit(`/staff/prospects/${u.id}/activity`)}
                                                >
                                                    <FileText className="w-3 h-3 mr-1" />
                                                    Activité
                                                </Button>
                                            )}
                                            {canTransferUser(u) && (
                                                u.pending_transfer_request ? (
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        className="text-xs bg-warning/10 border-warning text-warning hover:bg-warning/20"
                                                        disabled
                                                    >
                                                        <ArrowRightLeft className="w-3 h-3 mr-1" />
                                                        En attente
                                                    </Button>
                                                ) : (
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        className="text-xs"
                                                        onClick={() => handleTransferClick(u)}
                                                    >
                                                        <ArrowRightLeft className="w-3 h-3 mr-1" />
                                                        Transférer
                                                    </Button>
                                                )
                                            )}
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                            ))
                        )}
                    </div>
                )}

                {/* Table View */}
                {viewMode === 'table' && (
                    <Card className="overflow-hidden border border-slate-200/80 bg-white shadow-sm">
                        <CardContent className="p-0">
                            <div className="overflow-x-auto">
                                <Table className="min-w-[960px]">
                                    <TableHeader className="bg-slate-50">
                                        <TableRow className="border-b border-slate-200/80">
                                            <TableHead className="px-5 py-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Name</TableHead>
                                            <TableHead className="px-5 py-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{t('staff.tableHeaders.gender')}</TableHead>
                                            {/* <TableHead>Email</TableHead> */}
                                            <TableHead className="hidden md:table-cell px-5 py-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Phone</TableHead>
                                            <TableHead className="hidden lg:table-cell px-5 py-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500">City</TableHead>
                                            <TableHead className="hidden xl:table-cell px-5 py-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{t('profile.heardAboutCommercialCode')}</TableHead>
                                            <TableHead className="px-5 py-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Step</TableHead>
                                            <TableHead className="px-5 py-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Status</TableHead>
                                            <TableHead className="px-5 py-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{t('staff.tableHeaders.accountStatus')}</TableHead>
                                            <TableHead className="px-5 py-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Actions</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody className="divide-y divide-slate-100">
                                        {isLoading ? (
                                            [1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                                                <TableRow key={i} className="h-16">
                                                    <TableCell className="px-5"><Skeleton className="h-4 w-32" /></TableCell>
                                                    <TableCell className="px-5"><Skeleton className="h-4 w-20" /></TableCell>
                                                    <TableCell className="px-5"><Skeleton className="h-4 w-40" /></TableCell>
                                                    <TableCell className="hidden md:table-cell px-5"><Skeleton className="h-4 w-24" /></TableCell>
                                                    <TableCell className="hidden lg:table-cell px-5"><Skeleton className="h-4 w-28" /></TableCell>
                                                    <TableCell className="hidden xl:table-cell px-5"><Skeleton className="h-4 w-28" /></TableCell>
                                                    <TableCell className="px-5"><Skeleton className="h-6 w-16" /></TableCell>
                                                    <TableCell className="px-5"><Skeleton className="h-6 w-20" /></TableCell>
                                                    <TableCell className="px-5"><Skeleton className="h-4 w-24" /></TableCell>
                                                    <TableCell className="px-5"><Skeleton className="h-6 w-16" /></TableCell>
                                                    <TableCell className="px-5">
                                                        <div className="flex items-center gap-2">
                                                            <Skeleton className="h-8 w-20" />
                                                            <Skeleton className="h-8 w-8" />
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            ))
                                        ) : (
                                            prospectsData.map((u) => (
                                            <TableRow 
                                                key={u.id}
                                                className="h-16 border-b border-slate-100 hover:bg-slate-50/70"
                                            >
                                                <TableCell className="px-5 font-medium text-slate-900"><ProfileLink user={u} inTable /></TableCell>
                                                <TableCell className="px-5 text-slate-600">{u.gender || 'N/A'}</TableCell>
                                                {/* <TableCell>{u.email || 'N/A'}</TableCell> */}
                                                <TableCell className="hidden md:table-cell px-5 text-slate-600">{u.phone || 'N/A'}</TableCell>
                                                <TableCell className="hidden lg:table-cell px-5 text-slate-600">{getLocation(u)}</TableCell>
                                                <TableCell className="hidden xl:table-cell px-5 text-slate-600 text-sm">{getCommercialCodeDisplay(u)}</TableCell>
                                                <TableCell className="px-5">
                                                    <Badge className="bg-foreground text-background">
                                                        {getStep(u)}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell className="px-5">
                                                    <div className="flex flex-col gap-1">
                                                        <Badge className="bg-success-bg text-success flex items-center gap-1 w-fit">
                                                            <CheckCircle className="w-3 h-3" />
                                                            Approved
                                                        </Badge>
                                                        <Badge className={`${getStatusInfo(u.status).className} w-fit text-xs`}>
                                                            {getStatusInfo(u.status).label}
                                                        </Badge>
                                                        {(u.to_rappeler === true || u.to_rappeler === 1) && (
                                                            <Badge className="bg-warning text-warning-foreground w-fit text-xs">
                                                                A rappeler
                                                            </Badge>
                                                        )}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="px-5">
                                                    {u.profile?.account_status === 'desactivated' ? (
                                                        <Badge variant="destructive">Désactivé</Badge>
                                                    ) : u.rejection_reason ? (
                                                        <Badge className="bg-error text-error-foreground">Rejeté</Badge>
                                                    ) : (
                                                        <Badge variant="default">Actif</Badge>
                                                    )}
                                                </TableCell>
                                                <TableCell className="px-5">
                                                    <Button
                                                        size="sm"
                                                        className="bg-rose-800 text-white hover:bg-rose-900 gap-2"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleOpenActions(u);
                                                        }}
                                                    >
                                                        <UserCog className="w-4 h-4" />
                                                        Gérer le profil
                                                    </Button>
                                                </TableCell>
                                            </TableRow>
                                            ))
                                        )}
                                    </TableBody>
                                </Table>
                            </div>
                            
                            {prospectsData.length === 0 && !(initialSearch || '').trim() && !isLoading && (
                                <div className="border-t border-slate-100 px-6 py-10 text-center">
                                    <p className="text-sm text-slate-500">No participants found.</p>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                )}

                {/* Pagination Controls */}
                {viewMode === 'table' && hasPagination && (
                    <div className="flex flex-col gap-3 rounded-xl border border-slate-200/80 bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="text-sm text-slate-500">
                            Affichage de {showingStart} à {showingEnd} sur {total} participants
                        </div>
                        <div className="flex items-center gap-2">
                            <Button
                                variant="outline"
                                size="icon"
                                onClick={() => handlePageChange(currentPageNum - 1)}
                                disabled={currentPageNum === 1}
                                className="h-9 w-9"
                                aria-label="Previous page"
                            >
                                <ChevronLeft className="h-4 w-4" />
                            </Button>
                            <div className="flex items-center gap-1">
                                {Array.from({ length: Math.min(3, lastPage) }, (_, i) => {
                                    let pageNum;
                                    if (lastPage <= 5) {
                                        pageNum = i + 1;
                                    } else if (currentPageNum <= 3) {
                                        pageNum = i + 1;
                                    } else if (currentPageNum >= lastPage - 2) {
                                        pageNum = lastPage - 4 + i;
                                    } else {
                                        pageNum = currentPageNum - 2 + i;
                                    }
                                    
                                    return (
                                        <Button
                                            key={pageNum}
                                            variant={currentPageNum === pageNum ? 'default' : 'outline'}
                                            size="sm"
                                            onClick={() => handlePageChange(pageNum)}
                                            className="h-9 w-9"
                                        >
                                            {pageNum}
                                        </Button>
                                    );
                                })}
                                {lastPage > 5 && currentPageNum < lastPage - 2 && (
                                    <span className="px-2 text-sm text-slate-400">…</span>
                                )}
                            </div>
                            <Button
                                variant="outline"
                                size="icon"
                                onClick={() => handlePageChange(currentPageNum + 1)}
                                disabled={currentPageNum === lastPage}
                                className="h-9 w-9"
                                aria-label="Next page"
                            >
                                <ChevronRight className="h-4 w-4" />
                            </Button>
                        </div>
                    </div>
                )}
            </div>

            {/* Subscription Form Dialog */}
            <Dialog open={subscriptionOpen} onOpenChange={setSubscriptionOpen}>
                <DialogContent className="max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>{t('staff.validatedProspects.createInvoice')}</DialogTitle>
                        <DialogDescription>
                            {t('staff.validatedProspects.createInvoiceDescription', { name: selectedUser?.name })}
                        </DialogDescription>
                    </DialogHeader>
                    
                    <div className="space-y-4">
                        {/* Matrimonial Pack Selection */}
                        <div className="space-y-2">
                            <Label htmlFor="matrimonial_pack">Pack Matrimonial</Label>
                            <Select 
                                value={subscriptionData.matrimonial_pack_id} 
                                onValueChange={(value) => setSubscriptionData(prev => ({ ...prev, matrimonial_pack_id: value }))}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Sélectionner un pack" />
                                </SelectTrigger>
                                <SelectContent>
                                    {matrimonialPacks.map((pack) => (
                                        <SelectItem key={pack.id} value={pack.id.toString()}>
                                            {pack.name} - {pack.duration} mois
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        {/* Pack Price */}
                        <div className="space-y-2">
                            <Label htmlFor="pack_price">Prix du Pack (MAD)</Label>
                            <Input
                                id="pack_price"
                                type="number"
                                value={subscriptionData.pack_price}
                                onChange={(e) => setSubscriptionData(prev => ({ ...prev, pack_price: e.target.value }))}
                                placeholder="Entrez le prix"
                            />
                        </div>

                        {/* Pack Advantages */}
                        <div className="space-y-2">
                            <Label>Avantages du Pack</Label>
                            <div className="grid grid-cols-2 gap-2">
                                {[
                                    'Suivi et accompagnement personnalisé',
                                    'Suivi et accompagnement approfondi',
                                    'Suivi et accompagnement premium',
                                    'Suivi et accompagnement exclusif avec assistance personnalisée',
                                    'Rendez-vous avec des profils compatibles',
                                    'Rendez-vous avec des profils correspondant à vos attentes',
                                    'Rendez-vous avec des profils soigneusement sélectionnés',
                                    'Rendez-vous illimités avec des profils rigoureusement sélectionnés',
                                    'Formations pré-mariage avec le profil choisi',
                                    'Formations pré-mariage avancées avec le profil choisi',
                                    'Accès prioritaire aux nouveaux profils',
                                    'Accès prioritaire aux profils VIP',
                                    'Réduction à vie sur les séances de conseil conjugal et coaching familial (-10% à -25%)'
                                ].map((advantage) => (
                                    <div key={advantage} className="flex items-center space-x-2">
                                        <Checkbox
                                            id={advantage}
                                            checked={subscriptionData.pack_advantages.includes(advantage)}
                                            onCheckedChange={(checked) => handleAdvantageChange(advantage, checked)}
                                        />
                                        <Label htmlFor={advantage} className="text-sm">
                                            {advantage}
                                        </Label>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Payment Mode */}
                        <div className="space-y-2">
                            <Label htmlFor="payment_mode">Mode de Paiement</Label>
                            <Select 
                                value={subscriptionData.payment_mode} 
                                onValueChange={(value) => setSubscriptionData(prev => ({ ...prev, payment_mode: value }))}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Sélectionner un mode de paiement" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="Virement">Virement</SelectItem>
                                    <SelectItem value="Caisse agence">Caisse agence</SelectItem>
                                    <SelectItem value="Chèque">Chèque</SelectItem>
                                    <SelectItem value="CMI">CMI</SelectItem>
                                    <SelectItem value="TPE">TPE</SelectItem>
                                    <SelectItem value="Avance">Avance</SelectItem>
                                    <SelectItem value="Reliquat">Reliquat</SelectItem>
                                    <SelectItem value="RDV">RDV</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        {/* Action Buttons */}
                        <div className="flex justify-end space-x-2 pt-4">
                            <Button
                                variant="outline"
                                onClick={() => setSubscriptionOpen(false)}
                            >
                                Annuler
                            </Button>
                            <Button
                                onClick={handleBillSubmit}
                                disabled={loading.bill}
                                className="bg-blue-600 hover:bg-blue-700"
                            >
                                {loading.bill ? 'Création...' : 'Créer la Facture'}
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>

            {/* Test Subscription Expiration Dialog */}
            {/* <Dialog open={testExpirationOpen} onOpenChange={setTestExpirationOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>Test Subscription Expiration</DialogTitle>
                        <DialogDescription>
                            Select a client to test subscription expiration. This will:
                            <ul className="list-disc list-inside mt-2 space-y-1 text-sm">
                                <li>Set subscription end date to today</li>
                                <li>Change user status to "client_expire"</li>
                                <li>Send expiration email</li>
                            </ul>
                        </DialogDescription>
                    </DialogHeader>
                    
                    <div className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="test-user">Select Client</Label>
                            <Select 
                                value={testUser?.id?.toString() || ''} 
                                onValueChange={(value) => {
                                    const user = prospectsData.find(u => u.id.toString() === value);
                                    setTestUser(user);
                                }}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Select a client to test" />
                                </SelectTrigger>
                                <SelectContent>
                                    {prospectsData
                                        .filter(u => (u.status === 'client' || u.status === 'client_expire') && u.subscriptions?.some(s => s.status === 'active'))
                                        .map((user) => {
                                            const activeSub = user.subscriptions?.find(s => s.status === 'active');
                                            return (
                                                <SelectItem key={user.id} value={user.id.toString()}>
                                                    {user.name} - Expires: {activeSub?.subscription_end ? new Date(activeSub.subscription_end).toLocaleDateString('fr-FR') : 'N/A'}
                                                </SelectItem>
                                            );
                                        })}
                                </SelectContent>
                            </Select>
                        </div>

                        {testUser && (
                            <div className="bg-warning-light border border-warning rounded-lg p-3">
                                    <p className="text-sm text-warning-foreground">
                                    <strong>Warning:</strong> This will modify the subscription end date for <strong>{testUser.name}</strong> and send an email. This is a test action.
                                </p>
                            </div>
                        )}

                        <div className="flex justify-end space-x-2 pt-4">
                            <Button
                                variant="outline"
                                onClick={() => {
                                    setTestExpirationOpen(false);
                                    setTestUser(null);
                                }}
                            >
                                Cancel
                            </Button>
                            <Button
                                onClick={confirmTestExpiration}
                                disabled={!testUser || loading[`test_${testUser?.id}`]}
                                className="bg-warning hover:opacity-90"
                            >
                                {loading[`test_${testUser?.id}`] ? 'Testing...' : 'Test Expiration'}
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog> */}

            {/* Test 3-Day Reminder Dialog */}
            {/* <Dialog open={testThreeDayReminderOpen} onOpenChange={setTestThreeDayReminderOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>Test 3-Day Reminder</DialogTitle>
                        <DialogDescription>
                            Select a client to test 3-day expiration reminder. This will:
                            <ul className="list-disc list-inside mt-2 space-y-1 text-sm">
                                <li>Set subscription end date to 3 days from now</li>
                                <li>Send reminder email to the client</li>
                                <li>Display alert in matchmaker dashboard</li>
                            </ul>
                        </DialogDescription>
                    </DialogHeader>
                    
                    <div className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="test-3day-user">Select Client</Label>
                            <Select 
                                value={testThreeDayUser?.id?.toString() || ''} 
                                onValueChange={(value) => {
                                    const user = prospectsData.find(u => u.id.toString() === value);
                                    setTestThreeDayUser(user);
                                }}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Select a client to test" />
                                </SelectTrigger>
                                <SelectContent>
                                    {prospectsData
                                        .filter(u => (u.status === 'client' || u.status === 'client_expire') && u.subscriptions?.some(s => s.status === 'active'))
                                        .map((user) => {
                                            const activeSub = user.subscriptions?.find(s => s.status === 'active');
                                            return (
                                                <SelectItem key={user.id} value={user.id.toString()}>
                                                    {user.name} - Expires: {activeSub?.subscription_end ? new Date(activeSub.subscription_end).toLocaleDateString('fr-FR') : 'N/A'}
                                                </SelectItem>
                                            );
                                        })}
                                </SelectContent>
                            </Select>
                        </div>

                        {testThreeDayUser && (
                            <div className="bg-warning-light border border-warning rounded-lg p-3">
                                <p className="text-sm text-warning-foreground">
                                    <strong>Warning:</strong> This will modify the subscription end date for <strong>{testThreeDayUser.name}</strong> to 3 days from now and send a reminder email. This is a test action.
                                </p>
                            </div>
                        )}

                        <div className="flex justify-end space-x-2 pt-4">
                            <Button
                                variant="outline"
                                onClick={() => {
                                    setTestThreeDayReminderOpen(false);
                                    setTestThreeDayUser(null);
                                }}
                            >
                                Cancel
                            </Button>
                            <Button
                                onClick={confirmTestThreeDayReminder}
                                disabled={!testThreeDayUser || loading[`test_3day_${testThreeDayUser?.id}`]}
                                className="bg-warning hover:opacity-90"
                            >
                                {loading[`test_3day_${testThreeDayUser?.id}`] ? 'Testing...' : 'Test 3-Day Reminder'}
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog> */}

            {/* Activate Account Dialog */}
            <Dialog open={activateDialogOpen} onOpenChange={setActivateDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{t('staff.activateDialog.title')}</DialogTitle>
                        <DialogDescription>
                            {t('staff.activateDialog.description', { name: selectedUserForStatus?.name })}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="grid gap-2">
                            <Label htmlFor="activation-reason">{t('staff.activateDialog.activationReason')}</Label>
                            <Textarea
                                id="activation-reason"
                                value={statusReason}
                                onChange={(e) => setStatusReason(e.target.value)}
                                placeholder={t('staff.activateDialog.activationReasonPlaceholder')}
                                rows={4}
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setActivateDialogOpen(false)}>
                            {t('common.cancel')}
                        </Button>
                        <Button
                            onClick={() => {
                                if (!statusReason.trim()) return;
                                setStatusSubmitting(true);
                                router.post(`/staff/users/${selectedUserForStatus.id}/activate`, {
                                    reason: statusReason
                                }, {
                                    onSuccess: () => {
                                        setActivateDialogOpen(false);
                                        setStatusReason('');
                                        setSelectedUserForStatus(null);
                                        setStatusSubmitting(false);
                                    },
                                    onError: () => {
                                        setStatusSubmitting(false);
                                    }
                                });
                            }}
                            disabled={!statusReason.trim() || statusSubmitting}
                        >
                            {statusSubmitting ? t('staff.activateDialog.activating') : t('staff.activateDialog.activateButton')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Deactivate Account Dialog */}
            <Dialog open={deactivateDialogOpen} onOpenChange={setDeactivateDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{t('staff.deactivateDialog.title')}</DialogTitle>
                        <DialogDescription>
                            {t('staff.deactivateDialog.description', { name: selectedUserForStatus?.name })}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="grid gap-2">
                            <Label htmlFor="deactivation-reason">{t('staff.deactivateDialog.deactivationReason')}</Label>
                            <Textarea
                                id="deactivation-reason"
                                value={statusReason}
                                onChange={(e) => setStatusReason(e.target.value)}
                                placeholder={t('staff.deactivateDialog.deactivationReasonPlaceholder')}
                                rows={4}
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setDeactivateDialogOpen(false)}>
                            {t('common.cancel')}
                        </Button>
                        <Button
                            variant="destructive"
                            onClick={() => {
                                if (!statusReason.trim()) return;
                                setStatusSubmitting(true);
                                router.post(`/staff/users/${selectedUserForStatus.id}/deactivate`, {
                                    reason: statusReason
                                }, {
                                    onSuccess: () => {
                                        setDeactivateDialogOpen(false);
                                        setStatusReason('');
                                        setSelectedUserForStatus(null);
                                        setStatusSubmitting(false);
                                    },
                                    onError: () => {
                                        setStatusSubmitting(false);
                                    }
                                });
                            }}
                            disabled={!statusReason.trim() || statusSubmitting}
                        >
                            {statusSubmitting ? t('staff.deactivateDialog.deactivating') : t('staff.deactivateDialog.deactivateButton')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* User Info Modal */}
            <Dialog open={userInfoModalOpen} onOpenChange={setUserInfoModalOpen}>
                <DialogContent className="w-[95vw] sm:w-full sm:max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200/70 bg-white p-5 sm:p-6 shadow-2xl">
                    {selectedUserForInfo && (
                        <>
                            <div className="flex items-center justify-between">
                                <DialogTitle className="text-lg font-semibold text-slate-900">
                                    Gestion du Profil
                                </DialogTitle>
                            </div>
                            <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                                <div className="relative">
                                    <img
                                        src={getProfilePicture(selectedUserForInfo)}
                                        alt={selectedUserForInfo.name}
                                        className="h-12 w-12 rounded-full object-cover"
                                        onError={(e) => {
                                            e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(selectedUserForInfo.name)}&background=random`;
                                        }}
                                    />
                                    <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-emerald-500" />
                                </div>
                                <div>
                                    <div className="text-sm font-semibold text-slate-900"><ProfileLink user={selectedUserForInfo} /></div>
                                    <div className="text-xs text-muted-foreground"><span  className='text-md font-bold'>Email : </span>{selectedUserForInfo.email}</div>
                                </div>
                            </div>

                            <div className="mt-4 space-y-2">
                                {canEditProfile(selectedUserForInfo) && (
                                    <button
                                        type="button"
                                        className="flex w-full items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-100"
                                        onClick={() => {
                                            setUserInfoModalOpen(false);
                                            router.visit(`/staff/prospects/${selectedUserForInfo.id}/profile/edit`);
                                        }}
                                    >
                                        <Pencil className="h-4 w-4 text-rose-700" />
                                        Éditer le profil
                                    </button>
                                )}
                                {canEditProfile(selectedUserForInfo) && (
                                    <button
                                        type="button"
                                        className="flex w-full items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-100"
                                        onClick={() => {
                                            setUserInfoModalOpen(false);
                                            openValidationUpdateModal(selectedUserForInfo);
                                        }}
                                    >
                                        <FileText className="h-4 w-4 text-rose-700" />
                                        Mettre à jour infos de validation
                                    </button>
                                )}
                                <button
                                    type="button"
                                    className="flex w-full items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-100"
                                    onClick={() => {
                                        setUserInfoModalOpen(false);
                                        handleViewProfile();
                                    }}
                                >
                                    <Eye className="h-4 w-4 text-rose-700" />
                                    Voir les détails
                                </button>
                                {(selectedUserForInfo.status === 'member' || selectedUserForInfo.status === 'client_expire') && !selectedUserForInfo.has_bill && (
                                    <button
                                        type="button"
                                        className="flex w-full items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-100"
                                        onClick={() => {
                                            setUserInfoModalOpen(false);
                                            handleCreateSubscription(selectedUserForInfo);
                                        }}
                                    >
                                        <CreditCard className="h-4 w-4 text-rose-700" />
                                        Créer un abonnement
                                    </button>
                                )}
                                {canTransferUser(selectedUserForInfo) && (
                                    <button
                                        type="button"
                                        className="flex w-full items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-100"
                                        onClick={() => {
                                            setUserInfoModalOpen(false);
                                            handleTransferClick(selectedUserForInfo);
                                        }}
                                    >
                                        <ArrowRightLeft className="h-4 w-4 text-rose-700" />
                                        Transférer le dossier
                                    </button>
                                )}
                                {canMarkAsRappeler(selectedUserForInfo) && !selectedUserForInfo.to_rappeler && (
                                    <button
                                        type="button"
                                        className="flex w-full items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-100"
                                        onClick={() => {
                                            setUserInfoModalOpen(false);
                                            handleMarkAsRappeler(selectedUserForInfo);
                                        }}
                                    >
                                        <Phone className="h-4 w-4 text-rose-700" />
                                        Rappeler
                                    </button>
                                )}
                                {(selectedUserForInfo.status === 'member' || selectedUserForInfo.status === 'client_expire') && selectedUserForInfo.has_bill && (
                                    <button
                                        type="button"
                                        className="flex w-full items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60"
                                        onClick={() => {
                                            setUserInfoModalOpen(false);
                                            handleMarkAsClient(selectedUserForInfo.id);
                                        }}
                                        disabled={loading[selectedUserForInfo.id]}
                                    >
                                        <UserCheck className="h-4 w-4 text-rose-700" />
                                        {loading[selectedUserForInfo.id] ? '...' : 'Passer client'}
                                    </button>
                                )}
                                <button
                                    type="button"
                                    className="flex w-full items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-100"
                                    onClick={() => openPasswordDialog()}
                                >
                                    <KeyRound className="h-4 w-4 text-rose-700" />
                                    Changer le mot de passe
                                </button>
                                {canResendCredentials(selectedUserForInfo) && (
                                    <button
                                        type="button"
                                        className="flex w-full items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60"
                                        onClick={() => setResendCredentialsOpen(true)}
                                        disabled={resendingCredentials}
                                    >
                                        <Mail className="h-4 w-4 text-rose-700" />
                                        {resendingCredentials ? 'Envoi...' : 'Renvoyer les identifiants'}
                                    </button>
                                )}
                                <button
                                    type="button"
                                    className="flex w-full items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-100"
                                    onClick={() => {
                                        setUserInfoModalOpen(false);
                                        handleCopyLink();
                                    }}
                                >
                                    <LinkIcon className="h-4 w-4 text-rose-700" />
                                    Copier le lien
                                </button>
                            </div>

                            <div className="mt-4 border-t border-slate-100 pt-4">
                                {selectedUserForInfo.profile?.account_status === 'desactivated' ? (
                                    <button
                                        type="button"
                                        className="flex w-full items-center gap-3 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700 hover:bg-emerald-100"
                                        onClick={() => {
                                            setUserInfoModalOpen(false);
                                            setSelectedUserForStatus(selectedUserForInfo);
                                            setStatusReason('');
                                            setActivateDialogOpen(true);
                                        }}
                                    >
                                        <UserCheck className="h-4 w-4" />
                                        Réactiver le compte
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        className="flex w-full items-center gap-3 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700 hover:bg-rose-100"
                                        onClick={() => {
                                            setUserInfoModalOpen(false);
                                            setSelectedUserForStatus(selectedUserForInfo);
                                            setStatusReason('');
                                            setDeactivateDialogOpen(true);
                                        }}
                                    >
                                        <UserX className="h-4 w-4" />
                                        Désactiver le compte
                                    </button>
                                )}
                            </div>
                        </>
                    )}
                </DialogContent>
            </Dialog>

            <Dialog open={validationModalOpen} onOpenChange={setValidationModalOpen}>
                <DialogContent className="sm:max-w-[620px] max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Mettre à jour infos de validation</DialogTitle>
                        <DialogDescription>
                            Modifier les informations de validation pour {selectedUserForValidation?.name}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-2">
                        <div className="grid gap-2">
                            <Label htmlFor="validation-document-type">Document Type</Label>
                            <Select
                                value={validationData.document_type}
                                onValueChange={(value) => setValidationData((prev) => ({ ...prev, document_type: value }))}
                            >
                                <SelectTrigger className="h-9 w-full"><SelectValue placeholder="Select document type" /></SelectTrigger>
                                <SelectContent>
                                    {DOCUMENT_TYPE_OPTIONS.map((option) => (
                                        <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="validation-cin">{getDocumentLabel(validationData.document_type)}</Label>
                            <Input
                                id="validation-cin"
                                value={validationData.cin}
                                onChange={(e) => setValidationData((prev) => ({ ...prev, cin: e.target.value }))}
                                placeholder="Ex: AB12345 or B-123456"
                            />
                            {validationCinDecryptFailed && (
                                <p className="text-xs text-amber-600">
                                    Un numéro existant est enregistré mais n'a pas pu être déchiffré (clé de chiffrement différente). Veuillez le ressaisir.
                                </p>
                            )}
                            {validationErrors.cin && <p className="text-xs text-red-600">{validationErrors.cin}</p>}
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="validation-front">Identity Card Front (optional replacement)</Label>
                            <Input
                                id="validation-front"
                                type="file"
                                accept="image/*"
                                onChange={(e) => {
                                    const file = e.target.files?.[0] || null;
                                    setValidationData((prev) => ({ ...prev, identity_card_front: file }));
                                }}
                            />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="validation-service">Service</Label>
                            <Select
                                value={validationData.service_id}
                                onValueChange={(value) => setValidationData((prev) => ({ ...prev, service_id: value }))}
                            >
                                <SelectTrigger className="h-9 w-full"><SelectValue placeholder="Choose a service" /></SelectTrigger>
                                <SelectContent>
                                    {validationServices.map((service) => (
                                        <SelectItem key={service.id} value={String(service.id)}>{service.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            {validationErrors.service_id && <p className="text-xs text-red-600">{validationErrors.service_id}</p>}
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="validation-pack">Matrimonial Pack</Label>
                            <Select
                                value={validationData.matrimonial_pack_id}
                                onValueChange={(value) => setValidationData((prev) => ({ ...prev, matrimonial_pack_id: value }))}
                            >
                                <SelectTrigger className="h-9 w-full"><SelectValue placeholder="Choose a pack" /></SelectTrigger>
                                <SelectContent>
                                    {validationPacks.map((pack) => (
                                        <SelectItem key={pack.id} value={String(pack.id)}>{pack.name} - {pack.duration} mois</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            {validationErrors.matrimonial_pack_id && <p className="text-xs text-red-600">{validationErrors.matrimonial_pack_id}</p>}
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="validation-pack-price">Pack Price (MAD)</Label>
                            <Input
                                id="validation-pack-price"
                                type="number"
                                value={validationData.pack_price}
                                onChange={(e) => setValidationData((prev) => ({ ...prev, pack_price: e.target.value }))}
                                placeholder="Enter price"
                            />
                            {validationErrors.pack_price && <p className="text-xs text-red-600">{validationErrors.pack_price}</p>}
                        </div>
                        <div className="grid gap-2">
                            <Label>Pack Advantages</Label>
                            <div className="grid gap-2 max-h-40 overflow-y-auto border rounded p-2">
                                {VALIDATION_ADVANTAGES.map((advantage) => (
                                    <label key={advantage} className="flex items-center gap-2">
                                        <input
                                            type="checkbox"
                                            checked={validationData.pack_advantages.includes(advantage)}
                                            onChange={(e) => {
                                                if (e.target.checked) {
                                                    setValidationData((prev) => ({ ...prev, pack_advantages: [...prev.pack_advantages, advantage] }));
                                                } else {
                                                    setValidationData((prev) => ({ ...prev, pack_advantages: prev.pack_advantages.filter((a) => a !== advantage) }));
                                                }
                                            }}
                                        />
                                        <span className="text-sm">{advantage}</span>
                                    </label>
                                ))}
                            </div>
                            {validationErrors.pack_advantages && <p className="text-xs text-red-600">{validationErrors.pack_advantages}</p>}
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="validation-payment-mode">Mode de Paiement</Label>
                            <Select
                                value={validationData.payment_mode}
                                onValueChange={(value) => setValidationData((prev) => ({ ...prev, payment_mode: value }))}
                            >
                                <SelectTrigger className="h-9 w-full"><SelectValue placeholder="Choisir un mode de paiement" /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="Virement">Virement</SelectItem>
                                    <SelectItem value="Caisse agence">Caisse agence</SelectItem>
                                    <SelectItem value="Chèque">Chèque</SelectItem>
                                    <SelectItem value="CMI">CMI</SelectItem>
                                    <SelectItem value="TPE">TPE</SelectItem>
                                    <SelectItem value="Avance">Avance</SelectItem>
                                    <SelectItem value="Reliquat">Reliquat</SelectItem>
                                    <SelectItem value="RDV">RDV</SelectItem>
                                </SelectContent>
                            </Select>
                            {validationErrors.payment_mode && <p className="text-xs text-red-600">{validationErrors.payment_mode}</p>}
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="validation-notes">Notes</Label>
                            <Textarea
                                id="validation-notes"
                                value={validationData.notes}
                                onChange={(e) => setValidationData((prev) => ({ ...prev, notes: e.target.value }))}
                                placeholder="Add notes..."
                            />
                            {validationErrors.notes && <p className="text-xs text-red-600">{validationErrors.notes}</p>}
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setValidationModalOpen(false)}>
                            Annuler
                        </Button>
                        <Button onClick={submitValidationUpdate} disabled={validationSubmitting}>
                            {validationSubmitting ? 'Enregistrement...' : 'Mettre à jour'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Password update Dialog */}
            <ResendCredentialsDialog
                open={resendCredentialsOpen}
                onOpenChange={setResendCredentialsOpen}
                email={selectedUserForInfo?.email}
                sending={resendingCredentials}
                onConfirm={confirmResendCredentials}
            />
            <CredentialsEmailFailedAlert message={credentialsEmailError} onClose={() => setCredentialsEmailError(null)} />

            <Dialog open={passwordDialogOpen} onOpenChange={(open) => { setPasswordDialogOpen(open); if (!open) { setPasswordOld(''); setShowOldPassword(false); setPasswordNew(''); setPasswordConfirm(''); setPasswordErrors({}); } }}>
                <DialogContent className="w-[95vw] sm:w-full sm:max-w-md rounded-2xl border border-slate-200/70 bg-white p-5 sm:p-6 shadow-2xl">
                    <DialogHeader>
                        <DialogTitle className="text-lg font-semibold text-slate-900">Changer le mot de passe</DialogTitle>
                        <DialogDescription className="text-sm text-slate-500">
                            Le mot de passe actuel est affiché ci-dessous si disponible. Saisissez le nouveau mot de passe (l'ancien n'est pas requis).
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="grid gap-2">
                            <Label htmlFor="password-old">Ancien mot de passe (affiché à titre informatif)</Label>
                            <div className="relative">
                                <Input
                                    id="password-old"
                                    type={showOldPassword ? 'text' : 'password'}
                                    value={passwordOld}
                                    readOnly
                                    placeholder={passwordOld ? undefined : "Non disponible"}
                                    className="rounded-xl border-slate-200 pr-10 bg-slate-50"
                                    autoComplete="off"
                                />
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="absolute top-0 right-0 h-full px-3 py-2 hover:bg-transparent rounded-l-none rounded-r-xl"
                                    onClick={() => setShowOldPassword(!showOldPassword)}
                                    disabled={passwordSubmitting}
                                    aria-label={showOldPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                                >
                                    {showOldPassword ? <EyeOff className="h-4 w-4 text-slate-500" /> : <Eye className="h-4 w-4 text-slate-500" />}
                                </Button>
                            </div>
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="password-new">Nouveau mot de passe</Label>
                            <Input
                                id="password-new"
                                type="password"
                                value={passwordNew}
                                onChange={(e) => setPasswordNew(e.target.value)}
                                placeholder="••••••••"
                                className="rounded-xl border-slate-200"
                                autoComplete="new-password"
                            />
                            {passwordErrors?.password && (
                                <p className="text-xs text-red-600">{Array.isArray(passwordErrors.password) ? passwordErrors.password[0] : passwordErrors.password}</p>
                            )}
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="password-confirm">Confirmer le mot de passe</Label>
                            <Input
                                id="password-confirm"
                                type="password"
                                value={passwordConfirm}
                                onChange={(e) => setPasswordConfirm(e.target.value)}
                                placeholder="••••••••"
                                className="rounded-xl border-slate-200"
                                autoComplete="new-password"
                            />
                        </div>
                    </div>
                    <DialogFooter className="flex justify-end gap-2">
                        <Button
                            variant="outline"
                            onClick={() => { setPasswordDialogOpen(false); setPasswordOld(''); setShowOldPassword(false); setPasswordNew(''); setPasswordConfirm(''); setPasswordErrors({}); }}
                            className="rounded-xl"
                        >
                            {t('common.cancel')}
                        </Button>
                        <Button
                            onClick={handleUpdatePassword}
                            disabled={passwordSubmitting || !passwordNew || !passwordConfirm}
                            className="rounded-xl bg-rose-700 text-white hover:bg-rose-800"
                        >
                            {passwordSubmitting ? 'Enregistrement...' : 'Mettre à jour le mot de passe'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            
            {/* Transfer Dialog */}
            <Dialog open={transferDialogOpen} onOpenChange={setTransferDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Transférer {selectedUserForTransfer?.name || 'l\'utilisateur'}</DialogTitle>
                        <DialogDescription>
                            Sélectionnez le matchmaker vers lequel vous souhaitez transférer cet utilisateur
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="grid gap-2">
                            <Label htmlFor="matchmaker">Matchmaker *</Label>
                            {loadingMatchmakers ? (
                                <div className="text-sm text-muted-foreground">Chargement des matchmakers...</div>
                            ) : (
                                <Select value={selectedMatchmakerId} onValueChange={setSelectedMatchmakerId}>
                                    <SelectTrigger className="h-9 w-full">
                                        <SelectValue placeholder="Sélectionnez un matchmaker" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {matchmakers.map((matchmaker) => (
                                            <SelectItem key={matchmaker.id} value={String(matchmaker.id)}>
                                                {matchmaker.name} {matchmaker.agency ? `(${matchmaker.agency.name})` : ''}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            )}
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="transfer-reason">Raison du transfert (optionnel)</Label>
                            <Textarea
                                id="transfer-reason"
                                value={transferReason}
                                onChange={(e) => setTransferReason(e.target.value)}
                                placeholder="Expliquez pourquoi vous souhaitez transférer cet utilisateur..."
                                rows={4}
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setTransferDialogOpen(false)}>
                            Annuler
                        </Button>
                        <Button
                            onClick={handleTransferSubmit}
                            disabled={!selectedMatchmakerId || transferring || loadingMatchmakers}
                        >
                            {transferring ? 'Envoi...' : 'Transférer'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}


