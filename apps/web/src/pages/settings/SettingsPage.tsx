import { useState, type FormEvent, type ReactNode } from 'react';
import { DataTab } from './DataTab';
import { useResettableState } from '@/shared/lib/useSyncedState';
import { Link, useNavigate, useParams } from 'react-router';
import { Plus, Trash2, X } from 'lucide-react';
import { Password, type Service } from '@psynote/contracts';
import { useScheduleMutations, useServices, useVacations, useWorkSettings } from '@/entities/practice/api';
import { useSettings, useUpdateSettings } from '@/entities/settings/api';
import { useChangePassword, useMySubscription, usePlans, useUpdateProfile } from '@/entities/me/api';
import { useAuth } from '@/shared/auth/AuthContext';
import { PageHeader } from '@/shared/data-ui/PageHeader';
import { errorMessage } from '@/shared/api/errors';
import { dayMonth, WEEKDAYS_SHORT } from '@/shared/lib/dates';
import { formatMoney, moneyInput, parseMoney, withCurrency } from '@/shared/lib/money';
import { useTheme, type Theme } from '@/shared/theme/theme';
import {
  Button,
  FormField,
  Input,
  Notice,
  Skeleton,
  StatTile,
  ToggleChip,
  toast,
  DateField,
  TimeField,
  TimezoneSelect,
  CurrencySelect,
} from '@/shared/ui';
import { ConfirmButton, LabeledSwitch, Page, Pill, Section, Tabs } from '@/shared/ui-ext';
import { TaxSettingsForm } from '../money/MoneyPage';
import { LanguageSelect } from '@/widgets/app-layout/LanguageSelect';
import { tx } from '@/shared/i18n';

type Tab = 'profile' | 'security' | 'schedule' | 'services' | 'tax' | 'appearance' | 'subscription' | 'data';
const TABS: { value: Tab; label: string }[] = [
  { value: 'profile', label: tx('Профиль') },
  { value: 'security', label: tx('Безопасность') },
  { value: 'schedule', label: tx('Расписание') },
  { value: 'services', label: tx('Услуги') },
  { value: 'tax', label: tx('Налог') },
  { value: 'appearance', label: tx('Оформление') },
  { value: 'subscription', label: tx('Подписка') },
  { value: 'data', label: tx('Данные') },
];

/** Sorted, de-duplicated HH:MM slots; invalid entries dropped. */
export function normalizeSlots(slots: string[]): string[] {
  return [...new Set(slots.filter((s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s)))].sort();
}

export default function SettingsPage(): ReactNode {
  const { '*': rest = '' } = useParams();
  const navigate = useNavigate();
  const tab = (TABS.find((t) => t.value === rest.split('/')[0])?.value ?? 'profile') as Tab;
  return (
    <Page>
      <PageHeader title={tx('Настройки')} />
      <Tabs tabs={TABS} value={tab} onChange={(v) => navigate(`/settings/${v}`, { replace: true })} />
      {tab === 'profile' && <Profile />}
      {tab === 'security' && <Security />}
      {tab === 'schedule' && <Schedule />}
      {tab === 'services' && <Services />}
      {tab === 'tax' && (
        <Section title={tx('Налог')}>
          <TaxSettingsForm />
        </Section>
      )}
      {tab === 'appearance' && <Appearance />}
      {tab === 'subscription' && <Subscription />}
      {tab === 'data' && <DataTab />}
    </Page>
  );
}

function Profile(): ReactNode {
  const { user } = useAuth();
  const mut = useUpdateProfile();
  const [name, setName] = useState(user?.name ?? '');
  return (
    <Section title={tx('Профиль')}>
      <form
        className="flex max-w-md flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          mut.mutate(name, {
            onSuccess: () => toast.success(tx('Сохранено')),
            onError: (x) => toast.error(errorMessage(x)),
          });
        }}
      >
        <FormField label={tx('Имя')}>
          {(p) => <Input {...p} value={name} onChange={(e) => setName(e.target.value)} />}
        </FormField>
        <FormField label="Email" hint={tx('Сменить email может администратор')}>
          {(p) => <Input {...p} value={user?.email ?? ''} readOnly disabled />}
        </FormField>
        <Button type="submit" className="self-start" disabled={mut.isPending || !name.trim()}>
          {tx('Сохранить')}
        </Button>
      </form>
    </Section>
  );
}

