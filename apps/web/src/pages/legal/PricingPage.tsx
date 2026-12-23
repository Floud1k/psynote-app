import { useEffect, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { ArrowLeft, Check } from 'lucide-react';
import { WITHDRAWAL_DAYS, type OfferPlan, type PricingView } from '@psynote/contracts';
import { usePricing } from '@/entities/billing/api';
import { periodLabel, planName, price } from '@/entities/billing/format';
import { Logo } from '@/widgets/app-layout/Logo';
import { LanguageSelect } from '@/widgets/app-layout/LanguageSelect';
import { useAuth } from '@/shared/auth/AuthContext';
import { tx } from '@/shared/i18n';
import { plural } from '@/shared/lib/plural';
import { Skeleton, cn } from '@/shared/ui';
import { legalTexts } from './content';
import { Copyright } from './Copyright';
import { monthlyMinor, planSaving } from './saving';

export { periodLabel, planName, price } from '@/entities/billing/format';

/** Everything is included in both plans: the list is the same for the trial and the subscription. */
const features = () => [
  tx('Клиенты, цели, заметки и шкалы GAD-7 / PHQ-9'),
  tx('Расписание, постоянные клиенты, переносы и отпуска'),
  tx('Оплаты, абонементы, расходы и налог'),
  tx('Дневник, супервизии и кризисный план'),
  tx('149 техник с умным поиском'),
  tx('Шифрование данных клиентов и экспорт в любой момент'),
];

/** Public pricing page: the free trial and the plans, with the billing terms in plain words. */
export function PricingPage(): ReactNode {
  const texts = legalTexts();
  const { status } = useAuth();
  const navigate = useNavigate();
  const { data } = usePricing();

  useEffect(() => {
    document.title = `${tx('Тарифы')} — PsyNote`;
  }, []);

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
            {data?.trialDays
              ? tx('Все функции в каждом тарифе. Начните с бесплатного пробного периода — карта не нужна.')
              : tx('Все функции в каждом тарифе.')}
          </p>
        </div>

        {data ? <PlanCards pricing={data} /> : <Skeleton className="rounded-card h-96" />}

        <section className="bg-paper rounded-card shadow-paper text-body flex flex-col gap-3 p-5 sm:p-8">
          <h2 className="text-section font-semibold">{tx('Как работает оплата')}</h2>
          <ul className="marker:text-muted-foreground flex list-disc flex-col gap-1.5 pl-5 leading-relaxed">
            {facts(data).map((f) => (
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
              <Link
                to="/settings/subscription"
                className="bg-cta text-on-cta shadow-cta rounded-full px-5 py-2.5 font-semibold"
              >
                {tx('Перейти к подписке')}
              </Link>
            ) : (
              <>
                <Link
                  to="/register"
                  className="bg-cta text-on-cta shadow-cta rounded-full px-5 py-2.5 font-semibold"
                >
                  {tx('Зарегистрироваться')}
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

function facts(p: PricingView | undefined): string[] {
  const list = [tx('Цены указаны без НДС: налог по ставке вашей страны добавится на странице оплаты.')];
  if (p?.trialDays)
    list.push(tx('Пробный период не продлевается сам: после него данные доступны для чтения, пока вы не оформите подписку.'));
  if (p?.intro)
    list.push(tx('Первый месяц подписки — {{v0}}, дальше цена выбранного тарифа.', { v0: price(p.intro.priceMinor, p.intro.currency) }));
  list.push(
    tx('Отменить можно в любой момент в настройках — доступ сохранится до конца оплаченного периода.'),
    tx('Когда подписка закончится, данные не удаляются: доступен просмотр и экспорт.'),
    tx('{{v0}} дней на отказ от договора для потребителей — по закону ЕС.', { v0: WITHDRAWAL_DAYS }),
    tx('Оплата картой через Stripe — данные карты к нам не попадают.'),
  );
  return list;
}

/** Trial card (if any) and one card per plan; the cheapest per month is highlighted. */
export function PlanCards({
  pricing,
  action,
}: {
  pricing: PricingView;
  /** Button under a plan card (the subscription screen buys from here). */
  action?: (plan: OfferPlan) => ReactNode;
}): ReactNode {
  const { trialDays, plans } = pricing;
  const best = plans.reduce<OfferPlan | null>(
    (b, p) => (!b || p.priceMinor / p.months < b.priceMinor / b.months ? p : b),
    null,
  );
  const cards = [
    ...(trialDays && !action
      ? [
          {
            key: 'trial',
            name: tx('Пробный период'),
            price: tx('Бесплатно'),
            per: `${trialDays} ${plural(trialDays, ['день', 'дня', 'дней'])}`,
            note: tx('Полный доступ ко всем функциям сразу после регистрации. Карта не нужна.'),
            highlight: false,
            plan: null,
          },
        ]
      : []),
    ...plans.map((p) => ({
      key: p.key,
      name: planName(p.months),
      price: price(p.priceMinor, p.currency),
      per: periodLabel(p.months),
      note: tx('Продлевается автоматически. Отменить можно в любой момент.'),
      highlight: plans.length > 1 ? p === best : true,
      plan: p,
      saving: planSaving(p, plans),
      monthly: p.months > 1 ? price(monthlyMinor(p), p.currency) : null,
    })),
  ];
  return (
    <div className={cn('grid gap-4', cards.length > 1 && 'sm:grid-cols-2', cards.length > 2 && 'lg:grid-cols-3')}>
      {cards.map((c) => (
        <section
          key={c.key}
          className={cn(
            'bg-paper rounded-card shadow-paper flex flex-col gap-4 p-6 sm:p-8',
            c.highlight && 'outline-cta outline-2 -outline-offset-2',
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-title font-semibold">{c.name}</h2>
            {'saving' in c && c.saving ? (
              <span className="bg-good-wash text-good text-label rounded-full px-2.5 py-1 font-semibold">
                {tx('Выгода {{v0}}%', { v0: c.saving })}
              </span>
            ) : null}
          </div>
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-[2.75rem] leading-none font-bold tracking-tight tabular-nums">{c.price}</span>
            <span className="text-meta text-muted-foreground">
              {c.per} · {tx('+ НДС')}
            </span>
          </p>
          {'monthly' in c && c.monthly ? (
            <p className="text-meta text-muted-foreground -mt-2">
              {tx('≈ {{v0}} в месяц', { v0: c.monthly })}
            </p>
          ) : null}
          <p className="text-meta text-muted-foreground">{c.note}</p>
          <ul className="text-control flex flex-col gap-2">
            {features().map((f) => (
              <li key={f} className="flex items-start gap-2">
                <Check className="text-cta mt-0.5 size-4 shrink-0" aria-hidden />
                {f}
              </li>
            ))}
          </ul>
          {action && c.plan ? <div className="mt-auto pt-2">{action(c.plan)}</div> : null}
        </section>
      ))}
    </div>
  );
}
