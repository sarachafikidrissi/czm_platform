import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { useForm } from '@inertiajs/react';
import axios from 'axios';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

const CITY_RESULTS_LIMIT = 80;

const GENDER_LABELS = { male: 'Homme', female: 'Femme', other: 'Autre', 'prefer-not-to-say': 'Non précisé' };

const registrationValues = (prospect) => ({
    name: prospect?.name || '',
    email: prospect?.email || '',
    phone: prospect?.phone || '',
    gender: prospect?.gender || '',
    country: prospect?.country || '',
    city: prospect?.city || '',
    maritalStatus: '',
});

const MARITAL_STATUSES = [
    ['celibataire', 'profile.matrimonialSituationSingle'],
    ['divorce', 'profile.matrimonialSituationDivorced'],
    ['veuf', 'profile.matrimonialSituationWidowed'],
];

/** Staff form: correct what the member entered at registration. Saved on its own, whatever the current step. */
export default function RegistrationInfoCard({ prospect, maritalStatus, onMaritalStatusSaved }) {
    const { t } = useTranslation();
    const { showToast } = useToast();
    const { data, setData, post, processing, errors, isDirty, setDefaults, clearErrors } = useForm(registrationValues(prospect));
    const [countries, setCountries] = useState([]);
    const [loadingCountries, setLoadingCountries] = useState(true);

    useEffect(() => {
        let isMounted = true;
        axios
            .get('/locations')
            .then(({ data: payload }) => {
                if (!isMounted) return;
                const list = Array.isArray(payload?.countries) ? payload.countries : [];
                setCountries(
                    list
                        .filter((item) => item?.iso2)
                        .map((item) => ({
                            iso2: item.iso2,
                            iso3: item.iso3,
                            englishName: item.name,
                            frenchName: item.frenchName || item.name,
                            cities: Array.isArray(item.cities) ? item.cities : [],
                        }))
                        .sort((a, b) => a.frenchName.localeCompare(b.frenchName, 'fr')),
                );
            })
            .catch(() => {
                if (isMounted) showToast('Erreur', 'Impossible de charger la liste des pays.', 'error');
            })
            .finally(() => {
                if (isMounted) setLoadingCountries(false);
            });
        return () => {
            isMounted = false;
        };
    }, []);

    // Older accounts may hold a country code or an English name.
    const selectedCountry = useMemo(() => {
        const value = data.country.toLowerCase();
        return countries.find((c) => [c.frenchName, c.englishName, c.iso2, c.iso3].some((v) => v && v.toLowerCase() === value)) ?? null;
    }, [countries, data.country]);

    // A saved value missing from the list stays selectable, so it is never lost by opening the form.
    const countryOptions = useMemo(() => {
        const options = countries.map((c) => ({ value: c.frenchName, label: c.frenchName }));
        return data.country && !selectedCountry ? [{ value: data.country, label: data.country }, ...options] : options;
    }, [countries, data.country, selectedCountry]);

    const cityOptions = useMemo(() => {
        const cities = new Set((selectedCountry?.cities ?? []).filter((city) => typeof city === 'string' && city.trim() !== ''));
        if (data.city) cities.add(data.city);
        return [...cities].sort((a, b) => a.localeCompare(b, 'fr')).map((city) => ({ value: city, label: city }));
    }, [selectedCountry, data.city]);

    const genderOptions = ['male', 'female'].concat(data.gender && !['male', 'female'].includes(data.gender) ? [data.gender] : []);

    // A married man who becomes a woman needs another marital status: a woman's profile is never "married".
    const needsMaritalStatus = data.gender === 'female' && prospect?.gender !== 'female' && maritalStatus === 'marie';

    const submit = (e) => {
        e.preventDefault();
        const savedMaritalStatus = needsMaritalStatus ? data.maritalStatus : null;
        post(`/staff/prospects/${prospect.id}/registration-info`, {
            preserveScroll: true,
            preserveState: true,
            // Only the account is reloaded: the step being filled must not be reset.
            only: ['prospect', 'errors'],
            onSuccess: () => {
                setDefaults();
                clearErrors();
                if (savedMaritalStatus) onMaritalStatusSaved?.(savedMaritalStatus);
                showToast("Informations d'inscription enregistrées", undefined, 'success');
            },
            onError: (formErrors) => {
                showToast('Erreur de sauvegarde', Object.values(formErrors).join(' '), 'error');
            },
        });
    };

    const textField = (field, label, type = 'text') => (
        <div className="grid gap-2">
            <Label htmlFor={`registration-${field}`}>{label}</Label>
            <Input
                id={`registration-${field}`}
                type={type}
                value={data[field]}
                onChange={(e) => setData(field, e.target.value)}
                disabled={processing}
                autoComplete="off"
                aria-invalid={Boolean(errors[field])}
            />
            <InputError message={errors[field]} className="text-xs" />
        </div>
    );

    return (
        <Card>
            <CardHeader>
                <CardTitle>Informations d'inscription</CardTitle>
                <CardDescription>
                    Corrigez ici les informations saisies à l'inscription. Si vous changez l'email, la personne devra se connecter avec le nouvel email.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <form onSubmit={submit} className="space-y-4">
                    <div className="grid gap-4 md:grid-cols-2">
                        {textField('name', 'Identifiant')}
                        <div className="grid gap-2">
                            <Label htmlFor="registration-gender">Sexe</Label>
                            <Select value={data.gender} onValueChange={(value) => setData('gender', value)} disabled={processing}>
                                <SelectTrigger id="registration-gender" aria-invalid={Boolean(errors.gender)}>
                                    <SelectValue placeholder="Choisir le sexe" />
                                </SelectTrigger>
                                <SelectContent>
                                    {genderOptions.map((value) => (
                                        <SelectItem key={value} value={value}>
                                            {GENDER_LABELS[value] ?? value}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={errors.gender} className="text-xs" />
                        </div>
                        {needsMaritalStatus && (
                            <div className="grid gap-2 md:col-span-2">
                                <Label htmlFor="registration-marital-status">État matrimonial *</Label>
                                <Select value={data.maritalStatus} onValueChange={(value) => setData('maritalStatus', value)} disabled={processing}>
                                    <SelectTrigger id="registration-marital-status" aria-invalid={Boolean(errors.maritalStatus)}>
                                        <SelectValue placeholder="Choisir l'état matrimonial" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {MARITAL_STATUSES.map(([value, label]) => (
                                            <SelectItem key={value} value={value}>
                                                {t(label)}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <p className="text-xs text-muted-foreground">Ce profil était « Marié », un choix réservé aux hommes.</p>
                                <InputError message={errors.maritalStatus} className="text-xs" />
                            </div>
                        )}
                        {textField('email', 'Adresse email', 'email')}
                        {textField('phone', 'Numéro de téléphone', 'tel')}
                        <div className="grid gap-2">
                            <Label>Pays</Label>
                            <SearchableSelect
                                options={countryOptions}
                                value={selectedCountry?.frenchName ?? data.country}
                                onValueChange={(value) => setData((prev) => ({ ...prev, country: value, city: '' }))}
                                disabled={processing || loadingCountries}
                                placeholder={loadingCountries ? 'Chargement des pays…' : 'Sélectionnez le pays'}
                                searchPlaceholder="Rechercher un pays"
                                emptyMessage="Aucun pays trouvé"
                                className="w-full"
                            />
                            <InputError message={errors.country} className="text-xs" />
                        </div>
                        <div className="grid gap-2">
                            <Label>Ville</Label>
                            <SearchableSelect
                                options={cityOptions}
                                value={data.city}
                                onValueChange={(value) => setData('city', value)}
                                disabled={processing || loadingCountries || cityOptions.length === 0}
                                maxVisibleOptions={CITY_RESULTS_LIMIT}
                                placeholder={data.country ? 'Sélectionnez la ville' : "Sélectionnez d'abord un pays"}
                                searchPlaceholder="Rechercher une ville"
                                emptyMessage="Aucune ville trouvée"
                                className="w-full"
                            />
                            <InputError message={errors.city} className="text-xs" />
                        </div>
                    </div>
                    <div className="flex justify-end">
                        <Button type="submit" disabled={processing || !isDirty} className="bg-button-primary hover:bg-button-secondary">
                            {processing ? 'Enregistrement...' : "Enregistrer les informations d'inscription"}
                        </Button>
                    </div>
                </form>
            </CardContent>
        </Card>
    );
}
