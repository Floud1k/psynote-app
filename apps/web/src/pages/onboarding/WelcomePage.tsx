import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { ArrowLeft, ArrowRight, Check, CreditCard, FileUp, Plus, Send, Sparkles, X } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import type { WorkSettings } from '@psynote/contracts';
import { useScheduleMutations, useWorkSettings } from '@/entities/practice/api';
import { settingsKey, useSettings, useUpdateSettings } from '@/entities/settings/api';
import { useUpdateProfile } from '@/entities/me/api';
import { useClaimPendingReferral } from '@/entities/billing/referral';
import { useConfirmCheckout } from '@/entities/billing/useConfirmCheckout';
import { errorMessage } from '@/shared/api/errors';
import { useAuth } from '@/shared/auth/AuthContext';
import { WelcomeGuard } from '@/shared/auth/gates';
import { tx } from '@/shared/i18n';
import { WEEKDAYS_SHORT } from '@/shared/lib/dates';
import { moneyInput, parseMoney } from '@/shared/lib/money';
import { browserTimeZone, currencyForTimezone } from '@/shared/lib/timezones';
import {
  Button,
  CurrencySelect,
  FormField,
  Input,
  TimeField,
  TimezoneSelect,
  ToggleChip,
  cn,
  toast,
} from '@/shared/ui';
import { Logo } from '@/widgets/app-layout/Logo';
import { LanguageSelect } from '@/widgets/app-layout/LanguageSelect';
import { InstallCard } from '@/widgets/install/Install';

const DURATIONS = [30, 45, 50, 60, 90];
/** Monday-first order of getDay() numbers. */
const WEEK = [1, 2, 3, 4, 5, 6, 0];
const DEFAULT_SLOTS = ['10:00', '11:30', '14:00', '15:30', '17:00', '18:30'];

export default function WelcomePage(): ReactNode {
  return (
    <WelcomeGuard>
      <Welcome />
    </WelcomeGuard>
  );
}

