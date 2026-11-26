import { useState } from 'react';
import ProfileLink from '@/components/profile/ProfileLink';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { User, MapPin, Calendar, GraduationCap, Briefcase, Heart, TrendingUp, Info, Loader2, ChevronDown, CalendarPlus } from 'lucide-react';
import {
    getProfilePicture,
    getAge,
    getLocation,
    getScoreColor,
    getRdvStatusLabel,
    getRequestButtonLabel,
    MATCH_PRIMARY,
} from '@/lib/matchmaking-result-display';
import { propositionToastFr } from '@/lib/proposition-toast-messages';
import CreateRdvModal from '@/components/rdv/CreateRdvModal';

/**
 * @param {object} props
 * @param {object} props.match Enriched match row from backend
 * @param {(match: object) => void} props.onCardClick
 * @param {(match: object, e?: React.MouseEvent) => void} props.onOpenPropose
 * @param {(match: object, e?: React.MouseEvent) => void} props.onOpenRequest
 * @param {(propositionId: number, e?: React.MouseEvent) => void} [props.onCancelProposition]
 * @param {number | null} [props.cancellingPropositionId]
 * @param {(propositionId: number, e?: React.MouseEvent) => void} [props.onOpenRespondDialog]
 * @param {boolean} [props.compactTypography] Slightly smaller text on dense pages (e.g. profile tab)
 * @param {boolean} [props.referenceActivePairMode] Reference user has an active proposition; show only cancel/respond for this counterpart card
 * @param {number | null} [props.referencePendingResponsePropositionId] Proposition id for matchmaker respond on behalf of reference user
 * @param {number | null} [props.activePairCancelPropositionId] Proposition id to cancel for this active pair
 * @param {string | null} [props.activePairStatus] Status of the reference profile with this partner ("RDV réussi", …)
 */
