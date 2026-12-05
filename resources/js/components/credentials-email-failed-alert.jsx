import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertTriangle } from 'lucide-react';

/** Shown when the login credentials email could not be sent (prospect creation or "Renvoyer les identifiants"). */
export default function CredentialsEmailFailedAlert({ message, onClose }) {
    return (
        <Dialog open={Boolean(message)} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="sm:max-w-[480px]">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <AlertTriangle className="h-5 w-5 text-rose-700" aria-hidden />
                        Email non envoyé
                    </DialogTitle>
                    <DialogDescription className="break-words">{message}</DialogDescription>
                </DialogHeader>
                <DialogFooter>
                    <Button type="button" variant="outline" onClick={onClose}>
                        Fermer
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
