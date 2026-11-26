import { Head, router, usePage } from '@inertiajs/react';
import ProfileLink from '@/components/profile/ProfileLink';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { CheckCircle, User, XCircle, Pencil } from 'lucide-react';
import { useState } from 'react';
import AppLayout from '@/layouts/app-layout';
import ProspectIncompleteProfileAlert, { isProfileComplete } from '@/components/prospect-incomplete-profile-alert';
import { Skeleton } from '@/components/ui/skeleton';
import { getCommercialCodeDisplay } from '@/lib/heard-about';

const DOCUMENT_TYPE_OPTIONS = [
    { value: 'cin', label: 'CIN' },
    { value: 'passport', label: 'Passport' },
    { value: 'driver_license', label: 'Driver License' },
];

const getDocumentLabel = (documentType) => {
    if (documentType === 'passport') return 'Passport';
    if (documentType === 'driver_license') return 'Driver License';
    return 'CIN';
};

const getDocumentRegex = (documentType) => {
    return /^[A-Za-z0-9-]{5,20}$/;
};

const getDocumentExample = (documentType) => {
    return 'Ex: AB12345 or B-123456';
};

export default function MatchmakerProspects() {
    const { t } = useTranslation();
    const { prospects = [], filter, statusFilter = 'active', commercialOnly = false, services = [], matrimonialPacks = [], auth } = usePage().props;
    const isLoading = prospects === null || prospects === undefined;
    const [selectedProspect, setSelectedProspect] = useState(null);
    // Prospect whose profile is not complete: alert instead of the validation form.
    const [incompleteProspect, setIncompleteProspect] = useState(null);
    const [notes, setNotes] = useState('');
    const [contactType, setContactType] = useState('');
    const [serviceId, setServiceId] = useState('');
    const [matrimonialPackId, setMatrimonialPackId] = useState('');
    const [packPrice, setPackPrice] = useState('');
    const [packAdvantages, setPackAdvantages] = useState([]);
    const [paymentMode, setPaymentMode] = useState('');
    const [documentType, setDocumentType] = useState('cin');
    const [cin, setCin] = useState('');
    const [cinConfirm, setCinConfirm] = useState('');
    const [cinError, setCinError] = useState(null);
    const [cinConfirmError, setCinConfirmError] = useState(null);
    const [front, setFront] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [errors, setErrors] = useState({ notes: null, recommendations: null, cin: null, identity_card_front: null, payment_mode: null, general: null });
    
    // Rejection dialog state
    const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
    const [rejectionReason, setRejectionReason] = useState('');
    const [rejecting, setRejecting] = useState(false);
    
    // Acceptance dialog state
    const [acceptDialogOpen, setAcceptDialogOpen] = useState(false);
    const [acceptanceReason, setAcceptanceReason] = useState('');
    const [accepting, setAccepting] = useState(false);
    const [selectedProspectForAccept, setSelectedProspectForAccept] = useState(null);
    
    const { role: userRole } = usePage().props; // Get role from shared props
    const currentUser = auth?.user;
    const userId = currentUser?.id || null;
    const userAgencyId = currentUser?.agency_id || null;
    
    // Check if current user can reject a prospect
    const canRejectProspect = (prospect) => {
        if (!prospect || prospect.status !== 'prospect') return false;
        if (!userRole || !userId) return false;
        if (userRole === 'admin') return true;
        // Matchmaker can reject if assigned to them OR if prospect is from their agency and was added by manager
        if (userRole === 'matchmaker') {
            if (prospect.assigned_matchmaker_id === userId) return true;
            if (prospect.agency_id === userAgencyId && prospect.assigned_matchmaker_id === null) return true;
        }
        if (userRole === 'manager' && prospect.agency_id === userAgencyId) return true;
        return false;
    };
    
    const handleToggleTraite = (prospect) => {
        router.post(`/staff/prospects/${prospect.id}/toggle-traite`, {}, {
            preserveScroll: true,
            onSuccess: () => {
                router.reload({ only: ['prospects'] });
            },
        });
    };

    const handleReject = (prospect) => {
        setSelectedProspect(prospect);
        setRejectionReason('');
        setRejectDialogOpen(true);
    };
    
    const submitRejection = () => {
        if (!selectedProspect || !rejectionReason.trim()) return;
        
        setRejecting(true);
        router.post(`/staff/prospects/${selectedProspect.id}/reject`, {
            rejection_reason: rejectionReason
        }, {
            onSuccess: () => {
                setRejectDialogOpen(false);
                setRejectionReason('');
                setSelectedProspect(null);
                setRejecting(false);
            },
            onError: () => {
                setRejecting(false);
            }
        });
    };
    
    const handleAccept = (prospect) => {
        setSelectedProspectForAccept(prospect);
        setAcceptanceReason('');
        setAcceptDialogOpen(true);
    };
    
    const submitAcceptance = () => {
        if (!selectedProspectForAccept || !acceptanceReason.trim()) return;
        
        setAccepting(true);
        router.post(`/staff/prospects/${selectedProspectForAccept.id}/accept`, {
            acceptance_reason: acceptanceReason
        }, {
            onSuccess: () => {
                setAcceptDialogOpen(false);
                setAcceptanceReason('');
                setSelectedProspectForAccept(null);
                setAccepting(false);
            },
            onError: () => {
                setAccepting(false);
            }
        });
    };
    
    // Mirror server rule: any admin, matchmaker, or manager (no assignment/agency gate).
    const canAcceptProspect = (prospect) => {
        if (!prospect || !prospect.rejection_reason) return false;
        if (!userRole) return false;
        if (userRole === 'admin') return true;
        if (userRole === 'matchmaker' || userRole === 'manager') return true;
        return false;
    };

    const handleValidate = (prospect) => {
        if (!isProfileComplete(prospect)) {
            setIncompleteProspect(prospect);
            return;
        }
        setSelectedProspect(prospect);
        setNotes(prospect.profile?.notes || '');
        setContactType('');
        setServiceId(prospect.profile?.service_id || '');
        setMatrimonialPackId(prospect.profile?.matrimonial_pack_id || '');
        setPackPrice(prospect.profile?.pack_price || '');
        setPackAdvantages(prospect.profile?.pack_advantages || []);
        setPaymentMode(prospect.profile?.payment_mode || '');
        setDocumentType(prospect.profile?.document_type || 'cin');
        
        // Pre-fill CNI if user already provided it
        // Backend sends cin_decrypted for display (we show masked version)
        if (prospect.profile?.cin && prospect.profile?.cin_decrypted) {
            // Show masked CNI (e.g., A1****6)
            const decryptedCin = prospect.profile.cin_decrypted;
            const masked = decryptedCin.length > 3 
                ? decryptedCin.substring(0, 2) + '****' + decryptedCin.substring(decryptedCin.length - 1)
                : '****';
            setCin(masked);
        } else {
            setCin('');
        }
        setCinConfirm('');
        setCinError(null);
        setCinConfirmError(null);
        
        // If user already uploaded front, we won't show it but mark that it exists
        setFront(null);
    };

    const submitValidation = () => {
        const hasExistingCin = selectedProspect?.profile?.cin;
        const hasExistingFront = selectedProspect?.profile?.identity_card_front_path;
        const needsCin = !hasExistingCin;
        const needsFront = !hasExistingFront;
        const documentRegex = getDocumentRegex(documentType);
        // Validate CNI only if needed and provided
        let cinOk = true;
        let cinConfirmOk = true;
        let cinValue = null;
        if (needsCin) {
            if (!cin || cin.trim() === '' || cin.includes('****')) {
                setCinError(`${getDocumentLabel(documentType)} est requis`);
                cinOk = false;
            } else {
                cinOk = documentRegex.test(cin.trim());
                setCinError(cinOk ? null : `${getDocumentLabel(documentType)} invalide. ${getDocumentExample(documentType)}`);
                if (cinOk) {
                    cinValue = cin.trim();
                }
            }

            // Require re-entry to catch typos when staff enters a new document number
            if (!cinConfirm || cinConfirm.trim() === '') {
                setCinConfirmError(`Confirmation du ${getDocumentLabel(documentType)} requise`);
                cinConfirmOk = false;
            } else if (cin.trim().toUpperCase() !== cinConfirm.trim().toUpperCase()) {
                setCinConfirmError(`Les numéros ${getDocumentLabel(documentType)} ne correspondent pas`);
                cinConfirmOk = false;
            } else {
                setCinConfirmError(null);
            }
        } else {
            // User already provided CNI, use existing decrypted value from profile
            // Backend sends cin_decrypted for display purposes
            cinValue = selectedProspect?.profile?.cin_decrypted || hasExistingCin;
            setCinError(null);
            setCinConfirmError(null);
        }
        
        setErrors({ 
            notes: null, 
            recommendations: null, 
            cin: cinOk ? null : `${getDocumentLabel(documentType)} invalide`, 
            identity_card_front: (needsFront && !front) ? 'Front image is required' : null, 
            payment_mode: null, 
            general: null 
        });
        
        if (!cinOk || !cinConfirmOk || (needsFront && !front)) return;

        const fd = new FormData();
        fd.append('notes', notes);
        if (contactType) {
            fd.append('contact_type', contactType);
        }
        fd.append('service_id', serviceId);
        fd.append('matrimonial_pack_id', matrimonialPackId);
        fd.append('pack_price', packPrice);
        fd.append('pack_advantages', JSON.stringify(packAdvantages));
        fd.append('payment_mode', paymentMode);
        
        // Only send CNI if matchmaker needs to fill it (user didn't provide it)
        // Backend will use existing value if user already provided it
        if (needsCin && cinValue) {
            fd.append('document_type', documentType);
            fd.append('cin', cinValue);
        }
        
        // Send front if matchmaker needs to fill it OR if matchmaker wants to replace existing one
        if (front) {
            fd.append('identity_card_front', front);
        }

        setSubmitting(true);
        router.post(`/staff/prospects/${selectedProspect.id}/validate`, fd, {
            forceFormData: true,
            onError: (err) => {
                setSubmitting(false);
                setErrors((prev) => ({
                    ...prev,
                    notes: err?.notes || null,
                    recommendations: err?.recommendations || null,
                    cin: err?.cin || prev.cin,
                    identity_card_front: err?.identity_card_front || null,
                    payment_mode: err?.payment_mode || null,
                    general: err?.message || 'Une erreur est survenue. Veuillez réessayer.'
                }));
            },
            onSuccess: () => {
                setSubmitting(false);
                setSelectedProspect(null);
                setNotes('');
                setContactType('');
                setServiceId('');
                setMatrimonialPackId('');
                setPackPrice('');
                setPackAdvantages([]);
                setPaymentMode('');
                setDocumentType('cin');
                setCin('');
                setCinConfirm('');
                setCinError(null);
                setCinConfirmError(null);
                setFront(null);
                setErrors({ notes: null, recommendations: null, cin: null, identity_card_front: null, payment_mode: null, general: null });
            }
        });
    };

    return (
        <AppLayout>
            <ProspectIncompleteProfileAlert prospect={incompleteProspect} onClose={() => setIncompleteProspect(null)} />
            <Head title="Prospects" />
            <div className="flex h-full flex-1 flex-col gap-4 rounded-xl p-4">
            <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                    <h1 className="text-2xl font-bold">Prospects</h1>
                    <Badge variant="outline">{prospects.length} prospects</Badge>
                </div>
                <div className="flex flex-wrap items-center gap-3 bg-card rounded-lg p-3 border">
                    <div className="flex items-center gap-2">
                        <Label className="text-sm text-muted-foreground">View</Label>
                        <Select value={filter || 'all'} onValueChange={(v) => {
                            const url = new URL(window.location.href);
                            url.searchParams.set('filter', v);
                            url.searchParams.set('status_filter', statusFilter || 'active');
                            if (commercialOnly) url.searchParams.set('commercial_only', '1');
                            else url.searchParams.delete('commercial_only');
                            router.visit(url.toString(), { preserveScroll: true, preserveState: true, replace: true });
                        }}>
                            <SelectTrigger className="h-9 w-[160px]"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All</SelectItem>
                                <SelectItem value="complete">Profile Complete</SelectItem>
                                <SelectItem value="incomplete">Incomplete</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="flex items-center gap-2">
                        <Label className="text-sm text-muted-foreground">Status</Label>
                        <Select value={statusFilter || 'active'} onValueChange={(v) => {
                            const url = new URL(window.location.href);
                            url.searchParams.set('filter', filter || 'all');
                            url.searchParams.set('status_filter', v);
                            if (commercialOnly) url.searchParams.set('commercial_only', '1');
                            else url.searchParams.delete('commercial_only');
                            router.visit(url.toString(), { preserveScroll: true, preserveState: true, replace: true });
                        }}>
                            <SelectTrigger className="h-9 w-[160px]"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="active">Actifs</SelectItem>
                                <SelectItem value="non_traite">Non traités</SelectItem>
                                <SelectItem value="en_retard">En retard</SelectItem>
                                <SelectItem value="rejected">Rejetés</SelectItem>
                                <SelectItem value="traite">Traité</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="flex items-center gap-2">
                        <Label className="text-sm text-muted-foreground">{t('profile.heardAboutCommercialCode')}</Label>
                        <Select value={commercialOnly ? 'commercial' : 'all'} onValueChange={(v) => {
                            const url = new URL(window.location.href);
                            url.searchParams.set('filter', filter || 'all');
                            url.searchParams.set('status_filter', statusFilter || 'active');
                            if (v === 'commercial') url.searchParams.set('commercial_only', '1');
                            else url.searchParams.delete('commercial_only');
                            router.visit(url.toString(), { preserveScroll: true, preserveState: true, replace: true });
                        }}>
                            <SelectTrigger className="h-9 w-[200px]"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">{t('profile.filterAll')}</SelectItem>
                                <SelectItem value="commercial">{t('profile.filterCommercialOnly')}</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <Separator orientation="vertical" className="h-6" />
                    <div className="ml-auto flex items-center gap-2">
                        <Button variant="outline" className="h-9">
                            Date Range
                        </Button>
                        <Button variant="outline" className="h-9">
                            Filter
                        </Button>
                    </div>
                </div>
            </div>

                <Card className="overflow-hidden">
                <CardHeader>
                    <CardTitle>
                        {statusFilter === 'rejected' ? 'Prospects Rejetés' : 'Available Prospects'}
                    </CardTitle>
                    <CardDescription>
                        {statusFilter === 'rejected' 
                            ? 'Prospects précédemment rejetés. Vous pouvez les accepter pour les remettre dans la liste de validation.'
                            : 'Review and validate prospects to assign them to your care'}
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead className="w-10"></TableHead>
                                <TableHead>Name</TableHead>
                                <TableHead>Date</TableHead>
                                <TableHead>Phone</TableHead>
                                <TableHead className="hidden xl:table-cell">{t('profile.heardAboutCommercialCode')}</TableHead>
                                <TableHead>Profile</TableHead>
                                {statusFilter === 'rejected' && <TableHead>Raison du rejet</TableHead>}
                                <TableHead className="text-right">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {isLoading ? (
                                [1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                                    <TableRow key={i}>
                                        <TableCell><Skeleton className="h-4 w-4" /></TableCell>
                                        <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                                        <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                                        <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                                        <TableCell className="hidden xl:table-cell"><Skeleton className="h-4 w-28" /></TableCell>
                                        <TableCell><Skeleton className="h-6 w-24" /></TableCell>
                                        {statusFilter === 'rejected' && <TableCell><Skeleton className="h-4 w-40" /></TableCell>}
                                        <TableCell className="text-right">
                                            <div className="flex justify-end gap-2">
                                                <Skeleton className="h-8 w-20" />
                                                <Skeleton className="h-8 w-16" />
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ))
                            ) : (
                                prospects.map((prospect) => (
                                <TableRow key={prospect.id} className={statusFilter === 'rejected' ? 'bg-error-light' : ''}>
                                    <TableCell><input type="checkbox" className="accent-primary" /></TableCell>
                                    <TableCell className="font-medium"><ProfileLink user={prospect} inTable /></TableCell>
                                    <TableCell className="text-muted-foreground">{new Date(prospect.created_at ?? Date.now()).toLocaleDateString()}</TableCell>
                                    <TableCell>{prospect.phone}</TableCell>
                                    <TableCell className="hidden xl:table-cell text-sm">{getCommercialCodeDisplay(prospect)}</TableCell>
                                    <TableCell>
                                        {prospect.profile?.account_status === 'desactivated' ? (
                                            <Badge variant="destructive">
                                                Désactivé
                                            </Badge>
                                        ) : prospect.rejection_reason ? (
                                            <Badge className="bg-error text-error-foreground">
                                                Rejeté
                                            </Badge>
                                        ) : prospect.profile?.is_completed == 1 ? (
                                            <Badge className="bg-success text-success-foreground">
                                                Profile Complete
                                            </Badge>
                                        ) : (
                                            <Badge className="bg-warning-light text-warning-foreground">
                                                Profile Incomplete
                                            </Badge>
                                        )}
                                    </TableCell>
                                    {statusFilter === 'rejected' && (
                                        <TableCell className="max-w-xs">
                                            <p className="text-sm text-error truncate" title={prospect.rejection_reason}>
                                                {prospect.rejection_reason || 'N/A'}
                                            </p>
                                        </TableCell>
                                    )}
                                    <TableCell className="text-right">
                                        <div className="flex justify-end gap-2">
                                            {statusFilter === 'active' || statusFilter === 'traite' ? (
                                                <>
                                                    <Button
                                                        size="sm"
                                                        variant={prospect.is_traite ? "default" : "outline"}
                                                        onClick={() => handleToggleTraite(prospect)}
                                                    >
                                                        {prospect.is_traite ? '✓ Traité' : 'Pas traité'}
                                                    </Button>
                                                    {canRejectProspect(prospect) && (
                                                        <Button
                                                            size="sm"
                                                            variant="destructive"
                                                            onClick={() => handleReject(prospect)}
                                                        >
                                                            <XCircle className="w-4 h-4 mr-2" />
                                                            Rejeter
                                                        </Button>
                                                    )}
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => router.visit(`/staff/prospects/${prospect.id}/profile/edit`)}
                                                    >
                                                        <Pencil className="w-4 h-4 mr-2" />
                                                        Profil
                                                    </Button>
                                                    {prospect.assigned_matchmaker_id && (
                                                    <Dialog>
                                                        <DialogTrigger asChild>
                                                            <Button
                                                                size="sm"
                                                                onClick={() => handleValidate(prospect)}
                                                            >
                                                                <CheckCircle className="w-4 h-4 mr-2" />
                                                                Validate
                                                            </Button>
                                                        </DialogTrigger>
                                            <DialogContent className="sm:max-w-[425px]">
                                                <DialogHeader>
                                                    <DialogTitle>Validate Prospect</DialogTitle>
                                                <DialogDescription>
                                                    Add notes and select a service for {prospect.name}
                                                </DialogDescription>
                                                </DialogHeader>
                                                <div className="grid gap-4 py-4">
                                                    <div className="grid gap-2">
                                                        <Label htmlFor="notes">Notes</Label>
                                                        <Textarea
                                                            id="notes"
                                                            value={notes}
                                                            onChange={(e) => setNotes(e.target.value)}
                                                            placeholder="Add your notes about this prospect..."
                                                        />
                                                    </div>
                                                    <div className="grid gap-2">
                                                        <Label htmlFor="contact_type">Type de contact</Label>
                                                        <Select value={contactType} onValueChange={setContactType}>
                                                            <SelectTrigger className="h-9 w-full">
                                                                <SelectValue placeholder="Sélectionnez le type de contact (optionnel)" />
                                                            </SelectTrigger>
                                                            <SelectContent>
                                                                <SelectItem value="distance">À distance</SelectItem>
                                                                <SelectItem value="presentiel">Présentiel</SelectItem>
                                                            </SelectContent>
                                                        </Select>
                                                    </div>
                                                    <div className="grid gap-2">
                                                        <Label htmlFor="service">Service</Label>
                                                        <Select value={serviceId} onValueChange={setServiceId}>
                                                            <SelectTrigger className="h-9 w-full"><SelectValue placeholder="Choose a service" /></SelectTrigger>
                                                            <SelectContent>
                                                                {services.map((s) => (
                                                                    <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>
                                                                ))}
                                                            </SelectContent>
                                                        </Select>
                                                        {errors.service_id && <p className="text-error text-sm">{errors.service_id}</p>}
                                                    </div>
                                                    <div className="grid gap-2">
                                                        <Label htmlFor="matrimonial_pack">Matrimonial Pack</Label>
                                                        <Select value={matrimonialPackId} onValueChange={setMatrimonialPackId}>
                                                            <SelectTrigger className="h-9 w-full"><SelectValue placeholder="Choose a pack" /></SelectTrigger>
                                                            <SelectContent>
                                                                {matrimonialPacks.map((pack) => (
                                                                    <SelectItem key={pack.id} value={String(pack.id)}>{pack.name} - {pack.duration} mois</SelectItem>
                                                                ))}
                                                            </SelectContent>
                                                        </Select>
                                                        {errors.matrimonial_pack_id && <p className="text-red-500 text-sm">{errors.matrimonial_pack_id}</p>}
                                                    </div>
                                                    <div className="grid gap-2">
                                                        <Label htmlFor="pack_price">Pack Price (MAD)</Label>
                                                        <Input id="pack_price" type="number" value={packPrice} onChange={(e) => setPackPrice(e.target.value)} placeholder="Enter price" />
                                                        {errors.pack_price && <p className="text-red-500 text-sm">{errors.pack_price}</p>}
                                                    </div>
                                                    <div className="grid gap-2">
                                                        <Label>Pack Advantages</Label>
                                                        <div className="grid gap-2 max-h-40 overflow-y-auto border rounded p-2">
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
                                                                <label key={advantage} className="flex items-center gap-2">
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={packAdvantages.includes(advantage)}
                                                                        onChange={(e) => {
                                                                            if (e.target.checked) {
                                                                                setPackAdvantages([...packAdvantages, advantage]);
                                                                            } else {
                                                                                setPackAdvantages(packAdvantages.filter(a => a !== advantage));
                                                                            }
                                                                        }}
                                                                    />
                                                                    <span className="text-sm">{advantage}</span>
                                                                </label>
                                                            ))}
                                                        </div>
                                                        {errors.pack_advantages && <p className="text-error text-sm">{errors.pack_advantages}</p>}
                                                    </div>
                                                    <div className="grid gap-2">
                                                        <Label htmlFor="payment_mode">Mode de Paiement</Label>
                                                        <Select value={paymentMode} onValueChange={setPaymentMode}>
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
                                                        {errors.payment_mode && <p className="text-error text-sm">{errors.payment_mode}</p>}
                                                    </div>
                                                    <div className="grid gap-2">
                                                        <Label htmlFor="document_type">Document Type</Label>
                                                        <Select
                                                            value={documentType}
                                                            onValueChange={setDocumentType}
                                                            disabled={!!selectedProspect?.profile?.cin}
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
                                                        <Label htmlFor="cin">
                                                            {getDocumentLabel(documentType)} {!selectedProspect?.profile?.cin && '*'}
                                                            {selectedProspect?.profile?.cin && (
                                                                <span className="text-xs text-muted-foreground ml-2">(Déjà rempli par le prospect)</span>
                                                            )}
                                                        </Label>
                                                        {selectedProspect?.profile?.cin ? (
                                                            <Input 
                                                                id="cin" 
                                                                value={cin} 
                                                                disabled 
                                                                className="bg-muted"
                                                            />
                                                        ) : (
                                                            <Input 
                                                                id="cin" 
                                                                value={cin} 
                                                                onChange={(e) => {
                                                                    setCin(e.target.value);
                                                                    setCinError(null);
                                                                    setCinConfirmError(null);
                                                                }} 
                                                                placeholder={getDocumentExample(documentType)}
                                                                autoComplete="off"
                                                            />
                                                        )}
                                                        {cinError && <p className="text-error text-sm">{cinError}</p>}
                                                        {errors.cin && <p className="text-error text-sm">{errors.cin}</p>}
                                                    </div>
                                                    {!selectedProspect?.profile?.cin && (
                                                        <div className="grid gap-2">
                                                            <Label htmlFor="cin_confirm">
                                                                Confirmer {getDocumentLabel(documentType)} *
                                                            </Label>
                                                            <Input
                                                                id="cin_confirm"
                                                                value={cinConfirm}
                                                                onChange={(e) => {
                                                                    setCinConfirm(e.target.value);
                                                                    setCinConfirmError(null);
                                                                }}
                                                                placeholder={getDocumentExample(documentType)}
                                                                autoComplete="off"
                                                            />
                                                            {cinConfirmError && <p className="text-error text-sm">{cinConfirmError}</p>}
                                                        </div>
                                                    )}
                                                    <div className="grid grid-cols-2 gap-3">
                                                        <div className="grid gap-2">
                                                            <Label htmlFor="front">
                                                                Identity Card Front {!selectedProspect?.profile?.identity_card_front_path && '*'}
                                                                {selectedProspect?.profile?.identity_card_front_path && (
                                                                    <span className="text-xs text-muted-foreground ml-2">(Déjà téléchargée - vous pouvez la remplacer)</span>
                                                                )}
                                                            </Label>
                                                            {selectedProspect?.profile?.identity_card_front_path ? (
                                                                <div className="space-y-2">
                                                                    <div className="relative inline-block rounded-lg border-2 border-border overflow-hidden bg-muted">
                                                                        {front ? (
                                                                            <img 
                                                                                src={URL.createObjectURL(front)}
                                                                                alt="Nouvelle CNI Front Preview"
                                                                                className="max-w-full h-auto max-h-48 object-contain"
                                                                            />
                                                                        ) : (
                                                                            <img 
                                                                                src={`/storage/${selectedProspect.profile.identity_card_front_path}`}
                                                                                alt="CNI Front Preview"
                                                                                className="max-w-full h-auto max-h-48 object-contain"
                                                                                onError={(e) => {
                                                                                    e.target.onerror = null;
                                                                                    e.target.src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="200" height="150"%3E%3Crect fill="%23e5e7eb" width="200" height="150"/%3E%3Ctext x="50%25" y="50%25" text-anchor="middle" dominant-baseline="middle" fill="%239ca3af" font-family="Arial" font-size="14"%3EImage non disponible%3C/text%3E%3C/svg%3E';
                                                                                }}
                                                                            />
                                                                        )}
                                                                    </div>
                                                                    {!front && (
                                                                        <a 
                                                                            href={`/storage/${selectedProspect.profile.identity_card_front_path}`}
                                                                            target="_blank"
                                                                            rel="noopener noreferrer"
                                                                            className="text-xs text-primary hover:underline inline-block"
                                                                        >
                                                                            Ouvrir dans un nouvel onglet
                                                                        </a>
                                                                    )}
                                                                    {front && (
                                                                        <p className="text-xs text-success">✓ Nouvelle image sélectionnée: {front.name}</p>
                                                                    )}
                                                                    <Input 
                                                                        id="front" 
                                                                        type="file" 
                                                                        accept="image/*" 
                                                                        onChange={(e) => e.target.files?.[0] && setFront(e.target.files[0])} 
                                                                        className="mt-2"
                                                                    />
                                                                    {front && (
                                                                        <Button
                                                                            type="button"
                                                                            variant="outline"
                                                                            size="sm"
                                                                            onClick={() => setFront(null)}
                                                                            className="w-full"
                                                                        >
                                                                            Annuler le remplacement
                                                                        </Button>
                                                                    )}
                                                                </div>
                                                            ) : (
                                                                <Input id="front" type="file" accept="image/*" onChange={(e) => e.target.files?.[0] && setFront(e.target.files[0])} />
                                                            )}
                                                            {errors.identity_card_front && <p className="text-error text-sm">{errors.identity_card_front}</p>}
                                                        </div>
                                                    </div>
                                                    {errors.general && (
                                                        <div className="text-error text-sm">{errors.general}</div>
                                                    )}
                                                </div>
                                                <DialogFooter>
                                                    <Button onClick={submitValidation} disabled={submitting}>
                                                        Validate & Assign
                                                    </Button>
                                                </DialogFooter>
                                            </DialogContent>
                                        </Dialog>
                                                    )}
                                                </>
                                            ) : (
                                                <>
                                                    {canAcceptProspect(prospect) && (
                                                        <Button
                                                            size="sm"
                                                            variant="default"
                                                            className="bg-success hover:opacity-90"
                                                            onClick={() => handleAccept(prospect)}
                                                        >
                                                            <CheckCircle className="w-4 h-4 mr-2" />
                                                            Accepter
                                                        </Button>
                                                    )}
                                                </>
                                            )}
                                        </div>
                                    </TableCell>
                                </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                    
                    {prospects.length === 0 && (
                        <div className="text-center py-8">
                            <User className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                            <p className="text-muted-foreground">
                                {statusFilter === 'rejected' 
                                    ? 'Aucun prospect rejeté pour le moment.'
                                    : 'No prospects available at the moment.'}
                            </p>
                        </div>
                    )}
                </CardContent>
            </Card>
            
            {/* Rejection Dialog */}
            <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Rejeter le prospect</DialogTitle>
                        <DialogDescription>
                            Veuillez fournir une raison pour le rejet de {selectedProspect?.name || 'ce prospect'}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="grid gap-2">
                            <Label htmlFor="rejection-reason">Raison du rejet *</Label>
                            <Textarea
                                id="rejection-reason"
                                value={rejectionReason}
                                onChange={(e) => setRejectionReason(e.target.value)}
                                placeholder="Expliquez pourquoi vous rejetez ce prospect..."
                                rows={4}
                                required
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setRejectDialogOpen(false)}>
                            Annuler
                        </Button>
                        <Button
                            variant="destructive"
                            onClick={submitRejection}
                            disabled={!rejectionReason.trim() || rejecting}
                        >
                            {rejecting ? 'Envoi...' : 'Rejeter'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            
            {/* Acceptance Dialog */}
            <Dialog open={acceptDialogOpen} onOpenChange={setAcceptDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Accepter le prospect</DialogTitle>
                        <DialogDescription>
                            Veuillez fournir une raison pour l'acceptation de {selectedProspectForAccept?.name || 'ce prospect'}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        {selectedProspectForAccept?.rejection_reason && (
                            <div className="bg-error-light p-3 rounded-lg border border-error">
                                <p className="text-sm font-semibold mb-2">Raison du rejet précédent:</p>
                                <p className="text-sm text-error">{selectedProspectForAccept.rejection_reason}</p>
                            </div>
                        )}
                        <div className="grid gap-2">
                            <Label htmlFor="acceptance-reason">Raison de l'acceptation *</Label>
                            <Textarea
                                id="acceptance-reason"
                                value={acceptanceReason}
                                onChange={(e) => setAcceptanceReason(e.target.value)}
                                placeholder="Expliquez pourquoi vous acceptez ce prospect..."
                                rows={4}
                                required
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setAcceptDialogOpen(false)}>
                            Annuler
                        </Button>
                        <Button
                            variant="default"
                            onClick={submitAcceptance}
                            disabled={!acceptanceReason.trim() || accepting}
                            className="bg-success hover:opacity-90"
                        >
                            {accepting ? 'Envoi...' : 'Accepter'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            </div>
        </AppLayout>
    );
}