export default function MatchResultMatchCard({
    match,
    onCardClick,
    onOpenPropose,
    onOpenRequest,
    onCancelProposition,
    cancellingPropositionId = null,
    onOpenRespondDialog,
    compactTypography = false,
    referenceActivePairMode = false,
    referencePendingResponsePropositionId = null,
    activePairCancelPropositionId = null,
    activePairStatus = null,
}) {
    const titleClass = compactTypography ? 'text-base font-semibold text-foreground' : 'text-lg font-semibold text-foreground';
    const emailClass = compactTypography ? 'mt-0.5 truncate text-xs text-muted-foreground' : 'mt-0.5 truncate text-sm text-muted-foreground';

    const requestStatusForLabel = match.can_propose_from_request ? match.proposition_request_status : null;
    const pendingResponseId = match.pending_response_proposition?.id ?? null;
    const cancellableId = match.cancellable_proposition?.id ?? null;
    const hasExistingRdv = Boolean(match.rdv_exists);
    // Ignore parent fallback (e.g. proposition_id) when server says cancel is not allowed (closed RDV, etc.)
    const activeCancelId =
        match.can_cancel === false || hasExistingRdv ? null : (activePairCancelPropositionId ?? cancellableId);
    const [confirmActivePairCancel, setConfirmActivePairCancel] = useState(false);

    // This profile already has an RDV in progress / successful (with anyone): its action button says so.
    const ownRdvLabel = getRdvStatusLabel(match.rdv_status);
    const ownRdvClass =
        match.rdv_status === 'reussi'
            ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-50'
            : 'bg-amber-50 text-amber-700 hover:bg-amber-50';

    const requestDisabledForActiveCompatible = Boolean(match.proposition?.exists);
    const requestButtonDisabled = requestStatusForLabel === 'pending' || requestDisabledForActiveCompatible;
    const requestDisabledTitle = requestDisabledForActiveCompatible
        ? 'Ce profil a déjà une proposition en cours. Les demandes ne peuvent pas être envoyées.'
        : undefined;

    const refOrCompatHasActiveProposition =
        Boolean(match.user_a_has_active_proposition) || Boolean(match.compatible_user_has_active_proposition);
    const canPropose = typeof match.can_propose === 'boolean' ? match.can_propose : !refOrCompatHasActiveProposition;

    const [rdvModalOpen, setRdvModalOpen] = useState(false);
    const [canCreateRdvLocal, setCanCreateRdvLocal] = useState(Boolean(match.can_create_rdv));
    const [rdvExistsLocal, setRdvExistsLocal] = useState(hasExistingRdv);
    /** After submit: distinguish success badge copy ('recreated' | 'created'); null = default "RDV créé" */
    const [rdvSuccessBadgeKind, setRdvSuccessBadgeKind] = useState(null);
    const fromFailedRaw = match.recreate_from_failed_rdv_id;
    const fromFailedRdvId =
        fromFailedRaw != null && fromFailedRaw !== '' ? Number(fromFailedRaw) : NaN;
    const fromFailedOk = Number.isFinite(fromFailedRdvId) && fromFailedRdvId > 0;
    const rdvPropRaw = match.proposition?.proposition_id;
    const rdvPropNum = rdvPropRaw != null && rdvPropRaw !== '' ? Number(rdvPropRaw) : NaN;
    const rdvPropositionId = Number.isFinite(rdvPropNum) && rdvPropNum > 0 ? rdvPropNum : null;
    const hasRdvModalTarget = fromFailedOk || rdvPropositionId != null;

    return (
        <Card
            className="cursor-pointer overflow-hidden rounded-xl border-2 border-[#8B2635]/40 bg-card shadow-sm transition-shadow hover:shadow-md focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2"
            onClick={() => onCardClick(match)}
        >
            <CardHeader className="pb-3">
                {/* The score goes under the name when the card is too narrow for both. */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-[min(100%,13rem)] flex-1 items-start gap-4">
                        <img
                            src={getProfilePicture(match.user, match.profile)}
                            alt={match.user.name}
                            className="h-14 w-14 shrink-0 rounded-full object-cover sm:h-16 sm:w-16"
                        />
                        <div className="min-w-0 flex-1">
                            <CardTitle className={titleClass}><ProfileLink user={match.user} /></CardTitle>
                            <CardDescription className={emailClass}>{match.user.email}</CardDescription>
                        </div>
                    </div>
                    <div className="ml-auto flex shrink-0 flex-col items-end gap-0.5">
                        <span className={`text-xl font-bold ${getScoreColor(match.score)}`}>
                            <TrendingUp className="mr-1 inline-block h-5 w-5 align-middle" />
                            {Number(match.score).toFixed(1)}%
                        </span>
                        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                            {Number(match.completeness).toFixed(0)}% complet
                        </span>
                    </div>
                </div>
            </CardHeader>
            <CardContent className="space-y-3 pt-0" onClick={(e) => e.stopPropagation()}>
                <div className="space-y-2 text-sm text-muted-foreground">
                    {getAge(match.profile) && (
                        <div className="flex items-center gap-2">
                            <Calendar className="h-4 w-4 shrink-0" />
                            <span>{getAge(match.profile)} ans</span>
                        </div>
                    )}
                    {match.user.gender && (
                        <div className="flex items-center gap-2">
                            <User className="h-4 w-4 shrink-0" />
                            <span>{match.user.gender === 'male' ? 'Homme' : 'Femme'}</span>
                        </div>
                    )}
                    <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 shrink-0" />
                        <span className="truncate">{getLocation(match.profile)}</span>
                    </div>
                    {match.profile.niveau_etudes && (
                        <div className="flex items-center gap-2">
                            <GraduationCap className="h-4 w-4 shrink-0" />
                            <span>{match.profile.niveau_etudes}</span>
                        </div>
                    )}
                    {match.profile.situation_professionnelle && (
                        <div className="flex items-center gap-2">
                            <Briefcase className="h-4 w-4 shrink-0" />
                            <span>{match.profile.situation_professionnelle}</span>
                        </div>
                    )}
                    {match.profile.religion && (
                        <Badge variant="secondary" className="w-fit rounded-md bg-muted text-muted-foreground">
                            {match.profile.religion}
                        </Badge>
                    )}
                </div>
                {match.isAssignedToMe ? (
                    <div className="flex items-center gap-2 text-sm">
                        <span className="h-2 w-2 shrink-0 rounded-full bg-green-500" aria-hidden />
                        <span className="text-muted-foreground">Assigné à moi</span>
                    </div>
                ) : match.assigned_matchmaker ? (
                    <div className="flex items-center gap-2 text-sm">
                        <span className="h-2 w-2 shrink-0 rounded-full bg-amber-400" aria-hidden />
                        <span className="text-muted-foreground">Assigné à: {match.assigned_matchmaker.name}</span>
                    </div>
                ) : (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">Non assigné</div>
                )}
                {match.agency?.name && <div className="text-sm text-muted-foreground">Agence : {match.agency.name}</div>}
                {match.outside_compatible && (
                    <Badge variant="outline" className="w-fit rounded-md text-xs text-muted-foreground">
                        Hors résultats compatibles
                    </Badge>
                )}

                <Separator className="my-3" />

                {match.restriction ? (
                    // Found by the whole-base search but cannot receive a proposition: say why, no action.
                    <div className="flex flex-col gap-2">
                        <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900">
                            {match.restriction.label}
                        </div>
                        <Button
                            variant="outline"
                            className="w-full rounded-lg py-2.5 text-sm font-medium"
                            onClick={(event) => {
                                event.stopPropagation();
                                window.open(`/profile/${match.user.username || match.user.id}`, '_blank', 'noopener,noreferrer');
                            }}
                        >
                            <User className="mr-2 h-4 w-4" />
                            Voir le profil
                        </Button>
                    </div>
                ) : referenceActivePairMode ? (
                    <div className="flex flex-col gap-2">
                        {activePairStatus && (
                            <Badge
                                variant="secondary"
                                className={`w-full justify-center rounded-lg py-2.5 text-sm ${activePairStatus === 'RDV réussi' ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'}`}
                            >
                                {activePairStatus}
                            </Badge>
                        )}
                        {referencePendingResponsePropositionId && onOpenRespondDialog && (
                            <Button
                                type="button"
                                className="w-full rounded-lg py-2.5 text-sm font-medium text-white focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                                style={{ backgroundColor: MATCH_PRIMARY }}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onOpenRespondDialog(referencePendingResponsePropositionId, e);
                                }}
                            >
                                Répondre à la proposition
                            </Button>
                        )}
                        {activeCancelId && onCancelProposition && (
                            <Button
                                type="button"
                                variant="outline"
                                className="w-full rounded-lg border-destructive/40 py-2.5 text-sm text-destructive hover:bg-destructive/10"
                                disabled={cancellingPropositionId === activeCancelId}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    if (!confirmActivePairCancel) {
                                        setConfirmActivePairCancel(true);
                                        return;
                                    }
                                    setConfirmActivePairCancel(false);
                                    onCancelProposition(activeCancelId, e);
                                }}
                            >
                                {cancellingPropositionId === activeCancelId ? (
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                ) : null}
                                {confirmActivePairCancel ? 'Confirmer l’annulation' : 'Annuler la proposition'}
                            </Button>
                        )}
                        {confirmActivePairCancel && (
                            <Button
                                type="button"
                                variant="ghost"
                                className="w-full py-1 text-xs text-muted-foreground"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setConfirmActivePairCancel(false);
                                }}
                            >
                                Retour
                            </Button>
                        )}
                        {canCreateRdvLocal && hasRdvModalTarget && (
                            <Button
                                className="w-full rounded-lg border-emerald-200 bg-emerald-50 py-2.5 text-sm font-medium text-emerald-800 hover:bg-emerald-100"
                                variant="outline"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setRdvModalOpen(true);
                                }}
                            >
                                <CalendarPlus className="mr-2 h-4 w-4" />
                                {match.is_recreation_context ? 'Re-créer un RDV' : 'Créer un RDV'}
                            </Button>
                        )}
                        {!canCreateRdvLocal && rdvExistsLocal && (rdvSuccessBadgeKind || !activePairStatus) && (
                            <Badge variant="secondary" className="w-full rounded-lg py-2.5 text-sm">
                                {rdvSuccessBadgeKind === 'recreated' ? 'RDV re-créé' : 'RDV créé'}
                            </Badge>
                        )}
                        <Button
                            variant="outline"
                            className="w-full rounded-b-xl border-border bg-muted/30 py-2.5 text-sm font-medium text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 hover:bg-muted/50"
                            onClick={(event) => {
                                event.stopPropagation();
                                window.open(`/profile/${match.user.username || match.user.id}`, '_blank', 'noopener,noreferrer');
                            }}
                        >
                            <User className="mr-2 h-4 w-4" />
                            Voir le profil
                        </Button>
                    </div>
                ) : (
                    <>
                {!match.isAssignedToMe && match.assigned_matchmaker && ownRdvLabel && (
                    <Button variant="outline" disabled className={`w-full rounded-t-lg py-2.5 text-sm font-medium disabled:opacity-100 ${ownRdvClass}`}>
                        <CalendarPlus className="mr-2 h-4 w-4 shrink-0" aria-hidden />
                        {ownRdvLabel}
                    </Button>
                )}

                {!match.isAssignedToMe && match.assigned_matchmaker && !ownRdvLabel && (
                    requestDisabledForActiveCompatible ? (
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <span className="inline-flex w-full">
                                    <Button
                                        variant="outline"
                                        className="w-full rounded-t-lg border-[#8B2635]/50 bg-[#8B2635]/10 py-2.5 text-sm font-medium text-[#8B2635] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 hover:bg-[#8B2635]/15 disabled:opacity-50"
                                        onClick={(event) => {
                                            if (requestButtonDisabled) return;
                                            if (match.can_propose_from_request) {
                                                onOpenPropose(match, event);
                                                return;
                                            }
                                            onOpenRequest(match, event);
                                        }}
                                        disabled={requestButtonDisabled}
                                        aria-label={requestDisabledTitle || getRequestButtonLabel(requestStatusForLabel)}
                                    >
                                        <Info className="mr-2 h-4 w-4" />
                                        {getRequestButtonLabel(requestStatusForLabel)}
                                    </Button>
                                </span>
                            </TooltipTrigger>
                            <TooltipContent side="top" className="max-w-xs text-left">
                                {requestDisabledTitle}
                            </TooltipContent>
                        </Tooltip>
                    ) : (
                        <Button
                            variant="outline"
                            className="w-full rounded-t-lg border-[#8B2635]/50 bg-[#8B2635]/10 py-2.5 text-sm font-medium text-[#8B2635] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 hover:bg-[#8B2635]/15 disabled:opacity-50"
                            onClick={(event) => {
                                if (match.can_propose_from_request) {
                                    onOpenPropose(match, event);
                                    return;
                                }
                                onOpenRequest(match, event);
                            }}
                            disabled={requestButtonDisabled}
                        >
                            <Info className="mr-2 h-4 w-4" />
                            {getRequestButtonLabel(requestStatusForLabel)}
                        </Button>
                    )
                )}

                {match.isAssignedToMe && ownRdvLabel && match.proposition_status !== 'pending' && (
                    <Button disabled className={`w-full rounded-t-lg py-2.5 text-sm font-medium disabled:opacity-100 ${ownRdvClass}`}>
                        <CalendarPlus className="mr-2 h-4 w-4 shrink-0" aria-hidden />
                        {ownRdvLabel}
                    </Button>
                )}

                {match.isAssignedToMe && !(ownRdvLabel && match.proposition_status !== 'pending') && (
                    <Button
                        className={`w-full py-2.5 text-sm font-medium focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none ${
                            match.proposition_status === 'pending' || !canPropose
                                ? 'rounded-t-lg bg-amber-50 text-amber-700 hover:bg-amber-50'
                                : 'rounded-t-lg text-white hover:opacity-90'
                        }`}
                        style={
                            match.proposition_status === 'pending' || !canPropose
                                ? undefined
                                : { backgroundColor: MATCH_PRIMARY }
                        }
                        title={
                            !canPropose
                                ? refOrCompatHasActiveProposition
                                    ? propositionToastFr.sendBlockedActive
                                    : propositionToastFr.sendBlockedRdvInProgress
                                : undefined
                        }
                        onClick={(event) => {
                            if (match.proposition_status === 'pending') {
                                return;
                            }
                            if (!canPropose) {
                                return;
                            }
                            onOpenPropose(match, event);
                        }}
                        disabled={match.proposition_status === 'pending' || !canPropose}
                    >
                        {match.proposition_status === 'pending' ? (
                            <Loader2 className="mr-2 h-4 w-4 shrink-0 animate-spin text-amber-600" aria-hidden />
                        ) : !canPropose ? (
                            <Info className="mr-2 h-4 w-4 shrink-0 text-amber-700" aria-hidden />
                        ) : (
                            <Heart className="mr-2 h-4 w-4" />
                        )}
                        {match.proposition_status === 'pending'
                            ? 'Proposition en cours...'
                            : !canPropose
                              ? refOrCompatHasActiveProposition
                                  ? 'Proposition en cours (profil concerné)'
                                  : 'Un RDV est en cours pour ce profil.'
                              : 'Proposer'}
                    </Button>
                )}

                {pendingResponseId && match.isAssignedToMe && onOpenRespondDialog && (
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                variant="outline"
                                className="w-full rounded-none border-t-0 py-2.5 text-sm"
                                onClick={(e) => e.stopPropagation()}
                            >
                                Modifier la réponse
                                <ChevronDown className="ml-2 h-4 w-4" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="center" className="w-56">
                            <DropdownMenuItem
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onOpenRespondDialog(pendingResponseId, e);
                                }}
                            >
                                Répondre pour le membre (accepter / refuser)
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                )}

                {!rdvExistsLocal && cancellableId && onCancelProposition && (
                    <Button
                        variant="outline"
                        className="w-full rounded-none border-t-0 border-destructive/40 py-2.5 text-sm text-destructive hover:bg-destructive/10"
                        disabled={cancellingPropositionId === cancellableId}
                        onClick={(e) => {
                            e.stopPropagation();
                            onCancelProposition(cancellableId, e);
                        }}
                    >
                        {cancellingPropositionId === cancellableId ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : null}
                        Annuler la proposition
                    </Button>
                )}

                {canCreateRdvLocal && hasRdvModalTarget && (
                    <Button
                        className="w-full rounded-none border-t-0 border-emerald-200 bg-emerald-50 py-2.5 text-sm font-medium text-emerald-800 hover:bg-emerald-100"
                        variant="outline"
                        onClick={(e) => {
                            e.stopPropagation();
                            setRdvModalOpen(true);
                        }}
                    >
                        <CalendarPlus className="mr-2 h-4 w-4" />
                        {match.is_recreation_context ? 'Re-créer un RDV' : 'Créer un RDV'}
                    </Button>
                )}
                {!canCreateRdvLocal && rdvExistsLocal && (
                    <Badge variant="secondary" className="w-full rounded-none border-t-0 py-2.5 text-sm">
                        {rdvSuccessBadgeKind === 'recreated' ? 'RDV re-créé' : 'RDV créé'}
                    </Badge>
                )}

                <Button
                    variant="outline"
                    className="w-full rounded-b-xl rounded-t-none border-t-0 border-border bg-muted/30 py-2.5 text-sm font-medium text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 hover:bg-muted/50"
                    onClick={(event) => {
                        event.stopPropagation();
                        window.open(`/profile/${match.user.username || match.user.id}`, '_blank', 'noopener,noreferrer');
                    }}
                >
                    <User className="mr-2 h-4 w-4" />
                    Voir le profil
                </Button>
                    </>
                )}

            {canCreateRdvLocal && hasRdvModalTarget && (
                <CreateRdvModal
                    open={rdvModalOpen}
                    propositionId={fromFailedOk ? null : rdvPropositionId}
                    fromFailedRdvId={fromFailedOk ? fromFailedRdvId : null}
                    isRecreationContext={Boolean(match.is_recreation_context)}
                    onClose={() => setRdvModalOpen(false)}
                    onSuccess={({ wasRecreation } = {}) => {
                        setCanCreateRdvLocal(false);
                        setRdvExistsLocal(true);
                        setRdvSuccessBadgeKind(wasRecreation ? 'recreated' : 'created');
                        setRdvModalOpen(false);
                    }}
                />
            )}
            </CardContent>
        </Card>
    );
}
