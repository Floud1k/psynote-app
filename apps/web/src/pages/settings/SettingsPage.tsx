import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Plus, Trash2, X } from 'lucide-react';
import { Password, type Service } from '@psynote/contracts';
import { useScheduleMutations, useServices, useVacations, useWorkSettings } from '@/entities/practice/api';
import { useSettings, useUpdateSettings } from '@/entities/settings/api';
import { useChangePassword, useMySubscription, usePlans, useUpdateProfile } from '@/entities/me/api';
import { useAuth } from '@/shared/auth/AuthContext';
import { PageHeader } from '@/shared/data-ui/PageHeader';
import { errorMessage } from '@/shared/api/errors';
import { dayMonth, WEEKDAYS_SHORT } from '@/shared/lib/dates';
import { formatMoney, moneyInput, parseMoney } from '@/shared/lib/money';
import { useTheme, type Theme } from '@/shared/theme/theme';
import { Button, FormField, Input, Notice, Select, Skeleton, StatTile, ToggleChip, toast } from '@/shared/ui';
import { ConfirmButton, LabeledSwitch, Page, Pill, Section, Tabs } from '@/shared/ui-ext';
import { TaxSettingsForm } from '../money/MoneyPage';

type Tab = 'profile' | 'security' | 'schedule' | 'services' | 'tax' | 'appearance' | 'subscription' | 'data';
const TABS: { value: Tab; label: string }[] = [
  { value: 'profile', label: 'Профиль' },
  { value: 'security', label: 'Безопасность' },
  { value: 'schedule', label: 'Расписание' },
  { value: 'services', label: 'Услуги' },
  { value: 'tax', label: 'Налог' },
  { value: 'appearance', label: 'Оформление' },
  { value: 'subscription', label: 'Подписка' },
  { value: 'data', label: 'Данные' },
];

export const TIMEZONES = [
  'Europe/Minsk',
  'Europe/Moscow',
  'Europe/Kyiv',
  'Europe/Vilnius',
  'Europe/Warsaw',
  'Europe/Berlin',
  'Europe/London',
  'Asia/Tbilisi',
  'Asia/Yerevan',
  'Asia/Almaty',
  'Asia/Tashkent',
  'Asia/Dubai',
  'America/New_York',
  'UTC',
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
      <PageHeader title="Настройки" />
      <Tabs tabs={TABS} value={tab} onChange={(v) => navigate(`/settings/${v}`, { replace: true })} />
      {tab === 'profile' && <Profile />}
      {tab === 'security' && <Security />}
      {tab === 'schedule' && <Schedule />}
      {tab === 'services' && <Services />}
      {tab === 'tax' && <Section title="Налог"><TaxSettingsForm /></Section>}
      {tab === 'appearance' && <Appearance />}
      {tab === 'subscription' && <Subscription />}
      {tab === 'data' && (
        <Section title="Данные">
          <Notice surface="well">Импорт из старой версии PsyNote и экспорт данных — скоро.</Notice>
        </Section>
      )}
    </Page>
  );
}

function Profile(): ReactNode {
  const { user } = useAuth();
  const mut = useUpdateProfile();
  const [name, setName] = useState(user?.name ?? '');
  return (
    <Section title="Профиль">
      <form
        className="flex max-w-md flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          mut.mutate(name, { onSuccess: () => toast.success('Сохранено'), onError: (x) => toast.error(errorMessage(x)) });
        }}
      >
        <FormField label="Имя">{(p) => <Input {...p} value={name} onChange={(e) => setName(e.target.value)} />}</FormField>
        <FormField label="Email" hint="Сменить email может администратор">{(p) => <Input {...p} value={user?.email ?? ''} readOnly disabled />}</FormField>
        <Button type="submit" className="self-start" disabled={mut.isPending || !name.trim()}>Сохранить</Button>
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
      { onSuccess: () => { setCurrent(''); setNext(''); toast.success('Пароль изменён, другие устройства вышли из аккаунта'); }, onError: (x) => setErr(errorMessage(x)) },
    );
  };
  if (user?.impersonatedBy) return <Notice surface="well">Недоступно в режиме просмотра от имени пользователя.</Notice>;
  return (
    <Section title="Смена пароля">
      <form onSubmit={submit} className="flex max-w-md flex-col gap-3">
        <FormField label="Текущий пароль">{(p) => <Input {...p} type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />}</FormField>
        <FormField label="Новый пароль" hint="Минимум 8 символов, буквы и цифры" error={err}>
          {(p) => <Input {...p} type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />}
        </FormField>
        <Button type="submit" className="self-start" disabled={mut.isPending || !current || !next}>Изменить пароль</Button>
      </form>
    </Section>
  );
}