function Security(): ReactNode {
  const { user } = useAuth();
  const mut = useChangePassword();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [err, setErr] = useState<string>();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const v = Password.safeParse(next);
    if (!v.success) return setErr(v.error.issues[0]?.message);
    setErr(undefined);
    mut.mutate(
      { currentPassword: current, newPassword: next },
      {
        onSuccess: () => {
          setCurrent('');
          setNext('');
          toast.success(tx('Пароль изменён, другие устройства вышли из аккаунта'));
        },
        onError: (x) => setErr(errorMessage(x)),
      },
    );
  };
  if (user?.impersonatedBy)
    return <Notice surface="well">{tx('Недоступно в режиме просмотра от имени пользователя.')}</Notice>;
  return (
    <Section title={tx('Смена пароля')}>
      <form onSubmit={submit} className="flex max-w-md flex-col gap-3">
        <FormField label={tx('Текущий пароль')}>
          {(p) => (
            <Input
              {...p}
              type="password"
              autoComplete="current-password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
            />
          )}
        </FormField>
        <FormField label={tx('Новый пароль')} hint={tx('Минимум 8 символов, буквы и цифры')} error={err}>
          {(p) => (
            <Input
              {...p}
              type="password"
              autoComplete="new-password"
              value={next}
              onChange={(e) => setNext(e.target.value)}
            />
          )}
        </FormField>
        <Button type="submit" className="self-start" disabled={mut.isPending || !current || !next}>
          {tx('Изменить пароль')}
        </Button>
      </form>
    </Section>
  );
}

function Schedule(): ReactNode {
  const { data: work } = useWorkSettings();
  const { data: vacations } = useVacations();
  const mut = useScheduleMutations();
  const [days, setDays] = useResettableState(work, (w) => w?.workDays ?? []);
  const [dur, setDur] = useResettableState(work, (w) => String(w?.defaultDurationMin ?? 50));
  const [slots, setSlots] = useResettableState(work, (w) => w?.slots ?? []);
  const [newSlot, setNewSlot] = useState('');
  const [vac, setVac] = useState({ from: '', to: '' });
  if (!work) return <Skeleton className="rounded-card h-72" />;

  const save = () =>
    mut.saveWork.mutate(
      { workDays: days, defaultDurationMin: parseInt(dur, 10) || 50, slots: normalizeSlots(slots) },
      {
        onSuccess: () => toast.success(tx('Расписание сохранено')),
        onError: (x) => toast.error(errorMessage(x)),
      },
    );

  return (
    <div className="flex flex-col gap-4">
      <Section title={tx('Рабочие дни и время')}>
        <div className="flex flex-wrap gap-1.5" aria-label={tx('Рабочие дни')}>
          {[1, 2, 3, 4, 5, 6, 0].map((d) => (
            <ToggleChip
              key={d}
              on={days.includes(d)}
              onClick={() => setDays((x) => (x.includes(d) ? x.filter((y) => y !== d) : [...x, d]))}
            >
              {WEEKDAYS_SHORT[d]}
            </ToggleChip>
          ))}
        </div>
        <FormField label={tx('Длительность сессии по умолчанию, мин')} className="max-w-xs">
          {(p) => <Input {...p} inputMode="numeric" value={dur} onChange={(e) => setDur(e.target.value)} />}
        </FormField>
        <div className="flex flex-col gap-1.5">
          <span className="text-label font-medium">{tx('Время записи')}</span>
          <div className="flex flex-wrap items-center gap-1.5">
            {normalizeSlots(slots).map((s) => (
              <span
                key={s}
                className="bg-paper-sunk text-control inline-flex h-8 items-center gap-1 rounded-full pr-1 pl-3 font-semibold tabular-nums"
              >
                {s}
                <button
                  type="button"
                  aria-label={tx('Убрать {{v0}}', { v0: s })}
                  className="hover:bg-glass-fill grid size-6 place-items-center rounded-full"
                  onClick={() => setSlots((x) => x.filter((y) => y !== s))}
                >
                  <X className="size-3" />
                </button>
              </span>
            ))}
            <TimeField
              value={newSlot}
              onChange={(v) => setNewSlot(v)}
              className="h-8 w-28"
              aria-label={tx('Новое время')}
            />
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={!newSlot}
              onClick={() => {
                setSlots((x) => [...x, newSlot]);
                setNewSlot('');
              }}
            >
              <Plus className="size-3.5" /> {tx('Добавить')}
            </Button>
          </div>
        </div>
        <Button className="self-start" onClick={save} disabled={mut.saveWork.isPending}>
          {tx('Сохранить')}
        </Button>
      </Section>
      <Section title={tx('Отпуск')}>
        <p className="text-meta text-muted-foreground">
          {tx('Еженедельные записи на дни отпуска создаются отменёнными — серия продолжается после.')}
        </p>
        {vacations?.length ? (
          <ul className="flex flex-col gap-1.5">
            {vacations.map((v) => (
              <li key={v.id} className="bg-paper-sunk rounded-well flex items-center gap-2 px-3 py-2">
                <span className="text-control flex-1">
                  {dayMonth(v.from)} — {dayMonth(v.to)} {v.to.slice(0, 4)}
                </span>
                <ConfirmButton
                  size="icon-sm"
                  confirmLabel={tx('Удалить?')}
                  onConfirm={() => mut.removeVacation.mutate(v.id)}
                >
                  <Trash2 className="size-3.5" />
                </ConfirmButton>
              </li>
            ))}
          </ul>
        ) : null}
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!vac.from || !vac.to) return;
            mut.addVacation.mutate(vac, {
              onSuccess: () => setVac({ from: '', to: '' }),
              onError: (x) => toast.error(errorMessage(x)),
            });
          }}
        >
          <FormField label={tx('С')}>
            {(p) => (
              <DateField {...p} value={vac.from} onChange={(v) => setVac((x) => ({ ...x, from: v }))} />
            )}
          </FormField>
          <FormField label={tx('По')}>
            {(p) => <DateField {...p} value={vac.to} onChange={(v) => setVac((x) => ({ ...x, to: v }))} />}
          </FormField>
          <Button type="submit" variant="secondary" disabled={!vac.from || !vac.to}>
            {tx('Добавить отпуск')}
          </Button>
        </form>
      </Section>
    </div>
  );
}

