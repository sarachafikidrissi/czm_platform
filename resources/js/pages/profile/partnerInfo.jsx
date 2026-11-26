import { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import { SearchableMultiSelect } from '@/components/ui/searchable-multi-select';

function PartnerInfo({ formData, setFormData, gender }) {
    const { t } = useTranslation();
    const [countries, setCountries] = useState([]);
    const [countryCodeToCities, setCountryCodeToCities] = useState({});
    const [selectedCountryCodes, setSelectedCountryCodes] = useState([]);
    const [loadingCountries, setLoadingCountries] = useState(false);
    const [loadingCities, setLoadingCities] = useState(false);
    const [errorCountries, setErrorCountries] = useState('');

    const soughtSituations = Array.isArray(formData.situationMatrimonialeRecherche)
        ? formData.situationMatrimonialeRecherche
        : formData.situationMatrimonialeRecherche
          ? [formData.situationMatrimonialeRecherche]
          : [];
    // A man looks for a woman, and a woman's profile is never "married": the choice is not offered.
    const situationOptions = ['celibataire', 'marie', 'divorce', 'veuf'].filter((option) => option !== 'marie' || gender !== 'male');
    const hasUnofferedMarried = gender === 'male' && soughtSituations.includes('marie');
    useEffect(() => {
        if (!hasUnofferedMarried) return;
        setFormData((prev) => ({
            ...prev,
            situationMatrimonialeRecherche: [].concat(prev.situationMatrimonialeRecherche || []).filter((option) => option !== 'marie'),
        }));
    }, [hasUnofferedMarried, setFormData]);
    const showsChildrenPreference = soughtSituations.some((option) => option === 'divorce' || option === 'veuf');

    // Initialize selected countries from formData
    useEffect(() => {
        if (countries.length > 0 && formData.paysRecherche && selectedCountryCodes.length === 0) {
            // If paysRecherche is a string (old format), convert to array
            const paysArray = Array.isArray(formData.paysRecherche) 
                ? formData.paysRecherche 
                : [formData.paysRecherche];
            
            // Map country names/codes to ISO codes
            const codes = paysArray
                .map(pays => {
                    const country = countries.find(c => 
                        c.frenchName.toLowerCase() === pays.toLowerCase() || 
                        c.iso2.toLowerCase() === pays.toLowerCase() ||
                        c.iso3.toLowerCase() === pays.toLowerCase()
                    );
                    return country?.iso2;
                })
                .filter(Boolean);
            
            if (codes.length > 0) {
                setSelectedCountryCodes(codes);
            }
        }
    }, [countries, formData.paysRecherche]);

    // Fetch countries and cities from API
    useEffect(() => {
        let isMounted = true;
        const fetchCountries = async () => {
            try {
                setLoadingCountries(true);
                setErrorCountries('');
                const response = await axios.get('/locations');
                if (!isMounted) return;
                
                const countriesData = Array.isArray(response.data?.countries) ? response.data.countries : [];
                
                // Map: keep iso2 and cities; use existing frenchName from JSON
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
                if (!isMounted) return;
                setErrorCountries('Impossible de charger la liste des pays.');
            } finally {
                if (isMounted) setLoadingCountries(false);
            }
        };
        fetchCountries();
        return () => {
            isMounted = false;
        };
    }, []);

    // Fetch cities for selected countries
    useEffect(() => {
        if (selectedCountryCodes.length === 0) return;
        
        const fetchCitiesForCountries = async () => {
            setLoadingCities(true);
            try {
                // Cities are already included in the initial API response
                // But we can fetch additional cities if needed using the cities endpoint
                // For now, we'll use the cities from the initial response
                setLoadingCities(false);
            } catch (err) {
                setLoadingCities(false);
            }
        };

        fetchCitiesForCountries();
    }, [selectedCountryCodes]);

    // Prepare countries options for SearchableMultiSelect
    const countryOptions = useMemo(() => {
        return countries.map((country) => ({
            value: country.iso2,
            label: country.frenchName,
        }));
    }, [countries]);

    // Get available cities for selected countries
    const availableCities = useMemo(() => {
        if (selectedCountryCodes.length === 0) return [];
        
        const allCities = new Set();
        selectedCountryCodes.forEach((code) => {
            const cities = countryCodeToCities[code] || [];
            cities.forEach((city) => allCities.add(city));
        });
        
        const options = Array.from(allCities).sort().map((city) => ({
            value: city,
            label: city,
        }));
        return options;
    }, [selectedCountryCodes, countryCodeToCities]);

    // Handle country selection
    const handleCountryChange = (selectedCodes) => {
        setSelectedCountryCodes(selectedCodes);
        
        // Update formData with country names
        const selectedCountries = selectedCodes.map((code) => {
            const country = countries.find((c) => c.iso2 === code);
            return country ? country.frenchName : code;
        });
        
        setFormData((prev) => ({
            ...prev,
            paysRecherche: selectedCountries,
        }));

        // Clear cities if no countries selected or if selected countries changed significantly
        if (selectedCodes.length === 0) {
            setFormData((prev) => ({
                ...prev,
                villesRecherche: [],
            }));
        } else {
            // Filter out cities that are not in the selected countries
            const currentVilles = Array.isArray(formData.villesRecherche) ? formData.villesRecherche : [];
            const validCities = availableCities.map((c) => c.value);
            const filteredVilles = currentVilles.filter((ville) => validCities.includes(ville));
            
            if (filteredVilles.length !== currentVilles.length) {
                setFormData((prev) => ({
                    ...prev,
                    villesRecherche: filteredVilles,
                }));
            }
        }
    };
    const handleInputChange = (e) => {
        const { name, value, type, checked } = e.target;

        if (type === 'checkbox') {
            // For checkbox arrays (like villes)
            if (Array.isArray(formData[name])) {
                setFormData((prev) => ({
                    ...prev,
                    [name]: checked ? [...prev[name], value] : prev[name].filter((v) => v !== value),
                }));
            } else {
                // For single checkboxes
                setFormData((prev) => ({
                    ...prev,
                    [name]: checked,
                }));
            }
        } else {
            setFormData((prev) => ({
                ...prev,
                [name]: value,
            }));
        }        
    };

    // Safe handling for villes array - ensure it's always an array
    const safeVilles = Array.isArray(formData.villesRecherche) ? formData.villesRecherche : [];

    const handleVilleChange = (e) => {
        const { value, checked } = e.target;
        setFormData((prev) => {
            const currentVilles = Array.isArray(prev.villesRecherche) ? prev.villesRecherche : [];
            return {
                ...prev,
                villesRecherche: checked 
                    ? [...currentVilles, value] 
                    : currentVilles.filter((v) => v !== value),
            };
        });
    };

    return (
        <div>
            {/* Form Content */}
            {/* Step Title */}
            <div className="mb-8">
                <h2 className="mb-2 text-2xl font-bold text-gray-900">Ce que vous recherchez chez l'autre</h2>
                <p className="text-2xl font-bold text-gray-900 mb-1" dir="rtl">ما تبحث عنه في الآخر</p>
                <p className="text-gray-600">
                    Chacun·e a une vision unique du bonheur à deux. Aidez-nous à vous proposer des profils qui vous correspondent vraiment.
                </p>
            </div>

            {/* Form Fields */}
            <div className="space-y-6">
                {/* Header */}
                <div className="mb-6 text-center">
                    <h1 className="mb-2 text-3xl font-bold text-gray-900">Profil recherché</h1>
                    <p className="text-sm text-muted-foreground">« * » indique les champs nécessaires</p>
                </div>

                {/* Information Box */}
                <div className="mb-6 rounded-lg border border-blue-200 bg-blue-50 p-4">
                    <ul className="space-y-2 text-sm text-info">
                        <li>• Les critères pour le profil recherché, sont à valider avec votre matchmaker.</li>
                        <li>• Une fois acceptés, ces critères ne peuvent être modifiés qu'avec l'accord de votre matchmaker.</li>
                    </ul>
                </div>

                {/* Question Section */}
                <div className="mb-6">
                    <h2 className="mb-2 text-lg font-semibold text-gray-900">
                        Quelles sont les caractéristiques personnels et professionnels que vous recherchez dans votre futur conjoint?
                    </h2>
                    <p className="mb-4 text-right text-lg font-semibold text-gray-900">
                        ما هي السمات الشخصية والمهنية التي تبحث عنها في زوجك المستقبلي؟
                    </p>
                </div>

                {/* Age Minimum and Maximum */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div>
                        <label htmlFor="ageMinimum" className="mb-1 block text-sm font-medium text-gray-700">
                            {t('profile.minimumAge')} *
                        </label>
                        <p className="text-sm font-medium text-gray-700 mb-1" dir="rtl">الحد الأدنى للعمر</p>
                        <select
                            id="ageMinimum"
                            name="ageMinimum"
                            value={formData.ageMinimum || ''}
                            onChange={handleInputChange}
                            className="w-full rounded-lg border border-border px-4 py-3 transition-colors focus:border-info focus:ring-2 focus:ring-info"
                        >
                            <option value="">Select an Option</option>
                            {Array.from({ length: 100 - 18 + 1 }, (_, i) => 18 + i).map((age) => (
                                <option key={age} value={age}>
                                    {age} {t('profile.years')}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label htmlFor="ageMaximum" className="mb-1 block text-sm font-medium text-gray-700">
                            {t('profile.maximumAge')} *
                        </label>
                        <p className="text-sm font-medium text-gray-700 mb-1" dir="rtl">الحد الأقصى للعمر</p>
                        <select
                            id="ageMaximum"
                            name="ageMaximum"
                            value={formData.ageMaximum || ''}
                            onChange={handleInputChange}
                            className={`w-full rounded-lg border px-4 py-3 transition-colors focus:ring-2 ${
                                formData.ageMinimum && formData.ageMaximum && parseInt(formData.ageMaximum) <= parseInt(formData.ageMinimum)
                                    ? 'border-red-500 focus:border-red-500 focus:ring-red-500'
                                    : 'border-border focus:border-info focus:ring-info'
                            }`}
                        >
                            <option value="">Select an Option</option>
                            {Array.from({ length: 100 - 18 + 1 }, (_, i) => 18 + i).map((age) => (
                                <option 
                                    key={age} 
                                    value={age}
                                    disabled={formData.ageMinimum && parseInt(age) < parseInt(formData.ageMinimum)}
                                >
                                    {age} {t('profile.years')}
                                </option>
                            ))}
                        </select>
                        {formData.ageMinimum && formData.ageMaximum && parseInt(formData.ageMaximum) <= parseInt(formData.ageMinimum) && (
                            <p className="mt-1 text-xs text-red-500">
                                {t('profile.maximumAgeMustBeGreater', { defaultValue: 'L\'âge maximum doit être supérieur à l\'âge minimum' })}
                            </p>
                        )}
                    </div>
                </div>

                {/* Situation Matrimoniale - Multiple selection */}
                <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">{t('profile.soughtMatrimonialSituation')} *</label>
                    <div className="flex flex-wrap gap-6">
                        {situationOptions.map((option) => {
                            const currentValue = Array.isArray(formData.situationMatrimonialeRecherche) 
                                ? formData.situationMatrimonialeRecherche 
                                : (formData.situationMatrimonialeRecherche ? [formData.situationMatrimonialeRecherche] : []);
                            return (
                                <label key={option} className="inline-flex items-center">
                                    <input
                                        type="checkbox"
                                        name="situationMatrimonialeRecherche"
                                        value={option}
                                        checked={currentValue.includes(option)}
                                        onChange={(e) => {
                                            const current = Array.isArray(formData.situationMatrimonialeRecherche) 
                                                ? formData.situationMatrimonialeRecherche 
                                                : (formData.situationMatrimonialeRecherche ? [formData.situationMatrimonialeRecherche] : []);
                                            const newValue = e.target.checked
                                                ? [...current, option]
                                                : current.filter((v) => v !== option);
                                            const stillNeedsChildrenPreference = newValue.includes('divorce') || newValue.includes('veuf');
                                            setFormData((prev) => ({
                                                ...prev,
                                                situationMatrimonialeRecherche: newValue,
                                                rechercheEnfants: stillNeedsChildrenPreference ? prev.rechercheEnfants : '',
                                            }));
                                        }}
                                        className="text-info focus:ring-info"
                                    />
                                    <span className="ml-2 text-sm text-foreground">
                                        {option === 'celibataire' ? t('profile.matrimonialSituationSingle') : option === 'marie' ? t('profile.matrimonialSituationMarried') : option === 'divorce' ? t('profile.matrimonialSituationDivorced') : t('profile.matrimonialSituationWidowed')}
                                    </span>
                                </label>
                            );
                        })}
                    </div>
                </div>

                {showsChildrenPreference && (
                    <div>
                        <label className="mb-2 block text-sm font-medium text-gray-700">Avec ou sans enfants ? *</label>
                        <p className="mb-1 text-sm font-medium text-gray-700" dir="rtl">مع أطفال أو بدون أطفال؟</p>
                        <div className="flex flex-wrap gap-6">
                            <label className="inline-flex items-center">
                                <input
                                    type="radio"
                                    name="rechercheEnfants"
                                    value="with"
                                    checked={formData.rechercheEnfants === 'with'}
                                    onChange={() => setFormData((prev) => ({ ...prev, rechercheEnfants: 'with' }))}
                                    className="text-info focus:ring-info"
                                />
                                <span className="ml-2 text-sm text-foreground">Avec enfants</span>
                            </label>
                            <label className="inline-flex items-center">
                                <input
                                    type="radio"
                                    name="rechercheEnfants"
                                    value="without"
                                    checked={formData.rechercheEnfants === 'without'}
                                    onChange={() => setFormData((prev) => ({ ...prev, rechercheEnfants: 'without' }))}
                                    className="text-info focus:ring-info"
                                />
                                <span className="ml-2 text-sm text-foreground">Sans enfants</span>
                            </label>
                        </div>
                    </div>
                )}

                {/* Pays - Searchable Multi-Select */}
                <div>
                    <label htmlFor="paysRecherche" className="mb-1 block text-sm font-medium text-gray-700">
                        Pays profil recherché *
                    </label>
                    <p className="text-sm font-medium text-gray-700 mb-1" dir="rtl">بلدان الملف الشخصي المطلوب</p>
                    {loadingCountries ? (
                        <div className="rounded-lg border border-gray-300 px-4 py-3 text-sm text-gray-500">
                            Chargement des pays...
                        </div>
                    ) : (
                        <SearchableMultiSelect
                            options={countryOptions}
                            selectedValues={selectedCountryCodes}
                            onSelectionChange={handleCountryChange}
                            placeholder="Sélectionnez les pays"
                            searchPlaceholder="Search for Location"
                            emptyMessage="Aucun pays trouvé"
                        />
                    )}
                    {errorCountries && <p className="mt-1 text-xs text-red-500">{errorCountries}</p>}
                </div>

                {/* Villes - Searchable Multi-Select */}
                <div>
                    <label htmlFor="villesRecherche" className="mb-1 block text-sm font-medium text-gray-700">
                        Villes Profil recherché
                    </label>
                    <p className="text-sm font-medium text-gray-700 mb-1" dir="rtl">مدن الملف الشخصي المطلوب</p>
                    {selectedCountryCodes.length === 0 ? (
                        <div className="rounded-lg border border-gray-300 px-4 py-3 text-sm text-gray-400">
                            Veuillez d'abord sélectionner au moins un pays
                        </div>
                    ) : loadingCities ? (
                        <div className="rounded-lg border border-gray-300 px-4 py-3 text-sm text-gray-500">
                            Chargement des villes...
                        </div>
                    ) : (
                        <SearchableMultiSelect
                            options={availableCities}
                            selectedValues={safeVilles}
                            onSelectionChange={(values) => {
                                setFormData((prev) => ({
                                    ...prev,
                                    villesRecherche: values,
                                }));
                            }}
                            placeholder="Sélectionnez les villes"
                            searchPlaceholder="Search for Location"
                            emptyMessage="Aucune ville trouvée"
                            maxVisibleOptions={80}
                        />
                    )}
                </div>

                {/* Niveau d'études */}
                <div>
                    <label htmlFor="niveauEtudesRecherche" className="mb-1 block text-sm font-medium text-gray-700">
                        Son niveau d'études *
                    </label>
                    <p className="text-sm font-medium text-gray-700 mb-1" dir="rtl">مستواه التعليمي</p>
                    <select
                        id="niveauEtudesRecherche"
                        name="niveauEtudesRecherche"
                        value={formData.niveauEtudesRecherche || ''}
                        onChange={handleInputChange}
                        className="w-full rounded-lg border border-border px-4 py-3 transition-colors focus:border-info focus:ring-2 focus:ring-info"
                    >
                        <option value="">Select an Option</option>
                        <option value="moins-bac">Moins Bac</option>
                        <option value="bac">Bac</option>
                        <option value="bac+2">Bac +2</option>
                        <option value="bac+3-4">Bac +3/4</option>
                        <option value="bac+5-master">Bac +5/Master</option>
                        <option value="bac+8-doctorat">Bac +8/Doctorat</option>
                        <option value="peu-importe">Peu importe</option>
                    </select>
                </div>

                {/* Statut emploi */}
                <div>
                    <label htmlFor="statutEmploiRecherche" className="mb-1 block text-sm font-medium text-gray-700">
                        Son statut emploi *
                    </label>
                    <p className="text-sm font-medium text-gray-700 mb-1" dir="rtl">حالته الوظيفية</p>
                    <select
                        id="statutEmploiRecherche"
                        name="statutEmploiRecherche"
                        value={formData.statutEmploiRecherche || ''}
                        onChange={handleInputChange}
                        className="w-full rounded-lg border border-border px-4 py-3 transition-colors focus:border-info focus:ring-2 focus:ring-info"
                    >
                        <option value="">Select an Option</option>
                        <option value="etudiant">Étudiant</option>
                        <option value="emploi-salarie">Emploi salarié</option>
                        <option value="propre-patron">Propre patron</option>
                        <option value="sans-emploi">Sans emploi</option>
                        <option value="retraite">Retraité</option>
                        <option value="peu-importe">Peu importe</option>
                    </select>
                </div>

                {/* Additional Criteria */}
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                    {/* Revenu minimum */}
                    <div>
                        <label htmlFor="revenuMinimum" className="mb-1 block text-sm font-medium text-gray-700">
                            Revenu minimum souhaité
                        </label>
                        <p className="text-sm font-medium text-gray-700 mb-1" dir="rtl">الحد الأدنى للدخل المطلوب</p>
                        <select
                            id="revenuMinimum"
                            name="revenuMinimum"
                            value={formData.revenuMinimum || ''}
                            onChange={handleInputChange}
                            className="w-full rounded-lg border border-border px-4 py-3 transition-colors focus:border-info focus:ring-2 focus:ring-info"
                        >
                            <option value="">Sélectionnez</option>
                            <option value="0-2500">0-2500 MAD</option>
                            <option value="2500-5000">2500-5000 MAD</option>
                            <option value="5000-10000">5000-10000 MAD</option>
                            <option value="10000-20000">10000-20000 MAD</option>
                            <option value="20000-50000">20000-50000 MAD</option>
                            <option value="50000+">+50000 MAD</option>
                            <option value="peu-importe">Peu importe</option>
                        </select>
                    </div>

                    {/* Religion */}
                    <div>
                        <label htmlFor="religionRecherche" className="mb-1 block text-sm font-medium text-gray-700">
                            Religion
                        </label>
                        <p className="text-sm font-medium text-gray-700 mb-1" dir="rtl">الدين</p>
                        <select
                            id="religionRecherche"
                            name="religionRecherche"
                            value={formData.religionRecherche || ''}
                            onChange={handleInputChange}
                            className="w-full rounded-lg border border-border px-4 py-3 transition-colors focus:border-info focus:ring-2 focus:ring-info"
                        >
                            <option value="">Sélectionnez</option>
                            <option value="pratiquant">Pratiquant(e)</option>
                            <option value="non-pratiquant">Non pratiquant(e)</option>
                            <option value="peu-importe">Peu importe</option>
                        </select>
                    </div>
                </div>

                {/* Description field - Profil recherché (à propos de lui) */}
                <div>
                    <label htmlFor="profilRechercheDescription" className="mb-1 block text-sm font-medium text-gray-700">
                        {t('profile.soughtProfileDescription', { defaultValue: 'Profil recherché (à propos de lui)' })}
                    </label>
                    <p className="text-sm font-medium text-gray-700 mb-1" dir="rtl">الملف الشخصي المطلوب (عنه)</p>
                    <textarea
                        id="profilRechercheDescription"
                        name="profilRechercheDescription"
                        value={formData.profilRechercheDescription || ''}
                        onChange={handleInputChange}
                        placeholder={t('profile.soughtProfileDescriptionPlaceholder', { defaultValue: 'Décrivez le profil que vous recherchez...' })}
                        rows={5}
                        className="w-full rounded-lg border border-border px-4 py-3 transition-colors focus:border-info focus:ring-2 focus:ring-info"
                    />
                    <p className="mt-1 text-xs text-gray-500">{t('profile.soughtProfileDescriptionHelp', { defaultValue: 'Optionnel - Décrivez les caractéristiques et qualités que vous recherchez chez votre futur conjoint' })}</p>
                </div>
            </div>
        </div>
    );
}

export default PartnerInfo;