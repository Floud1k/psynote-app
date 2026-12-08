import { useEffect, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { ArrowLeft, Check } from 'lucide-react';
import { PRICING } from '@psynote/contracts';
import { Logo } from '@/widgets/app-layout/Logo';
import { LanguageSelect } from '@/widgets/app-layout/LanguageSelect';
import { useAuth } from '@/shared/auth/AuthContext';
import { currentLocale, tx } from '@/shared/i18n';
import { plural } from '@/shared/lib/plural';
import { cn } from '@/shared/ui';
import { legalTexts } from './content';
import { Copyright } from './Copyright';

/** 1500 → "15 €" / "€15" depending on the UI language. */
export function euro(minor: number): string {
  return new Intl.NumberFormat(currentLocale(), {
    style: 'currency',
    currency: PRICING.currency,
    maximumFractionDigits: minor % 100 ? 2 : 0,
  }).format(minor / 100);
}

/** Everything is included in both plans: the list is the same for the trial and the subscription. */
const features = () => [
  tx('Клиенты, цели, заметки и шкалы GAD-7 / PHQ-9'),
  tx('Расписание, постоянные клиенты, переносы и отпуска'),
  tx('Оплаты, пакеты встреч, траты и налог'),
  tx('Дневник, супервизии и кризисный план'),
  tx('149 техник с умным поиском'),
  tx('Шифрование данных клиентов и экспорт в любой момент'),
];

/** Public pricing page: the paid trial and the monthly plan, with the billing terms in plain words. */
export function PricingPage(): ReactNode {
  const texts = legalTexts();
  const { status } = useAuth();
  const navigate = useNavigate();
  const days = PRICING.trialDays;
  const daysLabel = `${days} ${plural(days, ['день', 'дня', 'дней'])}`;

  useEffect(() => {
    document.title = `${tx('Тарифы')} — PsyNote`;
  }, []);

  const plans = [
    {
      name: tx('Пробный период'),
      price: euro(PRICING.trialPriceMinor),
      per: tx('за {{v0}}', { v0: daysLabel }),
      note: tx('Полный доступ ко всем функциям. Отмените до конца пробного периода — и больше ничего не спишется.'),
      highlight: false,
    },
    {
      name: tx('Подписка'),
      price: euro(PRICING.monthlyPriceMinor),
      per: tx('в месяц'),
      note: tx('Продлевается автоматически каждый месяц. Отменить можно в любой момент.'),
      highlight: true,
    },
  ];

  const facts = [
    tx('Цены указаны в евро и включают НДС.'),
    tx('После пробного периода подписка продлевается за {{v0}} в месяц, если вы её не отменили.', {
      v0: euro(PRICING.monthlyPriceMinor),
    }),
    tx('После отмены доступ сохраняется до конца оплаченного периода.'),
    tx('Когда подписка закончится, данные не удаляются: доступен просмотр и экспорт.'),
    tx('{{v0}} дней на отказ от договора для потребителей — по закону ЕС.', { v0: PRICING.withdrawalDays }),
    tx('Оплата картой через Stripe — данные карты к нам не попадают.'),
  ];

  return (
    <div className="bg-field h-dvh overflow-y-auto px-4 py-8 sm:py-12">
      <div className="mx-auto flex max-w-4xl flex-col gap-8">
        <header className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))}
            className="text-meta text-muted-foreground hover:text-ink inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="size-4" aria-hidden /> {texts.ui.back}
          </button>
          <div className="flex items-center gap-2">
            <LanguageSelect instant compact />
            <Logo />
          </div>
        </header>

        <div className="flex flex-col items-center gap-3 text-center">
          <h1 className="text-hero font-bold tracking-tight">{tx('Тарифы')}</h1>
          <p className="text-lead text-muted-foreground max-w-xl">
            {tx('Один тариф со всеми функциями. Попробуйте неделю за символическую плату.')}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {plans.map((p) => (
            <section
              key={p.name}
              className={cn(
                'bg-paper rounded-card shadow-paper flex flex-col gap-4 p-6 sm:p-8',
                p.highlight && 'outline-cta outline-2 -outline-offset-2',
              )}
            >
              <h2 className="text-title font-semibold">{p.name}</h2>
              <p className="flex items-baseline gap-2">
                <span className="text-[2.75rem] leading-none font-bold tracking-tight tabular-nums">
                  {p.price}
                </span>
                <span className="text-meta text-muted-foreground">{p.per}</span>
              </p>
              <p className="text-meta text-muted-foreground">{p.note}</p>
              <ul className="text-control flex flex-col gap-2">
                {features().map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check className="text-cta mt-0.5 size-4 shrink-0" aria-hidden />
                    {f}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <section className="bg-paper rounded-card shadow-paper text-body flex flex-col gap-3 p-5 sm:p-8">
          <h2 className="text-section font-semibold">{tx('Как работает оплата')}</h2>
          <ul className="marker:text-muted-foreground flex list-disc flex-col gap-1.5 pl-5 leading-relaxed">
            {facts.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
          <p className="text-meta text-muted-foreground">
            {tx('Подробности — в документах')}{' '}
            <Link to="/terms#subscription" className="text-cta hover:underline">
              {texts.ui.otherDoc.terms}
            </Link>{' '}
            {tx('и')}{' '}
            <Link to="/refund" className="text-cta hover:underline">
              {texts.ui.otherDoc.refund}
            </Link>
            .
          </p>
        </section>

        <footer className="text-meta text-muted-foreground flex flex-col gap-4 pb-6">
          <div className="flex flex-wrap items-center justify-center gap-2">
            {status === 'authenticated' ? (
              <Link to="/today" className="bg-cta text-on-cta shadow-cta rounded-full px-5 py-2.5 font-semibold">
                {tx('Вернуться в приложение')}
              </Link>
            ) : (
              <>
                <Link
                  to="/register"
                  className="bg-cta text-on-cta shadow-cta rounded-full px-5 py-2.5 font-semibold"
                >
                  {tx('Попробовать за {{v0}}', { v0: euro(PRICING.trialPriceMinor) })}
                </Link>
                <Link to="/login" className="text-ink hover:bg-glass-fill rounded-full px-4 py-2.5 font-semibold">
                  {tx('Войти')}
                </Link>
              </>
            )}
          </div>
          <div className="flex flex-wrap justify-between gap-3">
            <Copyright />
            <nav className="flex flex-wrap gap-x-4 gap-y-1">
              {(['terms', 'privacy', 'refund'] as const).map((d) => (
                <Link key={d} to={`/${d}`} className="text-cta hover:underline">
                  {texts.ui.otherDoc[d]}
                </Link>
              ))}
            </nav>
          </div>
        </footer>
      </div>
    </div>
  );
}
