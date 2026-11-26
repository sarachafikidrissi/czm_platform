import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { router } from '@inertiajs/react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

/**
 * Asks whether to open this person's profile in the current tab or in a new one. Closed when `user` is null.
 * `returnFocusRef`: element that gets the keyboard focus back when the dialog closes.
 */
export function OpenProfileDialog({ user, onClose, returnFocusRef }) {
    const { t } = useTranslation();
    if (!user) return null;

    const href = `/profile/${user.username || user.id}`;

    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            {/* Above the app's own modals (objectives details use z-100). */}
            <DialogContent
                className="z-[110] sm:max-w-md"
                onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    returnFocusRef?.current?.focus();
                }}
            >
                <DialogHeader>
                    <DialogTitle className="break-words text-[#890505]">{t('profileLink.title', { name: user.name || user.username })}</DialogTitle>
                    <DialogDescription>{t('profileLink.description')}</DialogDescription>
                </DialogHeader>
                <DialogFooter className="gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        className="border-[#890505]/30 text-[#890505] hover:bg-[#890505]/5 hover:text-[#890505]"
                        onClick={() => {
                            onClose();
                            router.visit(href);
                        }}
                    >
                        {t('profileLink.sameTab')}
                    </Button>
                    <Button
                        type="button"
                        className="bg-[#890505] text-white hover:bg-[#6d0404]"
                        onClick={() => {
                            onClose();
                            window.open(href, '_blank', 'noopener,noreferrer');
                        }}
                    >
                        {t('profileLink.newTab')}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

/**
 * Name of a person, never cut, with their @username under it. Clicking asks where to open the profile.
 * Safe inside clickable rows and cards: its clicks never reach them. Ctrl / cmd / middle click keep the
 * browser's behaviour. `children` replaces the name (e.g. a whole card). `inTable` keeps a readable column:
 * as wide as the name, up to 10rem, instead of its longest word.
 */
export default function ProfileLink({
    user,
    className,
    nameClassName,
    usernameClassName,
    linkClassName,
    showUsername = true,
    inTable = false,
    fallback = '—',
    children,
}) {
    const [open, setOpen] = useState(false);
    const linkRef = useRef(null);

    if (!user?.name && !user?.username) return <span className={className}>{fallback}</span>;

    const identifier = user.username || user.id;
    const content = children ?? (
        <>
            <span className={cn('block break-words', identifier && 'group-hover/profile-link:underline', nameClassName)}>
                {user.name || user.username}
            </span>
            {showUsername && user.username && (
                <span className={cn('block text-xs font-normal break-words text-muted-foreground', usernameClassName)}>@{user.username}</span>
            )}
        </>
    );
    const wrapperClassName = cn('inline-block min-w-0 align-top', inTable ? 'w-max max-w-40' : 'max-w-full', className);

    if (!identifier) return <span className={wrapperClassName}>{content}</span>;

    const handleClick = (event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
        event.preventDefault();
        setOpen(true);
    };

    return (
        // React events bubble out of the dialog too: none of them may trigger the row / card around the name.
        <span className={wrapperClassName} onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
            <a
                ref={linkRef}
                href={`/profile/${identifier}`}
                onClick={handleClick}
                aria-haspopup="dialog"
                className={cn('group/profile-link block cursor-pointer text-start', linkClassName)}
            >
                {content}
            </a>
            <OpenProfileDialog user={open ? user : null} onClose={() => setOpen(false)} returnFocusRef={linkRef} />
        </span>
    );
}
