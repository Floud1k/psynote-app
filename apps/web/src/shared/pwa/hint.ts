import { tx } from '@/shared/i18n';
import { toast } from '@/shared/ui';
import { INSTALL_HELP_EVENT, installMode, promptInstall, takeHint } from './install';

/**
 * One-off hint at a useful moment (after the first booking): the toast's button opens the system
 * install dialog, or the instructions on iOS.
 */
export function suggestInstall(): void {
  if (!takeHint()) return;
  toast(tx('Установите PsyNote на телефон'), {
    description: tx('Расписание будет открываться с экрана «Домой» в один тап.'),
    duration: 12_000,
    action: {
      label: tx('Установить'),
      onClick: () => {
        if (installMode() === 'prompt') void promptInstall();
        else window.dispatchEvent(new Event(INSTALL_HELP_EVENT));
      },
    },
  });
}
