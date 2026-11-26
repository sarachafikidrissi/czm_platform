/** @typedef {{ profile_picture_path?: string }} ProfileLike */
/** @typedef {{ name: string }} UserLike */

export const MATCH_PRIMARY = '#8B2635';

/**
 * @param {UserLike} user
 * @param {ProfileLike | null | undefined} profile
 */
export function getProfilePicture(user, profile) {
    const profilePicturePath = profile?.profile_picture_path;
    if (profilePicturePath) {
        return `/storage/${profilePicturePath}`;
    }
    return `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}&background=random`;
}

/**
 * @param {ProfileLike | null | undefined} profile
 */
export function getLocation(profile) {
    const city = profile?.ville_residence || profile?.ville_origine || '';
    const country = profile?.pays_residence || profile?.pays_origine || '';
    if (city && country) {
        return `${city}, ${country}`;
    }
    return city || country || 'Non spécifié';
}

/**
 * @param {ProfileLike | null | undefined} profile
 */
export function getAge(profile) {
    if (!profile?.date_naissance) return null;
    const birthDate = new Date(profile.date_naissance);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
        age--;
    }
    return age;
}

/**
 * @param {number} score
 */
export function getScoreColor(score) {
    if (score >= 70) return 'text-green-600';
    if (score >= 50) return 'text-yellow-600';
    return 'text-orange-600';
}

/**
 * @param {string | null | undefined} status
 */
export function getRequestButtonLabel(status) {
    if (status === 'pending') {
        return 'Proposition envoyée (en attente de réponse)';
    }
    if (status === 'accepted') {
        return 'Proposer';
    }
    return 'Demande de propositions';
}

/** Label of a profile's own RDV in progress / successful (match.rdv_status), or null. */
export function getRdvStatusLabel(rdvStatus) {
    if (rdvStatus === 'reussi') return 'RDV réussi';
    if (rdvStatus === 'en_cours') return 'RDV en cours';
    return null;
}

/**
 * Status of the reference profile's engagement with this partner card: its RDV (in progress / successful),
 * else its active proposition. Null when the card is not that partner.
 * @param {number|string} referenceId
 * @param {number|string} partnerId
 * @param {{ exists?: boolean, status?: string, reference_user_id?: number, compatible_user_id?: number } | null | undefined} proposition
 * @param {{ exists?: boolean, status?: string, reference_user_id?: number, compatible_user_id?: number } | null | undefined} rdv
 */
export function getEngagedPairStatusLabel(referenceId, partnerId, proposition, rdv) {
    const isPartnerOf = (pair) =>
        Boolean(pair?.exists) && [Number(pair.reference_user_id), Number(pair.compatible_user_id)].includes(Number(partnerId)) &&
        [Number(pair.reference_user_id), Number(pair.compatible_user_id)].includes(Number(referenceId));
    if (isPartnerOf(rdv)) return getRdvStatusLabel(rdv.status);
    if (isPartnerOf(proposition)) {
        return proposition.status === 'interested' || proposition.status === 'accepted'
            ? 'Proposition en cours · acceptée'
            : 'Proposition en cours · en attente de réponse';
    }
    return null;
}
