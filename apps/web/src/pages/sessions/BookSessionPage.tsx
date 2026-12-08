import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { ClientLocalTime } from '@/widgets/practice/client-time';
import { useOnChange } from '@/shared/lib/useSyncedState';
import { useNavigate, useSearchParams } from 'react-router';
import { Repeat } from 'lucide-react';
import { type PaymentMethod, type SessionMode } from '@psynote/contracts';
import { PAYMENT_METHOD_LABEL, SESSION_MODE_LABEL } from '@/shared/lib/labels';
import {
  useAvailability,
  useBookSession,
  useClients,
  useServices,
  useWorkSettings,
} from '@/entities/practice/api';
import { useSettings } from '@/entities/settings/api';
import { PageHeader } from '@/shared/data-ui/PageHeader';
import { errorMessage, toApiError } from '@/shared/api/errors';
import { localToday, relativeDay } from '@/shared/lib/dates';
import { moneyInput, withCurrency } from '@/shared/lib/money';
import {
  Button,
  FormField,
  Input,
  Notice,
  Select,
  ToggleChip,
  cn,
  toast,
  DateField,
  TimeField,
} from '@/shared/ui';
import { LabeledSwitch, Page, Section } from '@/shared/ui-ext';
import { buildBooking, DURATIONS, slotIsTaken, type BookingForm } from './booking';
import { tx } from '@/shared/i18n';