function Welcome(): ReactNode {
  const { user } = useAuth();
  const { data: settings } = useSettings();
  const { data: work } = useWorkSettings();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const updateSettings = useUpdateSettings();
  const updateProfile = useUpdateProfile();
  const { saveWork } = useScheduleMutations();
  // Back from Stripe after the pay-first sign-up (/start): apply the paid trial right away.
  const { pending: confirming } = useConfirmCheckout();

  useClaimPendingReferral();
  const detected = browserTimeZone();
  const [step, setStep] = useState(0);
  const [name, setName] = useState(user?.name ?? '');
  const [timezone, setTimezone] = useState<string>(detected ?? settings?.timezone ?? 'Europe/Minsk');
  const [currency, setCurrency] = useState<string>(
    currencyForTimezone(detected ?? settings?.timezone ?? 'Europe/Minsk'),
  );
  const [currencyTouched, setCurrencyTouched] = useState(false);
  const [days, setDays] = useState<number[]>(work?.workDays.length ? work.workDays : [1, 2, 3, 4, 5]);
  const [duration, setDuration] = useState(work?.defaultDurationMin ?? 50);
  const [slots, setSlots] = useState<string[]>(work?.slots.length ? work.slots : DEFAULT_SLOTS);
  const [newSlot, setNewSlot] = useState('');
  const [price, setPrice] = useState(moneyInput(settings?.defaultPriceMinor ?? 8000));
  const [busy, setBusy] = useState(false);

  const steps = [tx('Где вы работаете'), tx('Расписание'), tx('Готово')];
  // With online payments a new account starts without access: the trial is bought first.
  const needsPlan = !!user && user.role !== 'admin' && !user.subscription && !confirming;
  const priceMinor = parseMoney(price);

  const pickTimezone = (tz: string | null) => {
    if (!tz) return;
    setTimezone(tz);
    if (!currencyTouched) setCurrency(currencyForTimezone(tz));
  };

  const next = async () => {
    if (step === 0) {
      if (!name.trim()) return toast.error(tx('Укажите имя'));
      setStep(1);
      return;
    }
    if (step === 1) {
      if (!days.length) return toast.error(tx('Выберите хотя бы один рабочий день'));
      if (priceMinor == null) return toast.error(tx('Проверьте цену сессии'));
      setStep(2);
    }
  };

  const finish = async (then: string) => {
    setBusy(true);
    try {
      if (name.trim() && name.trim() !== user?.name) await updateProfile.mutateAsync(name.trim());
      const ws: WorkSettings = {
        workDays: [...days].sort(),
        defaultDurationMin: duration,
        slots: [...slots].sort(),
      };
      await saveWork.mutateAsync(ws);
      await updateSettings.mutateAsync({
        timezone,
        currency,
        defaultPriceMinor: priceMinor ?? 8000,
        onboarded: true,
      });
      await qc.invalidateQueries({ queryKey: settingsKey });
      navigate(then, { replace: true });
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-field relative flex h-dvh flex-col items-center overflow-y-auto px-4 py-8 sm:py-12">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 size-[36rem] -translate-x-1/2 rounded-full opacity-35 blur-3xl"
        style={{ background: 'radial-gradient(closest-side, var(--color-cta), transparent)' }}
      />
      <div className="relative flex w-full max-w-xl flex-col gap-6">
        <div className="flex items-center justify-between gap-3">
          <Logo />
          <LanguageSelect compact />
        </div>

        <div className="flex flex-col gap-1">
          <p className="text-label text-cta font-semibold">
            {tx('Шаг {{n}} из {{total}}', { n: step + 1, total: steps.length })}
          </p>
          <h1 className="text-hero font-bold tracking-tight">
            {step === 0 ? tx('Добро пожаловать в PsyNote') : steps[step]}
          </h1>
          <p className="text-lead text-muted-foreground">
            {step === 0
              ? tx('Пара минут настройки — и можно записывать клиентов.')
              : step === 1
                ? tx('Когда вы обычно принимаете клиентов. Всё можно поменять в настройках.')
                : tx('Всё готово. С чего начнём?')}
          </p>
        </div>

        <ol className="flex gap-2" aria-label={tx('Шаги настройки')}>
          {steps.map((label, i) => (
            <li
              key={label}
              className="flex flex-1 flex-col gap-1.5"
              aria-current={i === step ? 'step' : undefined}
            >
              <span
                className={cn('h-1.5 rounded-full transition-colors', i <= step ? 'bg-cta' : 'bg-paper-sunk')}
              />
              <span
                className={cn(
                  'text-caption',
                  i === step ? 'text-ink font-semibold' : 'text-muted-foreground',
                )}
              >
                {label}
              </span>
            </li>
          ))}
        </ol>

        <section className="bg-paper rounded-card shadow-paper flex flex-col gap-4 p-5 sm:p-6">
          {step === 0 ? (
            <>
              <FormField label={tx('Как к вам обращаться')}>
                {(p) => (
                  <Input {...p} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
                )}
              </FormField>
              <FormField
                label={tx('Часовой пояс')}
                hint={tx('Время записей и «Сегодня» считаются по нему. Определили по вашему устройству.')}
              >
                {(p) => <TimezoneSelect {...p} value={timezone} onChange={pickTimezone} />}
              </FormField>
              <FormField label={tx('Валюта')} hint={tx('В ней показываются цены, доходы и отчёты.')}>
                {(p) => (
                  <CurrencySelect
                    {...p}
                    value={currency}
                    onChange={(c) => {
                      setCurrency(c);
                      setCurrencyTouched(true);
                    }}
                  />
                )}
              </FormField>
            </>
          ) : step === 1 ? (
            <>
              <div className="flex flex-col gap-2">
                <span className="text-label font-medium">{tx('Рабочие дни')}</span>
                <div className="flex flex-wrap gap-1.5">
                  {WEEK.map((d) => (
                    <ToggleChip
                      key={d}
                      on={days.includes(d)}
                      onClick={() => setDays((x) => (x.includes(d) ? x.filter((y) => y !== d) : [...x, d]))}
                    >
                      {WEEKDAYS_SHORT[d]}
                    </ToggleChip>
                  ))}
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <span className="text-label font-medium">{tx('Длительность сессии')}</span>
                <div className="flex flex-wrap gap-1.5">
                  {DURATIONS.map((m) => (
                    <ToggleChip key={m} on={duration === m} onClick={() => setDuration(m)}>
                      {tx('{{n}} мин', { n: m })}
                    </ToggleChip>
                  ))}
                </div>
              </div>
              <FormField
                label={`${tx('Цена сессии по умолчанию')}, ${currency}`}
                error={priceMinor == null ? tx('Введите сумму') : undefined}
              >
                {(p) => (
                  <Input
                    {...p}
                    inputMode="decimal"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="max-w-40"
                  />
                )}
              </FormField>
              <div className="flex flex-col gap-2">
                <span className="text-label font-medium">{tx('Обычное время начала')}</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {[...slots].sort().map((s) => (
                    <span
                      key={s}
                      className="bg-paper-sunk text-control inline-flex h-9 items-center gap-1 rounded-full pr-1 pl-3 tabular-nums"
                    >
                      {s}
                      <button
                        type="button"
                        aria-label={tx('Убрать {{time}}', { time: s })}
                        onClick={() => setSlots((x) => x.filter((y) => y !== s))}
                        className="hover:bg-glass-fill grid size-7 place-items-center rounded-full"
                      >
                        <X className="size-3.5" />
                      </button>
                    </span>
                  ))}
                  <span className="inline-flex items-center gap-1">
                    <TimeField
                      value={newSlot}
                      onChange={setNewSlot}
                      className="h-9 w-28"
                      aria-label={tx('Новое время')}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={tx('Добавить время')}
                      disabled={!newSlot || slots.includes(newSlot)}
                      onClick={() => {
                        setSlots((x) => [...x, newSlot]);
                        setNewSlot('');
                      }}
                    >
                      <Plus className="size-4" />
                    </Button>
                  </span>
                </div>
              </div>
            </>
          ) : needsPlan ? (
            <>
              <Choice
                icon={<CreditCard className="size-5" />}
                title={tx('Начать пробный период')}
                text={tx('Несколько дней полного доступа за символическую плату. Потом можно перенести данные из старой версии.')}
                onClick={() => void finish('/settings/subscription')}
                disabled={busy}
                primary
              />
              <InstallCard />
              <CommunityLink />
            </>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <Choice
                  icon={<Sparkles className="size-5" />}
                  title={tx('Начать с чистого листа')}
                  text={tx('Добавьте первого клиента и запишите на сессию.')}
                  onClick={() => void finish('/today')}
                  disabled={busy}
                  primary
                />
                <Choice
                  icon={<FileUp className="size-5" />}
                  title={tx('Перенести данные')}
                  text={tx('Есть резервная копия из старой версии PsyNote? Загрузите её.')}
                  onClick={() => void finish('/settings/data')}
                  disabled={busy}
                />
              </div>
              <InstallCard />
              <CommunityLink />
            </>
          )}
        </section>

        <div className="flex items-center justify-between gap-3">
          {step > 0 ? (
            <Button variant="ghost" onClick={() => setStep((s) => s - 1)} disabled={busy}>
              <ArrowLeft className="size-4" /> {tx('Назад')}
            </Button>
          ) : (
            <span />
          )}
          {step < 2 ? (
            <Button onClick={() => void next()}>
              {tx('Далее')} <ArrowRight className="size-4" />
            </Button>
          ) : (
            <Button onClick={() => void finish('/today')} loading={busy}>
              <Check className="size-4" /> {tx('Готово')}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function Choice({
  icon,
  title,
  text,
  onClick,
  disabled,
  primary,
}: {
  icon: ReactNode;
  title: string;
  text: string;
  onClick: () => void;
  disabled?: boolean;
  primary?: boolean;
}): ReactNode {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'rounded-well flex flex-col items-start gap-2 p-4 text-left transition-colors disabled:opacity-60',
        primary ? 'bg-cta/10 hover:bg-cta/15' : 'bg-paper-sunk hover:bg-glass-fill',
      )}
    >
      <span
        className={cn(
          'grid size-10 place-items-center rounded-full',
          primary ? 'bg-cta text-on-cta' : 'bg-paper text-ink',
        )}
      >
        {icon}
      </span>
      <span className="text-title font-semibold">{title}</span>
      <span className="text-meta text-muted-foreground">{text}</span>
    </button>
  );
}

/** Telegram community: news, questions and ideas from other psychologists. */
export const COMMUNITY_URL = 'https://t.me/psynoteapp';

function CommunityLink(): ReactNode {
  return (
    <a
      href={COMMUNITY_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="bg-paper-sunk rounded-well hover:bg-glass-fill flex items-center gap-3 p-3 transition-colors"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#2AABEE] text-white">
        <Send className="size-4 -translate-x-px" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="text-control font-semibold">{tx('Сообщество PsyNote в Telegram')}</span>
        <span className="text-meta text-muted-foreground">{tx('Новости, советы и ответы на вопросы. Присоединяйтесь!')}</span>
      </span>
    </a>
  );
}
