import AppLayout from '@/layouts/app-layout';
import { Head, usePage, router } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '@/hooks/use-toast';
import Details from './profile/details';
import PartnerInfo from './profile/partnerInfo';
import PersonalInfo from './profile/personalInfo';
import UploadPicture from './profile/uploadPicture';

export default function ProfileInfo() {
    const { auth, profile, isValidated = false } = usePage().props;
    
    const { t } = useTranslation();
    const { showToast } = useToast();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [currentStep, setCurrentStep] = useState(profile?.currentStep || 1);
    const [isEditing, setIsEditing] = useState(false);
    const [formData, setFormData] = useState({
        // Step 1
        nom: profile?.nom || '',
        prenom: profile?.prenom || '',
        dateNaissance: profile?.dateNaissance || '',
        niveauEtudes: profile?.niveauEtudes || '',
        situationProfessionnelle: profile?.situationProfessionnelle || '',
        secteur: profile?.secteur || '',
        revenu: profile?.revenu || '',
        religion: profile?.religion || '',
        origine: profile?.origine || '',
        paysResidence: profile?.paysResidence || '',
        villeResidence: profile?.villeResidence || '',
        paysOrigine: profile?.paysOrigine || '',
        villeOrigine: profile?.villeOrigine || '',
        aproposDescription: profile?.aproposDescription || '',
        heardAboutUs: profile?.heardAboutUs || '',
        heardAboutReference: profile?.heardAboutReference || '',

        // Step 2
        etatMatrimonial: profile?.etatMatrimonial || '',
        logement: profile?.logement || '',
        taille: profile?.taille || '',
        poids: profile?.poids || '',
        etatSante: profile?.etatSante || '',
        fumeur: profile?.fumeur || '',
        buveur: profile?.buveur || '',
        sport: profile?.sport || '',
        motorise: profile?.motorise || '',
        loisirs: profile?.loisirs || '',
        hasChildren: profile?.hasChildren ?? null,
        childrenCount: profile?.childrenCount ?? '',
        childrenGuardian: profile?.childrenGuardian || '',
        hijabChoice: profile?.hijabChoice || '',
        situationSante: profile?.situationSante ? (Array.isArray(profile.situationSante) ? profile.situationSante : [profile.situationSante]) : [],

        // Step 3
        ageMinimum: profile?.ageMinimum || '',
        ageMaximum: profile?.ageMaximum || '',
        situationMatrimonialeRecherche: profile?.situationMatrimonialeRecherche || [],
        rechercheEnfants: profile?.rechercheEnfants || '',
        paysRecherche: profile?.paysRecherche || [],
        villesRecherche: profile?.villesRecherche || [],
        niveauEtudesRecherche: profile?.niveauEtudesRecherche || '',
        statutEmploiRecherche: profile?.statutEmploiRecherche || '',
        revenuMinimum: profile?.revenuMinimum || '',
        religionRecherche: profile?.religionRecherche || '',
        profilRechercheDescription: profile?.profilRechercheDescription || '',

        // Step 4
        profilePicture: null,
        profilePicturePath: profile?.profilePicturePath || '',
        cin: profile?.cin || '',
        identityCardFront: null,
        identityCardFrontPath: profile?.identityCardFrontPath || '',
    });

    // Update current step when profile changes
    useEffect(() => {
        if (profile?.currentStep) {
            setCurrentStep(profile.currentStep);
        }
    }, [profile]);

    const steps = [
        { number: 1, label: t('profile.step1Label') },
        { number: 2, label: t('profile.step2Label') },
        { number: 3, label: t('profile.step3Label') },
        { number: 4, label: t('profile.step4Label') },
    ];

    const validateStep = (step) => {
        switch (step) {
            case 1:
                return formData.nom && formData.prenom && formData.dateNaissance && formData.niveauEtudes && formData.situationProfessionnelle;
            case 2:
                if (!formData.etatMatrimonial || !formData.logement) return false;
                if (!formData.heardAboutUs) return false;
                // heardAboutReference is optional for all options
                if ((formData.etatMatrimonial === 'divorce' || formData.etatMatrimonial === 'veuf') && formData.hasChildren === true) {
                    if (!formData.childrenCount || !formData.childrenGuardian) return false;
                }
                // Married men: no guardian question
                if (formData.etatMatrimonial === 'marie' && formData.hasChildren === true && !formData.childrenCount) return false;
                return true;
            case 3:
                const situationMatrimonialeArray = Array.isArray(formData.situationMatrimonialeRecherche) 
                    ? formData.situationMatrimonialeRecherche 
                    : (formData.situationMatrimonialeRecherche ? [formData.situationMatrimonialeRecherche] : []);
                const paysRechercheArray = Array.isArray(formData.paysRecherche) 
                    ? formData.paysRecherche 
                    : (formData.paysRecherche ? [formData.paysRecherche] : []);
                const ageValid = formData.ageMinimum && formData.ageMaximum && 
                    parseInt(formData.ageMaximum) > parseInt(formData.ageMinimum);
                return ageValid && situationMatrimonialeArray.length > 0 && paysRechercheArray.length > 0 && (!(situationMatrimonialeArray.includes('divorce') || situationMatrimonialeArray.includes('veuf')) || !!formData.rechercheEnfants);
            case 4:
                // CNI and front picture are optional for prospects (will be filled by matchmaker if needed)
                // Profile picture is also optional
                return true;
            default:
                return false;
        }
    };

    const saveStep = async (step) => {
        if (!validateStep(step)) {
            showToast('Champs obligatoires', 'Veuillez remplir tous les champs obligatoires', 'warning');
            return false;
        }

        try {
            const formDataToSend = new FormData();

            // Add all form data
            Object.keys(formData).forEach((key) => {
                if (formData[key] !== null && formData[key] !== undefined && formData[key] !== '') {
                    if (key === 'profilePicture' && formData[key]?.file) {
                        formDataToSend.append('profilePicture', formData[key].file);
                    } else if (key === 'identityCardFront' && formData[key] instanceof File) {
                        formDataToSend.append('identityCardFront', formData[key]);
                    } else if (key === 'villesRecherche') {
                        if (Array.isArray(formData[key]) && formData[key].length > 0) {
                            formDataToSend.append(key, JSON.stringify(formData[key]));
                        }
                    } else if (key === 'situationMatrimonialeRecherche') {
                        // Handle array or string for situationMatrimonialeRecherche
                        if (Array.isArray(formData[key]) && formData[key].length > 0) {
                            formDataToSend.append(key, JSON.stringify(formData[key]));
                        } else if (typeof formData[key] === 'string' && formData[key]) {
                            formDataToSend.append(key, formData[key]);
                        }
                    } else if (key === 'paysRecherche') {
                        // Handle array or string for paysRecherche
                        if (Array.isArray(formData[key]) && formData[key].length > 0) {
                            formDataToSend.append(key, JSON.stringify(formData[key]));
                        } else if (typeof formData[key] === 'string' && formData[key]) {
                            formDataToSend.append(key, formData[key]);
                        }
                    } else if (key === 'situationSante') {
                        // Handle array for situationSante (multiple selections)
                        if (Array.isArray(formData[key]) && formData[key].length > 0) {
                            formDataToSend.append(key, JSON.stringify(formData[key]));
                        } else if (typeof formData[key] === 'string' && formData[key]) {
                            // Legacy: single value, convert to array
                            formDataToSend.append(key, JSON.stringify([formData[key]]));
                        }
                    } else if (key === 'hasChildren') {
                        // Normalize boolean to 1/0 for backend boolean validation
                        const boolVal = formData[key] === true ? '1' : formData[key] === false ? '0' : '';
                        if (boolVal !== '') {
                            formDataToSend.append(key, boolVal);
                        }
                    } else if (key !== 'identityCardFrontPath' && key !== 'profilePicturePath') {
                        // Skip path fields, they're just for display
                        formDataToSend.append(key, formData[key]);
                    }
                }
            });

            formDataToSend.append('currentStep', step);

            // Return the promise so we can await it properly
            return new Promise((resolve, reject) => {
                router.post('/profile', formDataToSend, {
                    forceFormData: true,
                    preserveScroll: true,
                    preserveState: true,
                    onSuccess: () => {
                        resolve(true);
                    },
                    onError: (errors) => {
                        console.error('Error saving step:', errors);
                        showToast('Erreur de sauvegarde', 'Erreur lors de la sauvegarde: ' + (errors.message || Object.values(errors).join(', ')), 'error');
                        resolve(false); // Use resolve instead of reject to continue flow
                    },
                });
            });
        } catch (error) {
            console.error('Error in saveStep:', error);
            showToast('Erreur de sauvegarde', 'Erreur lors de la sauvegarde', 'error');
            return false;
        }
    };

    const handleNext = async () => {
        if (isSubmitting) return; // Prevent multiple clicks

        setIsSubmitting(true);

        try {
            if (currentStep < 4) {
                const isSaved = await saveStep(currentStep);
                if (isSaved) {
                    setCurrentStep(currentStep + 1);
                }
            } else if (currentStep === 4) {
                // For step 4: First save the picture, then complete
                const isSaved = await saveStep(4);

                if (isSaved) {
                    if (isEditing) {
                        // If editing, just save and exit edit mode
                        setIsEditing(false);
                        // Refresh the page to get updated profile data
                        window.location.reload();
                    } else {
                        // If creating new profile, complete it
                        await router.post(
                            '/profile/complete',
                            {},
                            {
                                preserveScroll: true,
                                onSuccess: () => {
                                    window.location.href = '/dashboard';
                                },
                                onError: (errors) => {
                                    console.error('Error completing profile:', errors);
                                    showToast('Erreur', 'Erreur lors de la finalisation du profil', 'error');
                                },
                            },
                        );
                    }
                }
            }
        } catch (error) {
            console.error('Error in handleNext:', error);
            showToast('Erreur', 'Une erreur est survenue', 'error');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handlePrevious = async () => {
        if (currentStep > 1) {
            setCurrentStep(currentStep - 1);
        }
    };

    const handleEditProfile = () => {
        setIsEditing(true);
        // Set current step to the first incomplete step or step 1
        setCurrentStep(profile?.currentStep || 1);
    };

    const handleCancelEdit = () => {
        setIsEditing(false);
        // Reset form data to original profile data
        setFormData({
            // Step 1
            nom: profile?.nom || '',
            prenom: profile?.prenom || '',
            dateNaissance: profile?.dateNaissance || '',
            niveauEtudes: profile?.niveauEtudes || '',
            situationProfessionnelle: profile?.situationProfessionnelle || '',
            secteur: profile?.secteur || '',
            revenu: profile?.revenu || '',
            religion: profile?.religion || '',
            origine: profile?.origine || '',
            paysResidence: profile?.paysResidence || '',
            villeResidence: profile?.villeResidence || '',
            paysOrigine: profile?.paysOrigine || '',
            villeOrigine: profile?.villeOrigine || '',
            aproposDescription: profile?.aproposDescription || '',
            heardAboutUs: profile?.heardAboutUs || '',
            heardAboutReference: profile?.heardAboutReference || '',

            // Step 2
            etatMatrimonial: profile?.etatMatrimonial || '',
            logement: profile?.logement || '',
            taille: profile?.taille || '',
            poids: profile?.poids || '',
            etatSante: profile?.etatSante || '',
            fumeur: profile?.fumeur || '',
            buveur: profile?.buveur || '',
            sport: profile?.sport || '',
            motorise: profile?.motorise || '',
            loisirs: profile?.loisirs || '',
            hasChildren: profile?.hasChildren ?? null,
            childrenCount: profile?.childrenCount ?? '',
            childrenGuardian: profile?.childrenGuardian || '',
            hijabChoice: profile?.hijabChoice || '',

            // Step 3
            ageMinimum: profile?.ageMinimum || '',
            ageMaximum: profile?.ageMaximum || '',
            situationMatrimonialeRecherche: profile?.situationMatrimonialeRecherche || [],
            rechercheEnfants: profile?.rechercheEnfants || '',
            paysRecherche: profile?.paysRecherche || [],
            villesRecherche: profile?.villesRecherche || [],
            niveauEtudesRecherche: profile?.niveauEtudesRecherche || '',
            statutEmploiRecherche: profile?.statutEmploiRecherche || '',
            revenuMinimum: profile?.revenuMinimum || '',
            religionRecherche: profile?.religionRecherche || '',
            profilRechercheDescription: profile?.profilRechercheDescription || '',

            // Step 4
            profilePicture: null,
            profilePicturePath: profile?.profilePicturePath || '',
            cin: profile?.cin || '',
            identityCardFront: null,
            identityCardFrontPath: profile?.identityCardFrontPath || '',
        });
    };

    // Pass formData and setFormData to each component
    const stepProps = {
        formData,
        setFormData,
    };

    // If profile is not completed OR user is editing, show the multistep form
    if (!profile?.isCompleted || isEditing) {
        // Check if user is validated - if so, prevent editing
        if (isValidated && isEditing) {
            return (
                <AppLayout breadcrumbs={[{ title: t('breadcrumbs.myProfile'), href: '/profile-info' }]}>
                    <Head title={t('breadcrumbs.myProfile')} />
                    <div className="flex h-full flex-1 flex-col gap-4 rounded-xl p-4">
                        <div className="rounded-lg bg-yellow-50 border-2 border-yellow-400 p-6 text-center">
                            <h2 className="text-xl font-bold text-yellow-800 mb-2">
                                Modification non autorisée
                            </h2>
                            <p className="text-yellow-700">
                                Votre profil a été validé. Seul votre matchmaker peut modifier vos informations. 
                                Veuillez contacter votre matchmaker pour toute modification.
                            </p>
                        </div>
                    </div>
                </AppLayout>
            );
        }

        return (
            <AppLayout breadcrumbs={[{ title: t('breadcrumbs.myProfile'), href: '/profile-info' }]}>
                <Head title={t('breadcrumbs.myProfile')} />
                <div className="flex h-full flex-1 flex-col gap-4 rounded-xl p-4">
                    {/* Header */}
                    <div className="flex flex-col items-center justify-center rounded-md bg-card/10 px-2 shadow-2xs sm:flex-row">
                        <div className="mb-8 text-center">
                            <h1 className="mb-2 text-3xl font-bold text-foreground">
                                {isEditing ? t('profile.editProfile') : t('profile.buildProfile')}
                            </h1>
                            <p className="text-lg text-muted-foreground">
                                {isEditing ? t('profile.editDescription') : t('profile.completeInSteps')}
                            </p>
                            {isEditing && (
                                <button
                                    onClick={handleCancelEdit}
                                    className="mt-2 text-sm text-blue-600 hover:underline"
                                >
                                    {t('profile.cancelEdit')}
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Progress bar */}
                    <div className="rounded-lg bg-card p-6 shadow-md">
                        <h2 className="mb-4 text-2xl font-bold text-foreground">{t('profile.profileProgress')}</h2>
                        <div className="mb-4 flex items-center justify-between">
                            {steps.map((step, index) => (
                                <div key={step.number} className="flex flex-1 flex-col items-center">
                                    <div className="flex w-full items-center">
                                        {/* Connector line */}
                                        {index > 0 && (
                                            <div className={`h-1 flex-1 ${currentStep >= step.number ? 'bg-button-primary' : 'bg-border'}`} />
                                        )}

                                        {/* Step circle */}
                                        <div
                                            className={`flex h-10 w-10 items-center justify-center rounded-full border-2 ${
                                                currentStep >= step.number ? 'bg-button-primary text-primary-foreground' : 'border-border bg-card text-muted-foreground'
                                            } text-sm font-semibold`}
                                        >
                                            {step.number}
                                        </div>

                                        {/* Connector line */}
                                        {index < steps.length - 1 && (
                                            <div className={`h-1 flex-1 ${currentStep > step.number ? 'bg-button-primary' : 'bg-gray-300'}`} />
                                        )}
                                    </div>

                                    {/* Step label */}
                                    <span
                                        className={`mt-2 text-xs font-medium ${currentStep >= step.number ? 'text-button-primary' : 'text-muted-foreground'} hidden sm:block`}
                                    >
                                        {step.label}
                                    </span>
                                </div>
                            ))}
                        </div>
                        <div className="text-center text-sm text-muted-foreground">
                            {t('profile.step')} {currentStep} {t('profile.of')} 4 • {profile?.isCompleted ? `✓ ${t('profile.completed')}` : t('profile.inProgress')}
                        </div>
                    </div>

                    {/* Form steps */}
                    <div className="rounded-lg bg-card p-6 shadow-md">
                        {/* <h2 className="mb-4 text-2xl font-bold text-gray-900">
                            {currentStep === 1 && 'Informations Personnelles'}
                            {currentStep === 2 && 'Mode de Vie'}
                            {currentStep === 3 && 'Préférences de Partenaire'}
                            {currentStep === 4 && 'Photo de Profil'}
                        </h2> */}
                        <div className="max-h-[600px] overflow-y-auto">
                            {currentStep === 1 && <PersonalInfo {...stepProps} gender={auth?.user?.gender} />}
                            {currentStep === 2 && <Details {...stepProps} gender={auth?.user?.gender} />}
                            {currentStep === 3 && <PartnerInfo {...stepProps} gender={auth?.user?.gender} />}
                            {currentStep === 4 && <UploadPicture {...stepProps} />}
                        </div>
                    </div>

                    {/* Navigation Buttons */}
                    <div className="flex justify-between border-t border-border pt-6">
                        <button
                            onClick={handlePrevious}
                            disabled={currentStep === 1}
                            className={`rounded-lg border border-gray-300 px-6 py-2 font-medium ${
                                currentStep === 1
                                    ? 'cursor-not-allowed text-gray-400'
                                    : 'text-button-primary hover:bg-button-primary transition-colors hover:text-primary-foreground'
                            }`}
                        >
                            {t('profile.previous')}
                        </button>

                        <button
                            onClick={handleNext}
                            disabled={isSubmitting}
                            className={`bg-button-primary hover:bg-button-secondary rounded-lg px-6 py-2 font-medium text-primary-foreground transition-colors ${
                                isSubmitting ? 'cursor-not-allowed opacity-50' : ''
                            }`}
                        >
                            {isSubmitting ? t('profile.saving') : currentStep === 4 ? (isEditing ? t('common.save') : t('profile.finish')) : t('profile.next')}
                        </button>
                    </div>
                </div>
            </AppLayout>
        );
    }

    // If profile is completed, show the profile information
    return (
        <AppLayout breadcrumbs={[{ title: t('breadcrumbs.myProfile'), href: '/profile-info' }]}>
            <Head title={t('profile.monProfileTitle')} />
            <div className="flex h-full flex-1 flex-col gap-4 rounded-xl p-4">
                <div className="flex flex-col items-center justify-between rounded-md bg-white/10 px-2 shadow-2xs sm:flex-row">
                    {/* Header */}
                    <div className="mb-8 text-center">
                        <h1 className="mb-2 text-3xl font-bold text-gray-900">{t('profile.yourProfile')}</h1>
                        <p className="text-lg text-gray-600">{t('profile.viewProfileInfo')}</p>
                    </div>

                    {/* Profile Picture */}
                    {profile.profilePicturePath && (
                        <div className="mb-8 text-center">
                            <div className="mb-4 text-lg font-semibold">{t('profile.profilePicture')}</div>
                            <img
                                src={`/storage/${profile.profilePicturePath}`}
                                alt={t('profile.profilePicture')}
                                className="mx-auto h-32 w-32 rounded-full border-4 border-white object-cover shadow-lg"
                            />
                        </div>
                    )}

                    {/* Profile Status Banner */}
                    {profile?.isCompleted && (
                        <div className="mb-6 rounded-lg bg-green-50 p-4 text-center">
                            <p className="text-green-700">{t('profile.profileCompleted')}</p>
                        </div>
                    )}
                </div>

                <div className="mx-auto w-full">
                    {/* Personal Information */}
                    <div className="mb-8">
                        <div className="mb-6 rounded-lg bg-white p-6 shadow-md">
                            <h2 className="mb-4 text-2xl font-bold text-foreground">{t('profile.personalInformation')}</h2>
                            <div className="grid gap-6 md:grid-cols-2">
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-foreground">{t('profile.lastName')}</label>
                                    <input
                                        type="text"
                                        value={profile.nom || t('profile.notSpecified')}
                                        disabled
                                        className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-foreground">{t('profile.firstName')}</label>
                                    <input
                                        type="text"
                                        value={profile.prenom || t('profile.notSpecified')}
                                        disabled
                                        className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-foreground">{t('profile.birthDate')}</label>
                                    <input
                                        type="text"
                                        value={profile.dateNaissance || t('profile.notSpecified')}
                                        disabled
                                        className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-foreground">{t('profile.educationLevel')}</label>
                                    <input
                                        type="text"
                                        value={profile.niveauEtudes || t('profile.notSpecified')}
                                        disabled
                                        className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-foreground">{t('profile.professionalSituation')}</label>
                                    <input
                                        type="text"
                                        value={profile.situationProfessionnelle || t('profile.notSpecified')}
                                        disabled
                                        className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-foreground">{t('profile.sector')}</label>
                                    <input
                                        type="text"
                                        value={profile.secteur || t('profile.notSpecified')}
                                        disabled
                                        className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-foreground">{t('profile.income')}</label>
                                    <input
                                        type="text"
                                        value={profile.revenu || t('profile.notSpecified')}
                                        disabled
                                        className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-foreground">{t('profile.religion')}</label>
                                    <input
                                        type="text"
                                        value={profile.religion || t('profile.notSpecified')}
                                        disabled
                                        className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-foreground">Origine</label>
                                    <input
                                        type="text"
                                        value={profile.origine || t('profile.notSpecified')}
                                        disabled
                                        className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-foreground">Pays de résidence</label>
                                    <input
                                        type="text"
                                        value={profile.paysResidence || t('profile.notSpecified')}
                                        disabled
                                        className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-foreground">Ville de résidence</label>
                                    <input
                                        type="text"
                                        value={profile.villeResidence || t('profile.notSpecified')}
                                        disabled
                                        className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-foreground">Pays d'origine</label>
                                    <input
                                        type="text"
                                        value={profile.paysOrigine || t('profile.notSpecified')}
                                        disabled
                                        className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-foreground">Ville d'origine</label>
                                    <input
                                        type="text"
                                        value={profile.villeOrigine || t('profile.notSpecified')}
                                        disabled
                                        className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                    />
                                </div>
                                <div className="md:col-span-2">
                                    <label className="mb-1 block text-sm font-medium text-foreground">À propos de moi</label>
                                    <textarea
                                        value={profile.aproposDescription || t('profile.notSpecified')}
                                        disabled
                                        rows={4}
                                        className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Lifestyle Information */}
                    <div className="mb-8">
                        <div className="mb-6 rounded-lg bg-white p-6 shadow-md">
                            <h2 className="mb-4 text-2xl font-bold text-foreground">{t('profile.step2Label')}</h2>
                            <div className="grid gap-6 md:grid-cols-2">
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-foreground">{t('profile.maritalStatus')}</label>
                                    <input
                                        type="text"
                                        value={profile.etatMatrimonial || t('profile.notSpecified')}
                                        disabled
                                        className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-foreground">{t('profile.housing')}</label>
                                    <input
                                        type="text"
                                        value={profile.logement || t('profile.notSpecified')}
                                        disabled
                                        className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-foreground">{t('profile.height')}</label>
                                    <input
                                        type="text"
                                        value={profile.taille ? `${profile.taille} cm` : t('profile.notSpecified')}
                                        disabled
                                        className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-foreground">{t('profile.weight')}</label>
                                    <input
                                        type="text"
                                        value={profile.poids ? `${profile.poids} kg` : t('profile.notSpecified')}
                                        disabled
                                        className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-foreground">{t('profile.healthSituation', { defaultValue: 'Situation de santé' })}</label>
                                    <input
                                        type="text"
                                        value={(() => {
                                            const situationSante = profile.situationSante;
                                            const situations = Array.isArray(situationSante) ? situationSante : (situationSante ? [situationSante] : []);
                                            if (situations.length === 0) return t('profile.notSpecified');
                                            
                                            const translations = {
                                                sante_tres_bonne: t('profile.healthSituationVeryGood', { defaultValue: 'Santé très bonne' }),
                                                maladie_chronique: t('profile.healthSituationChronicDisease', { defaultValue: 'Maladie chronique' }),
                                                personne_handicap: t('profile.healthSituationDisabled', { defaultValue: 'Personne en situation de handicap' }),
                                                non_voyant_malvoyant: t('profile.healthSituationBlindLowVision', { defaultValue: 'Non voyant / Malvoyant' }),
                                                cecite_totale: t('profile.healthSituationTotalBlindness', { defaultValue: 'مكفوف (Cécité totale)' }),
                                                troubles_psychiques: t('profile.healthSituationMentalDisorder', { defaultValue: 'Troubles psychiques' }),
                                                autres: t('profile.healthSituationOther', { defaultValue: 'Autres' }),
                                            };
                                            
                                            return situations.map(s => translations[s] || s).join(', ');
                                        })()}
                                        disabled
                                        className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-foreground">{t('profile.generalHealthStatus')}</label>
                                    <textarea
                                        value={profile.etatSante || t('profile.notSpecified')}
                                        disabled
                                        rows={3}
                                        className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-foreground">{t('profile.smoker')}</label>
                                    <input
                                        type="text"
                                        value={profile.fumeur || t('profile.notSpecified')}
                                        disabled
                                        className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-foreground">{t('profile.drinker')}</label>
                                    <input
                                        type="text"
                                        value={profile.buveur || t('profile.notSpecified')}
                                        disabled
                                        className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-foreground">{t('profile.sport')}</label>
                                    <input
                                        type="text"
                                        value={profile.sport || t('profile.notSpecified')}
                                        disabled
                                        className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-foreground">{t('profile.motorized')}</label>
                                    <input
                                        type="text"
                                        value={profile.motorise || t('profile.notSpecified')}
                                        disabled
                                        className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-foreground">{t('profile.children')}</label>
                                    <input
                                        type="text"
                                        value={profile.hasChildren === true ? `${t('profile.yes')}${profile.childrenCount ? `, ${profile.childrenCount}` : ''}` : (profile.hasChildren === false ? t('profile.no') : t('profile.notSpecified'))}
                                        disabled
                                        className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-foreground">{t('profile.childrenGuardian')}</label>
                                    <input
                                        type="text"
                                        value={profile.childrenGuardian === 'mother' ? t('profile.mother') : profile.childrenGuardian === 'father' ? t('profile.father') : t('profile.notSpecified')}
                                        disabled
                                        className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-foreground">{t('profile.hijabLabel')}</label>
                                    <input
                                        type="text"
                                        value={{
                                            voile: t('profile.hijabVoile'),
                                            non_voile: t('profile.hijabNonVoile'),
                                            niqab: t('profile.hijabNiqab'),
                                            idea_niqab: t('profile.hijabIdeaNiqab'),
                                            idea_hijab: t('profile.hijabIdeaHijab'),
                                        }[profile.hijabChoice] || t('profile.notSpecified')}
                                        disabled
                                        className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                    />
                                </div>
                                <div className="md:col-span-2">
                                    <label className="mb-1 block text-sm font-medium text-foreground">{t('profile.hobbies')}</label>
                                    <input
                                        type="text"
                                        value={profile.loisirs || t('profile.notSpecified')}
                                        disabled
                                        className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Partner Preferences */}
                    <div className="mb-8">
                        <div className="mb-6 rounded-lg bg-white p-6 shadow-md">
                            <h2 className="mb-4 text-2xl font-bold text-foreground">{t('profile.step3Label')}</h2>
                            <div className="grid gap-6 md:grid-cols-2">
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-foreground">{t('profile.minimumAge')} / {t('profile.maximumAge')}</label>
                                    <input
                                        type="text"
                                        value={
                                            profile.ageMinimum && profile.ageMaximum
                                                ? `${profile.ageMinimum} - ${profile.ageMaximum} ${t('profile.years')}`
                                                : profile.ageMinimum && !profile.ageMaximum
                                                    ? `${t('profile.minimumAge')}: ${profile.ageMinimum} ${t('profile.years')}`
                                                    : !profile.ageMinimum && profile.ageMaximum
                                                        ? `${t('profile.maximumAge')}: ${profile.ageMaximum} ${t('profile.years')}`
                                                        : t('profile.notSpecified')
                                        }
                                        disabled
                                        className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-foreground">{t('profile.soughtMaritalStatus')}</label>
                                    <input
                                        type="text"
                                        value={profile.situationMatrimonialeRecherche || t('profile.notSpecified')}
                                        disabled
                                        className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-foreground">{t('profile.soughtCountry')}</label>
                                    <input
                                        type="text"
                                        value={profile.paysRecherche || t('profile.notSpecified')}
                                        disabled
                                        className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-foreground">{t('profile.soughtCities')}</label>
                                    <input
                                        type="text"
                                        value={
                                            profile.villesRecherche && profile.villesRecherche.length > 0
                                                ? (() => {
                                                      const villes =
                                                          typeof profile.villesRecherche === 'string'
                                                              ? JSON.parse(profile.villesRecherche)
                                                              : profile.villesRecherche;
                                                      return Array.isArray(villes) && villes.length > 0 ? villes.join(', ') : t('profile.notSpecified');
                                                  })()
                                                : t('profile.notSpecified')
                                        }
                                        disabled
                                        className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-foreground">{t('profile.soughtEducationLevel')}</label>
                                    <input
                                        type="text"
                                        value={profile.niveauEtudesRecherche || t('profile.notSpecified')}
                                        disabled
                                        className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-foreground">{t('profile.soughtEmploymentStatus')}</label>
                                    <input
                                        type="text"
                                        value={profile.statutEmploiRecherche || t('profile.notSpecified')}
                                        disabled
                                        className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-foreground">{t('profile.minimumIncome')}</label>
                                    <input
                                        type="text"
                                        value={profile.revenuMinimum || t('profile.notSpecified')}
                                        disabled
                                        className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-foreground">{t('profile.soughtReligion')}</label>
                                    <input
                                        type="text"
                                        value={profile.religionRecherche || t('profile.notSpecified')}
                                        disabled
                                        className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                    />
                                </div>
                            </div>
                            <div className="mt-6">
                                <label className="mb-1 block text-sm font-medium text-foreground">Profil recherché (à propos de lui/elle)</label>
                                <textarea
                                    value={profile.profilRechercheDescription || t('profile.notSpecified')}
                                    disabled
                                    rows={4}
                                    className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Profile Status */}
                    <div className="mb-8">
                        <div className="rounded-lg bg-card p-6 shadow-md">
                            <h2 className="mb-4 text-2xl font-bold text-foreground">{t('profile.profileStatus')}</h2>
                            <div className="grid gap-4 md:grid-cols-2">
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-foreground">{t('profile.currentStep')}</label>
                                    <input
                                        type="text"
                                        value={`${profile.currentStep || 1} ${t('profile.of')} 4`}
                                        disabled
                                        className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-foreground">{t('profile.profileCompletedLabel')}</label>
                                    <input
                                        type="text"
                                        value={profile.isCompleted ? t('profile.yes') : t('profile.no')}
                                        disabled
                                        className={`w-full rounded-lg border px-4 py-3 font-medium ${
                                            profile.isCompleted
                                                ? 'border-success bg-success-bg text-success'
                                                : 'border-warning bg-warning-light text-warning-foreground'
                                        }`}
                                    />
                                </div>
                                {profile.isCompleted && profile.completedAt && (
                                    <div className="md:col-span-2">
                                        <label className="mb-1 block text-sm font-medium text-foreground">{t('profile.completedOn')}</label>
                                        <input
                                            type="text"
                                            value={profile.completedAt}
                                            disabled
                                            className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-foreground"
                                        />
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex gap-4 pt-6">
                        <button 
                            onClick={handleEditProfile}
                            disabled={isValidated}
                            className={`rounded-lg px-6 py-2 font-medium text-info-foreground transition-colors ${
                                isValidated 
                                    ? 'bg-gray-400 cursor-not-allowed opacity-50' 
                                    : 'bg-success text-white hover:bg-green-600! hover:text-black! cursor-pointer! hover:opacity-90'
                            }`}
                            title={isValidated ? 'Votre profil a été validé. Seul votre matchmaker peut modifier vos informations.' : ''}
                        >
                            {t('profile.editProfileButton')}
                        </button>
                        <a
                            href="/dashboard"
                            className="rounded-lg border border-gray-300 bg-white px-6 py-2 font-medium text-gray-700 transition-colors hover:bg-gray-50"
                        >
                            {t('profile.backToDashboard')}
                        </a>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}