function Schedule(): ReactNode {
  const { data: work } = useWorkSettings();
  const { data: vacations } = useVacations();
  const mut = useScheduleMutations();
  const [days, setDays] = useState<number[]>([]);
  const [dur, setDur] = useState('50');
  const [slots, setSlots] = useState<string[]>([]);
  const [newSlot, setNewSlot] = useState('');
  const [vac, setVac] = useState({ from: '', to: '' });
  useEffect(() => {
    if (work) {
      setDays(work.workDays);
      setDur(String(work.defaultDurationMin));
      setSlots(work.slots);
    }
  }, [work]);
  if (!work) return <Skeleton className="rounded-card h-72" />;

  const save = () =>
    mut.saveWork.mutate(
      { workDays: days, defaultDurationMin: parseInt(dur, 10) || 50, slots: normalizeSlots(slots) },
      { onSuccess: () => toast.success('Расписание сохранено'), onError: (x) => toast.error(errorMessage(x)) },
    );

  return (
    <div className="flex flex-col gap-4">
      <Section title="Рабочие дни и время">
        <div className="flex flex-wrap gap-1.5" aria-label="Рабочие дни">
          {[1, 2, 3, 4, 5, 6, 0].map((d) => (
            <ToggleChip key={d} on={days.includes(d)} onClick={() => setDays((x) => (x.includes(d) ? x.filter((y) => y !== d) : [...x, d]))}>
              {WEEKDAYS_SHORT[d]}
            </ToggleChip>
          ))}
        </div>
        <FormField label="Длительность сессии по умолчанию, мин" className="max-w-xs">
          {(p) => <Input {...p} inputMode="numeric" value={dur} onChange={(e) => setDur(e.target.value)} />}
        </FormField>
        <div className="flex flex-col gap-1.5">
          <span className="text-label font-medium">Время записи</span>
          <div className="flex flex-wrap items-center gap-1.5">
            {normalizeSlots(slots).map((s) => (
              <span key={s} className="bg-paper-sunk text-control inline-flex h-8 items-center gap-1 rounded-full pr-1 pl-3 font-semibold tabular-nums">
                {s}
                <button type="button" aria-label={`Убрать ${s}`} className="hover:bg-glass-fill grid size-6 place-items-center rounded-full" onClick={() => setSlots((x) => x.filter((y) => y !== s))}>
                  <X className="size-3" />
                </button>
              </span>
            ))}
            <Input type="time" value={newSlot} onChange={(e) => setNewSlot(e.target.value)} className="h-8 w-28" aria-label="Новое время" />
            <Button type="button" size="sm" variant="secondary" disabled={!newSlot} onClick={() => { setSlots((x) => [...x, newSlot]); setNewSlot(''); }}>
              <Plus className="size-3.5" /> Добавить
            </Button>
          </div>
        </div>
        <Button className="self-start" onClick={save} disabled={mut.saveWork.isPending}>Сохранить</Button>
      </Section>
      <Section title="Отпуск">
        <p className="text-meta text-muted-foreground">Еженедельные записи на дни отпуска создаются отменёнными — серия продолжается после.</p>
        {vacations?.length ? (
          <ul className="flex flex-col gap-1.5">
            {vacations.map((v) => (
              <li key={v.id} className="bg-paper-sunk rounded-well flex items-center gap-2 px-3 py-2">
                <span className="text-control flex-1">{dayMonth(v.from)} — {dayMonth(v.to)} {v.to.slice(0, 4)}</span>
                <ConfirmButton size="icon-sm" confirmLabel="Удалить?" onConfirm={() => mut.removeVacation.mutate(v.id)}><Trash2 className="size-3.5" /></ConfirmButton>
              </li>
            ))}
          </ul>
        ) : null}
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!vac.from || !vac.to) return;
            mut.addVacation.mutate(vac, { onSuccess: () => setVac({ from: '', to: '' }), onError: (x) => toast.error(errorMessage(x)) });
          }}
        >
          <FormField label="С">{(p) => <Input {...p} type="date" value={vac.from} onChange={(e) => setVac((x) => ({ ...x, from: e.target.value }))} />}</FormField>
          <FormField label="По">{(p) => <Input {...p} type="date" value={vac.to} onChange={(e) => setVac((x) => ({ ...x, to: e.target.value }))} />}</FormField>
          <Button type="submit" variant="secondary" disabled={!vac.from || !vac.to}>Добавить отпуск</Button>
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
    <Section title="Услуги">
      <p className="text-meta text-muted-foreground">Услуги подставляют цену при записи. Новые услуги появляются и сами, когда вы вписываете их в запись.</p>
      {data?.length ? <ul className="flex flex-col gap-1.5">{data.map((s) => <ServiceRow key={s.id} s={s} />)}</ul> : null}
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const p = price.trim() ? parseMoney(price) : null;
          if (price.trim() && p == null) return toast.error('Цена — число');
          mut.addService.mutate({ name, priceMinor: p }, { onSuccess: () => { setName(''); setPrice(''); }, onError: (x) => toast.error(errorMessage(x)) });
        }}
      >
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Название" aria-label="Название услуги" className="min-w-40 flex-1" />
        <Input value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Цена" inputMode="decimal" aria-label="Цена" className="w-28" />
        <Button type="submit" variant="secondary" disabled={!name.trim()}>Добавить</Button>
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
      {s.archived ? <Pill>скрыта</Pill> : null}
      <Input
        value={price}
        onChange={(e) => setPrice(e.target.value)}
        onBlur={() => {
          const p = price.trim() ? parseMoney(price) : null;
          if (price.trim() && p == null) return setPrice(moneyInput(s.priceMinor));
          if (p !== s.priceMinor) mut.updateService.mutate({ id: s.id, priceMinor: p });
        }}
        inputMode="decimal"
        aria-label={`Цена: ${s.name}`}
        className="h-8 w-24 text-right"
      />
      <Button variant="ghost" size="sm" onClick={() => mut.updateService.mutate({ id: s.id, archived: !s.archived })}>{s.archived ? 'Показать' : 'Скрыть'}</Button>
      <ConfirmButton size="icon-sm" confirmLabel="Удалить?" onConfirm={() => mut.removeService.mutate(s.id)}><Trash2 className="size-3.5" /></ConfirmButton>
    </li>
  );
}