function Services(): ReactNode {
  const { data } = useServices();
  const mut = useScheduleMutations();
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  return (
    <Section title={tx('Услуги')}>
      <p className="text-meta text-muted-foreground">
        {tx(
          'Услуги подставляют цену при записи. Новые услуги появляются и сами, когда вы вписываете их в запись.',
        )}
      </p>
      {data?.length ? (
        <ul className="flex flex-col gap-1.5">
          {data.map((s) => (
            <ServiceRow key={s.id} s={s} />
          ))}
        </ul>
      ) : null}
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const p = price.trim() ? parseMoney(price) : null;
          if (price.trim() && p == null) return toast.error(tx('Цена — число'));
          mut.addService.mutate(
            { name, priceMinor: p },
            {
              onSuccess: () => {
                setName('');
                setPrice('');
              },
              onError: (x) => toast.error(errorMessage(x)),
            },
          );
        }}
      >
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={tx('Название')}
          aria-label={tx('Название услуги')}
          className="min-w-40 flex-1"
        />
        <Input
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          placeholder={tx('Цена')}
          inputMode="decimal"
          aria-label={tx('Цена')}
          className="w-28"
        />
        <Button type="submit" variant="secondary" disabled={!name.trim()}>
          {tx('Добавить')}
        </Button>
      </form>
    </Section>
  );
}

function ServiceRow({ s }: { s: Service }): ReactNode {
  const mut = useScheduleMutations();
  const [price, setPrice] = useState(moneyInput(s.priceMinor));
  return (
    <li className="bg-paper-sunk rounded-well flex items-center gap-2 px-3 py-1.5">
      <span className="text-control min-w-0 flex-1 truncate">{s.name}</span>
      {s.archived ? <Pill>{tx('скрыта')}</Pill> : null}
      <Input
        value={price}
        onChange={(e) => setPrice(e.target.value)}
        onBlur={() => {
          const p = price.trim() ? parseMoney(price) : null;
          if (price.trim() && p == null) return setPrice(moneyInput(s.priceMinor));
          if (p !== s.priceMinor) mut.updateService.mutate({ id: s.id, priceMinor: p });
        }}
        inputMode="decimal"
        aria-label={tx('Цена: {{v0}}', { v0: s.name })}
        className="h-8 w-24 text-right"
      />
      <Button
        variant="ghost"
        size="sm"
        onClick={() => mut.updateService.mutate({ id: s.id, archived: !s.archived })}
      >
        {s.archived ? tx('Показать') : tx('Скрыть')}
      </Button>
      <ConfirmButton
        size="icon-sm"
        confirmLabel={tx('Удалить?')}
        onConfirm={() => mut.removeService.mutate(s.id)}
      >
        <Trash2 className="size-3.5" />
      </ConfirmButton>
    </li>
  );
}

