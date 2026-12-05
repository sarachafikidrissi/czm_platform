import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Mail } from 'lucide-react';

/** Confirmation before emailing a member's login credentials again (same look as the password dialog). */
export default function ResendCredentialsDialog({ open, onOpenChange, email, sending, onConfirm }) {
    return (
        <Dialog open={open} onOpenChange={(value) => !sending && onOpenChange(value)}>
            <DialogContent className="w-[95vw] rounded-2xl border border-slate-200/70 bg-white p-5 shadow-2xl sm:w-full sm:max-w-md sm:p-6">
                <DialogHeader>
                    <DialogTitle className="text-lg font-semibold text-slate-900">Renvoyer les identifiants</DialogTitle>
                    <DialogDescription className="text-sm text-slate-500">
                        Les identifiants de connexion (email et mot de passe) seront envoyés par email à{' '}
                        <span className="font-semibold break-all text-slate-700">{email || 'cette adresse'}</span>. Vérifiez que l'adresse est
                        correcte avant d'envoyer.
                    </DialogDescription>
                    <p className="text-sm text-slate-500">
                        Si le mot de passe enregistré n'est plus valable (compte créé par le membre lui-même, ou mot de passe modifié depuis), un
                        nouveau mot de passe sera généré et remplacera l'actuel.
                    </p>
                </DialogHeader>
                <DialogFooter className="flex justify-end gap-2">
                    <Button variant="outline" onClick={() => onOpenChange(false)} disabled={sending} className="rounded-xl">
                        Annuler
                    </Button>
                    <Button onClick={onConfirm} disabled={sending} className="rounded-xl bg-rose-700 text-white hover:bg-rose-800">
                        <Mail className="mr-2 h-4 w-4" aria-hidden />
                        {sending ? 'Envoi...' : 'Envoyer'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
