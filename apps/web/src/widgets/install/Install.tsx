import { useEffect, useState, type ReactNode } from 'react';
import { Download, Share, SquarePlus, Smartphone, X } from 'lucide-react';
import { tx } from '@/shared/i18n';
import {
  dismissBanner,
  INSTALL_HELP_EVENT,
  promptInstall,
  useBannerAllowed,
  useInstallMode,
} from '@/shared/pwa/install';
import { Button, Dialog, DialogContent, DialogHeader, DialogTitle, cn, toast } from '@/shared/ui';

/** "Install" for Chromium (system dialog) and iOS (step-by-step instructions); nothing elsewhere. */
export function useInstall(): { available: boolean; ios: boolean; install: () => void; dialog: ReactNode } {
  const mode = useInstallMode();
  const [open, setOpen] = useState(false);
  const install = () => {
    if (mode === 'ios') setOpen(true);
    else if (mode === 'prompt')
      void promptInstall().then((ok) => ok && toast.success(tx('Готово! PsyNote появится на экране «Домой».')));
  };
  return {
    available: mode === 'prompt' || mode === 'ios',
    ios: mode === 'ios',
    install,
    dialog: <IosInstallDialog open={open} onOpenChange={setOpen} />,
  };
}

function IosInstallDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }): ReactNode {
  const steps = [
    { icon: Share, text: tx('Нажмите «Поделиться» внизу экрана Safari (в Chrome — вверху справа).') },
    { icon: SquarePlus, text: tx('Прокрутите список и выберите «На экран «Домой»».') },
    { icon: Smartphone, text: tx('Нажмите «Добавить». PsyNote откроется как приложение — без адресной строки.') },
  ];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{tx('Установите PsyNote на iPhone')}</DialogTitle>
        </DialogHeader>
        <ol className="flex flex-col gap-3">
          {steps.map(({ icon: Icon, text }, i) => (
            <li key={i} className="flex items-start gap-3">
              <span className="bg-cta/12 text-cta grid size-9 shrink-0 place-items-center rounded-full">
                <Icon className="size-4.5" aria-hidden />
              </span>
              <span className="text-body pt-1.5">
                <b className="font-semibold">{i + 1}.</b> {text}
              </span>
            </li>
          ))}
        </ol>
        <Button className="mt-2 w-full" onClick={() => onOpenChange(false)}>
          {tx('Понятно')}
        </Button>
      </DialogContent>
    </Dialog>
  );
}

const pitch = () => tx('Открывается с экрана «Домой» в один тап, на весь экран, без адресной строки.');

/** Home-screen banner: comes back a week after closing, gives up after the third time. */
export function InstallBanner({ className }: { className?: string }): ReactNode {
  const { available, ios, install, dialog } = useInstall();
  const allowed = useBannerAllowed();
  if (!available || !allowed) return dialog;
  return (
    <div
      role="status"
      className={cn(
        'bg-paper rounded-card shadow-paper flex flex-col gap-3 p-3 pl-4 sm:flex-row sm:items-center',
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
        <span className="bg-cta text-on-cta grid size-10 shrink-0 place-items-center rounded-xl">
          <Download className="size-5" aria-hidden />
        </span>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="text-control font-semibold">{tx('Установите PsyNote как приложение')}</span>
          <span className="text-meta text-muted-foreground">{pitch()}</span>
        </div>
        <Button
          size="icon-sm"
          variant="ghost"
          className="sm:order-last"
          aria-label={tx('Не сейчас')}
          onClick={() => dismissBanner()}
        >
          <X className="size-4" />
        </Button>
      </div>
      <Button size="sm" className="w-full sm:w-auto" onClick={install}>
        {ios ? tx('Как установить') : tx('Установить')}
      </Button>
      {dialog}
    </div>
  );
}

/** Onboarding / settings card: always shown while the app can be installed. */
export function InstallCard({ className }: { className?: string }): ReactNode {
  const { available, ios, install, dialog } = useInstall();
  if (!available) return null;
  return (
    <div className={cn('bg-paper-sunk rounded-well flex items-center gap-3 p-3', className)}>
      <span className="bg-cta text-on-cta grid size-9 shrink-0 place-items-center rounded-full">
        <Download className="size-4" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-control font-semibold">{tx('Поставьте PsyNote на экран')}</span>
        <span className="text-meta text-muted-foreground">{pitch()}</span>
      </span>
      <Button size="sm" variant="secondary" onClick={install}>
        {ios ? tx('Как установить') : tx('Установить')}
      </Button>
      {dialog}
    </div>
  );
}

/** Menu row ("Ещё" sheet): same look as the other rows. */
export function InstallMenuItem({ className }: { className: string }): ReactNode {
  const { available, install, dialog } = useInstall();
  if (!available) return null;
  return (
    <>
      <button type="button" className={className} onClick={install}>
        <Download className="text-cta size-5" aria-hidden /> {tx('Установить приложение')}
      </button>
      {dialog}
    </>
  );
}

/** Mounted once in the layout: the iOS instructions opened from the one-off hint toast. */
export function InstallHelpHost(): ReactNode {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(INSTALL_HELP_EVENT, show);
    return () => window.removeEventListener(INSTALL_HELP_EVENT, show);
  }, []);
  return <IosInstallDialog open={open} onOpenChange={setOpen} />;
}