function Appearance(): ReactNode {
  const { theme, setTheme } = useTheme();
  const { data: s } = useSettings();
  const update = useUpdateSettings();
  const [price, setPrice] = useResettableState(s, (x) => (x ? moneyInput(x.defaultPriceMinor) : ''));
  if (!s) return <Skeleton className="rounded-card h-60" />;
  const save = (patch: Parameters<typeof update.mutate>[0]) =>
    update.mutate(patch, { onError: (x) => toast.error(errorMessage(x)) });
  const pickTheme = (t: Theme) => {
    setTheme(t);
    save({ theme: t });
  };
  return (
    <div className="flex flex-col gap-4">
      <Section title={tx('Язык')}>
        <div className="max-w-xs">
          <LanguageSelect />
        </div>
      </Section>
      <Section title={tx('Тема')}>
        <div className="flex gap-1.5">
          {(
            [
              ['light', tx('Светлая')],
              ['dark', tx('Тёмная')],
              ['system', tx('Как в системе')],
            ] as [Theme, string][]
          ).map(([t, l]) => (
            <ToggleChip key={t} on={theme === t} onClick={() => pickTheme(t)}>
              {l}
            </ToggleChip>
          ))}
        </div>
      </Section>
      <Section title={tx('Работа')}>
        <LabeledSwitch
          label={tx('Домашний режим')}
          hint={tx('Раздел «Дом» для личных трат')}
          checked={s.homeMode}
          onCheckedChange={(v) => save({ homeMode: v })}
        />
        <div className="grid max-w-xl gap-3 sm:grid-cols-2">
          <FormField label={withCurrency(tx('Цена сессии по умолчанию'))}>
            {(p) => (
              <Input
                {...p}
                inputMode="decimal"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                onBlur={() => {
                  const v = parseMoney(price);
                  if (v == null) return setPrice(moneyInput(s.defaultPriceMinor));
                  if (v !== s.defaultPriceMinor) save({ defaultPriceMinor: v });
                }}
              />
            )}
          </FormField>
          <FormField label={tx('Часовой пояс')}>
            {(p) => (
              <TimezoneSelect {...p} value={s.timezone} onChange={(tz) => tz && save({ timezone: tz })} />
            )}
          </FormField>
          <FormField label={tx('Валюта')}>
            {(p) => <CurrencySelect {...p} value={s.currency} onChange={(c) => save({ currency: c })} />}
          </FormField>
        </div>
      </Section>
    </div>
  );
}

function Subscription(): ReactNode {
  const { data: sub, isLoading } = useMySubscription();
  const { data: plans } = usePlans();
  if (isLoading) return <Skeleton className="rounded-card h-48" />;
  const stateLabel = {
    trial: tx('Пробный период'),
    active: tx('Активна'),
    expiring: tx('Скоро закончится'),
    expired: tx('Закончилась'),
  } as const;
  const tone = { trial: 'info', active: 'success', expiring: 'warning', expired: 'danger' } as const;
  return (
    <div className="flex flex-col gap-4">
      <Section title={tx('Подписка')}>
        {sub ? (
          <>
            <div className="flex items-center gap-2">
              <Pill tone={tone[sub.state]}>{stateLabel[sub.state]}</Pill>
              {sub.planKey ? (
                <span className="text-meta text-muted-foreground">
                  {tx('тариф:')} {plans?.find((p) => p.key === sub.planKey)?.title ?? sub.planKey}
                </span>
              ) : null}
            </div>
            <div className="grid grid-cols-2 gap-2 sm:max-w-md">
              <StatTile
                label={tx('Действует до')}
                value={new Date(sub.expiresAt).toLocaleDateString('ru-RU', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              />
              <StatTile label={tx('Осталось дней')} value={sub.daysLeft} />
            </div>
            {sub.state === 'expired' ? (
              <Notice surface="well" tone="error">
                {tx('Данные доступны только для чтения, пока подписка не продлена.')}
              </Notice>
            ) : null}
          </>
        ) : (
          <Notice surface="well">{tx('Подписка не оформлена.')}</Notice>
        )}
      </Section>
      <Section title={tx('Тарифы')}>
        <div className="grid gap-2 sm:grid-cols-3">
          {plans?.map((p) => (
            <div key={p.key} className="bg-paper-sunk rounded-well flex flex-col gap-1 p-4">
              <span className="text-title font-semibold">{p.title}</span>
              <span className="text-section font-bold tabular-nums">
                {formatMoney(p.priceMinor, p.currency)}
              </span>
            </div>
          ))}
        </div>
        <p className="text-meta text-muted-foreground">
          {tx('Для продления или отмены подписки свяжитесь с администратором.')}{' '}
          <Link to="/pricing" className="text-cta hover:underline">
            {tx('Тарифы')}
          </Link>
          {' · '}
          <Link to="/refund" className="text-cta hover:underline">
            {tx('Отмена и возврат средств')}
          </Link>
        </p>
      </Section>
    </div>
  );
}
