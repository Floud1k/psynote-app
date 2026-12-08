import type { ReactNode } from 'react';
import { BookOpenText, CalendarHeart, LockKeyhole, Wallet } from 'lucide-react';
import { installRipple } from '@/shared/fx/motion';

installRipple();
import { Logo } from '@/widgets/app-layout/Logo';
import { tx } from '@/shared/i18n';
import { Link } from 'react-router';
import { Copyright } from '@/pages/legal/Copyright';
import { LanguageSelect } from '@/widgets/app-layout/LanguageSelect';

/** Computed while rendering: the language can change on these screens without a reload. */
const features = () => [
  {
    icon: CalendarHeart,
    title: tx('Расписание без хаоса'),
    text: tx('Постоянные клиенты, переносы, отпуска и свободные окна'),
  },
  {
    icon: Wallet,
    title: tx('Деньги под контролем'),
    text: tx('Оплаты, пакеты встреч, траты и налог за пару касаний'),
  },
  {
    icon: BookOpenText,
    title: tx('149 техник под рукой'),
    text: tx('Опишите запрос своими словами — поиск подберёт упражнения'),
  },
  {
    icon: LockKeyhole,
    title: tx('Данные клиентов зашифрованы'),
    text: tx('Заметки, шкалы и дневник хранятся в зашифрованном виде'),
  },
];

/**
 * Frame of the signed-out screens: a brand panel with what the app does (desktop) and the form
 * on a glass card. On phones the panel collapses into a short header above the form.
 */
export function AuthShell({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
}): ReactNode {
  return (
    <div className="bg-field relative isolate min-h-dvh overflow-hidden">
      {/* Soft aurora behind everything */}
      <div aria-hidden className="auth-aurora pointer-events-none absolute inset-0 -z-10" />

      <div className="absolute top-4 right-4 z-20 sm:top-6 sm:right-6">
        <LanguageSelect instant compact />
      </div>

      <div className="relative z-10 mx-auto grid min-h-dvh w-full max-w-6xl items-center gap-10 px-4 py-10 lg:grid-cols-[1.1fr_1fr] lg:gap-16 lg:px-8">
        {/* Brand panel */}
        <section className="hidden flex-col gap-10 lg:flex">
          <Logo size="large" />
          <div className="flex flex-col gap-4">
            <h1 className="text-[2.75rem] leading-[1.08] font-bold tracking-tight text-balance">
              {tx('Блокнот психолога,')}{' '}
              <span className="auth-gradient-text">{tx('который помнит всё')}</span> {tx('за вас')}
            </h1>
            <p className="text-lead text-muted-foreground max-w-md">
              {tx(
                'Клиенты, сессии, оплаты и техники — в одном спокойном месте. На телефоне работает как приложение.',
              )}
            </p>
          </div>
          <ul className="grid max-w-lg gap-3 sm:grid-cols-2">
            {features().map(({ icon: Icon, title: t, text }) => (
              <li
                key={t}
                className="bg-glass rounded-card shadow-glass flex flex-col gap-2 p-4 backdrop-blur-xl"
              >
                <span className="bg-cta/12 text-cta grid size-9 place-items-center rounded-full">
                  <Icon className="size-4.5" aria-hidden />
                </span>
                <span className="text-title font-semibold">{t}</span>
                <span className="text-meta text-muted-foreground">{text}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Form */}
        <section className="mx-auto flex w-full max-w-md flex-col gap-6">
          <div className="flex flex-col items-center gap-3 text-center lg:hidden">
            <Logo size="large" />
            <p className="text-meta text-muted-foreground max-w-xs">
              {tx('Клиенты, сессии, оплаты и техники — в одном месте')}
            </p>
          </div>
          <div className="bg-glass-thick rounded-sheet shadow-glass flex flex-col gap-6 p-6 backdrop-blur-2xl backdrop-saturate-180 sm:p-8">
            <header className="flex flex-col gap-1.5">
              <h2 className="text-[1.75rem] leading-tight font-bold tracking-tight">{title}</h2>
              {description ? <p className="text-meta text-muted-foreground">{description}</p> : null}
            </header>
            {children}
          </div>
          {footer ? <div className="text-meta text-muted-foreground text-center">{footer}</div> : null}
          <p className="text-caption text-muted-foreground text-center">
            <Copyright />
            {' · '}
            <Link to="/privacy" className="hover:text-ink">
              {tx('Политика конфиденциальности')}
            </Link>
            {' · '}
            <Link to="/terms" className="hover:text-ink">
              {tx('Условия использования')}
            </Link>
            {' · '}
            <Link to="/pricing" className="hover:text-ink">
              {tx('Тарифы')}
            </Link>
            {' · '}
            <Link to="/refund" className="hover:text-ink">
              {tx('Отмена и возврат средств')}
            </Link>
          </p>
        </section>
      </div>
    </div>
  );
}