export default function BookSessionPage(): ReactNode {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { data: clients } = useClients({ status: 'active' });
  const { data: services } = useServices();
  const { data: work } = useWorkSettings();
  const { data: settings } = useSettings();
  const book = useBookSession();
  const today = localToday();

  const [f, setF] = useState<BookingForm>(() => ({
    clientId: params.get('clientId'),
    newClientName: '',
    date: params.get('date') ?? today,
    time: params.get('time') ?? '',
    durationMin: 50,
    price: '',
    paymentMethod: 'cash',
    serviceName: '',
    mode: 'online',
    repeatWeekly: false,
  }));
  const [error, setError] = useState<{ field: string; message: string } | null>(null);
  // null — choosing an existing client; a string — typing a new client's name.
  const [newClient, setNewClient] = useState<string | null>(null);
  const set = <K extends keyof BookingForm>(k: K, v: BookingForm[K]) => setF((x) => ({ ...x, [k]: v }));

  // Defaults once settings arrive.
  useOnChange(work, (w) => {
    if (w)
      setF((x) =>
        x.durationMin === 50 && w.defaultDurationMin !== 50 ? { ...x, durationMin: w.defaultDurationMin } : x,
      );
  });
  useOnChange(settings, (st) => {
    if (st) setF((x) => (x.price ? x : { ...x, price: moneyInput(st.defaultPriceMinor) }));
  });
  const client = clients?.find((c) => c.id === f.clientId);
  useOnChange(client, (c) => {
    if (c) setF((x) => ({ ...x, mode: c.mode }));
  });

  const { data: av } = useAvailability(
    { date: f.date, durationMin: f.durationMin },
    /^\d{4}-\d{2}-\d{2}$/.test(f.date),
  );
  const durations = useMemo(
    () => [...new Set([...DURATIONS, f.durationMin])].sort((a, b) => a - b),
    [f.durationMin],
  );

  const pickService = (name: string) => {
    const s = services?.find((x) => x.name.toLowerCase() === name.trim().toLowerCase());
    setF((x) => ({
      ...x,
      serviceName: name,
      ...(s?.priceMinor != null ? { price: moneyInput(s.priceMinor) } : {}),
    }));
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = buildBooking(f);
    if (!r.ok) return setError({ field: r.field, message: r.message });
    setError(null);
    book.mutate(r.body, {
      onSuccess: (s) => {
        toast.success(
          tx('Записано: {{v0}}, {{v1}} в {{v2}}', {
            v0: s.clientName,
            v1: relativeDay(s.date, today),
            v2: s.time,
          }),
        );
        navigate(`/sessions/${s.id}`, { replace: true });
      },
      onError: (x) => {
        const err = toApiError(x);
        setError({ field: err.code === 'SLOT_TAKEN' ? 'time' : 'form', message: errorMessage(x) });
      },
    });
  };

  const clientOptions = (clients ?? []).map((c) => ({ value: c.id, label: c.name }));
  const timeTaken = f.time ? slotIsTaken(av, f.time) : false;

  return (
    <Page>
      <PageHeader title={tx('Новая запись')} back={{ to: '/today', label: tx('Сегодня') }} />
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Section title={tx('Кто')}>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField
              label={newClient !== null ? tx('Новый клиент') : tx('Клиент')}
              error={error?.field === 'clientId' ? error.message : undefined}
              hint={newClient !== null ? tx('Карточка клиента создастся вместе с записью') : undefined}
            >
              {(p) =>
                newClient !== null ? (
                  <div className="flex gap-2">
                    <Input
                      {...p}
                      autoFocus
                      value={f.newClientName}
                      placeholder={tx('Имя и фамилия')}
                      onChange={(e) => setF((x) => ({ ...x, newClientName: e.target.value, clientId: null }))}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      className="shrink-0"
                      onClick={() => {
                        setNewClient(null);
                        setF((x) => ({ ...x, newClientName: '' }));
                      }}
                    >
                      {tx('Из списка')}
                    </Button>
                  </div>
                ) : (
                  <Select
                    {...p}
                    title={tx('Клиент')}
                    placeholder={tx('Выберите клиента')}
                    value={f.clientId ?? undefined}
                    onValueChange={(v) => setF((x) => ({ ...x, clientId: v, newClientName: '' }))}
                    options={clientOptions}
                    search={{
                      placeholder: tx('Имя'),
                      empty: tx('Никого не нашли'),
                      create: {
                        label: (q) => (q ? tx('Создать клиента «{{v0}}»', { v0: q }) : tx('Новый клиент')),
                        onCreate: (q) => {
                          setNewClient(q);
                          setF((x) => ({ ...x, clientId: null, newClientName: q }));
                        },
                      },
                    }}
                  />
                )
              }
            </FormField>
          </div>
        </Section>

        <Section title={tx('Когда')}>
          <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
            <FormField label={tx('Дата')} error={error?.field === 'date' ? error.message : undefined}>
              {(p) => <DateField {...p} value={f.date} onChange={(v) => set('date', v)} />}
            </FormField>
            <div className="flex flex-col gap-1.5">
              <span className="text-label font-medium">{tx('Длительность')}</span>
              <div className="flex flex-wrap gap-1.5">
                {durations.map((d) => (
                  <ToggleChip key={d} on={f.durationMin === d} onClick={() => set('durationMin', d)}>
                    {d} {tx('мин')}
                  </ToggleChip>
                ))}
              </div>
            </div>
          </div>
          {av?.dayOff ? (
            <Notice surface="well">
              {av.dayOff} {tx('— запись всё равно возможна.')}
            </Notice>
          ) : null}
          <div className="flex flex-col gap-1.5">
            <span className="text-label font-medium">{tx('Время')}</span>
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={tx('Время')}>
              {av?.slots.map((s) => (
                <button
                  key={s.time}
                  type="button"
                  role="radio"
                  aria-checked={f.time === s.time}
                  disabled={s.taken}
                  onClick={() => set('time', s.time)}
                  className={cn(
                    'text-control h-9 min-w-18 rounded-full px-3 font-semibold tabular-nums transition-colors',
                    f.time === s.time ? 'bg-cta text-on-cta' : 'bg-paper-sunk hover:bg-glass-fill',
                    s.taken && 'line-through opacity-40',
                  )}
                >
                  {s.time}
                </button>
              ))}
              <TimeField
                aria-label={tx('Другое время')}
                value={f.time}
                onChange={(v) => set('time', v)}
                className="h-9 w-32"
              />
            </div>
            {error?.field === 'time' ? (
              <p className="text-destructive text-xs" role="alert">
                {error.message}
              </p>
            ) : null}
            {timeTaken && error?.field !== 'time' ? (
              <p className="text-warn text-xs">{tx('Это время пересекается с другой записью')}</p>
            ) : null}
            {f.time && client ? (
              <ClientLocalTime date={f.date} time={f.time} clientTz={client.timezone} className="text-meta" />
            ) : null}
          </div>
        </Section>

        <Section title={tx('Условия')}>
          <div className="grid gap-3 sm:grid-cols-3">
            <FormField label={tx('Услуга')}>
              {(p) => (
                <>
                  <Input
                    {...p}
                    list="services-list"
                    value={f.serviceName}
                    onChange={(e) => pickService(e.target.value)}
                    placeholder={tx('Консультация')}
                  />
                  <datalist id="services-list">
                    {services
                      ?.filter((s) => !s.archived)
                      .map((s) => (
                        <option key={s.id} value={s.name} />
                      ))}
                  </datalist>
                </>
              )}
            </FormField>
            <FormField
              label={withCurrency(tx('Цена'))}
              error={error?.field === 'price' ? error.message : undefined}
            >
              {(p) => (
                <Input
                  {...p}
                  inputMode="decimal"
                  value={f.price}
                  onChange={(e) => set('price', e.target.value)}
                />
              )}
            </FormField>
            <div className="flex flex-col gap-1.5">
              <span className="text-label font-medium">{tx('Оплата')}</span>
              <div className="flex gap-1.5">
                {(['cash', 'card'] as PaymentMethod[]).map((m) => (
                  <ToggleChip key={m} on={f.paymentMethod === m} onClick={() => set('paymentMethod', m)}>
                    {PAYMENT_METHOD_LABEL[m]}
                  </ToggleChip>
                ))}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex gap-1.5">
              {(['online', 'offline'] as SessionMode[]).map((m) => (
                <ToggleChip key={m} on={f.mode === m} onClick={() => set('mode', m)}>
                  {SESSION_MODE_LABEL[m]}
                </ToggleChip>
              ))}
            </div>
            <span className="flex items-center gap-2">
              <Repeat className="text-muted-foreground size-4" aria-hidden />
              <LabeledSwitch
                label={tx('Постоянный клиент (каждую неделю)')}
                checked={f.repeatWeekly}
                onCheckedChange={(v) => set('repeatWeekly', v)}
              />
            </span>
          </div>
        </Section>

        {error?.field === 'form' ? <Notice tone="error">{error.message}</Notice> : null}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => navigate(-1)}>
            {tx('Отмена')}
          </Button>
          <Button type="submit" size="lg" disabled={book.isPending}>
            {tx('Записать')}
          </Button>
        </div>
      </form>
    </Page>
  );
}