function Appearance(): ReactNode {
  const { theme, setTheme } = useTheme();
  const { data: s } = useSettings();
  const update = useUpdateSettings();
  const [price, setPrice] = useState('');
  useEffect(() => {
    if (s) setPrice(moneyInput(s.defaultPriceMinor));
  }, [s]);
  if (!s) return <Skeleton className="rounded-card h-60" />;
  const save = (patch: Parameters<typeof update.mutate>[0]) => update.mutate(patch, { onError: (x) => toast.error(errorMessage(x)) });
  const pickTheme = (t: Theme) => {
    setTheme(t);
    save({ theme: t });
  };
  return (
    <div className="flex flex-col gap-4">
      <Section title="Тема">
        <div className="flex gap-1.5">
          {([['light', 'Светлая'], ['dark', 'Тёмная'], ['system', 'Как в системе']] as [Theme, string][]).map(([t, l]) => (
            <ToggleChip key={t} on={theme === t} onClick={() => pickTheme(t)}>{l}</ToggleChip>
          ))}
        </div>
      </Section>
      <Section title="Работа">
        <LabeledSwitch label="Домашний режим" hint="Раздел «Дом» для личных трат" checked={s.homeMode} onCheckedChange={(v) => save({ homeMode: v })} />
        <div className="grid max-w-xl gap-3 sm:grid-cols-2">
          <FormField label="Цена сессии по умолчанию, BYN">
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
          <FormField label="Часовой пояс">
            {(p) => (
              <Select
                {...p}
                title="Часовой пояс"
                value={s.timezone}
                onValueChange={(tz) => save({ timezone: tz })}
                options={[...new Set([s.timezone, ...TIMEZONES])].map((tz) => ({ value: tz, label: tz.replace('_', ' ') }))}
              />
            )}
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
  const stateLabel = { trial: 'Пробный период', active: 'Активна', expiring: 'Скоро закончится', expired: 'Закончилась' } as const;
  const tone = { trial: 'info', active: 'success', expiring: 'warning', expired: 'danger' } as const;
  return (
    <div className="flex flex-col gap-4">
      <Section title="Подписка">
        {sub ? (
          <>
            <div className="flex items-center gap-2">
              <Pill tone={tone[sub.state]}>{stateLabel[sub.state]}</Pill>
              {sub.planKey ? <span className="text-meta text-muted-foreground">тариф: {plans?.find((p) => p.key === sub.planKey)?.title ?? sub.planKey}</span> : null}
            </div>
            <div className="grid grid-cols-2 gap-2 sm:max-w-md">
              <StatTile label="Действует до" value={new Date(sub.expiresAt).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })} />
              <StatTile label="Осталось дней" value={sub.daysLeft} />
            </div>
            {sub.state === 'expired' ? <Notice surface="well" tone="error">Данные доступны только для чтения, пока подписка не продлена.</Notice> : null}
          </>
        ) : (
          <Notice surface="well">Подписка не оформлена.</Notice>
        )}
      </Section>
      <Section title="Тарифы">
        <div className="grid gap-2 sm:grid-cols-3">
          {plans?.map((p) => (
            <div key={p.key} className="bg-paper-sunk rounded-well flex flex-col gap-1 p-4">
              <span className="text-title font-semibold">{p.title}</span>
              <span className="text-section font-bold tabular-nums">{formatMoney(p.priceMinor, p.currency)}</span>
            </div>
          ))}
        </div>
        <p className="text-meta text-muted-foreground">Для продления свяжитесь с администратором.</p>
      </Section>
    </div>
  );
}
