import { ConsentHint } from '@/widgets/practice/client-time';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { Archive, ArchiveRestore, CalendarPlus, FileText, Pencil, Sparkles, Trash2 } from 'lucide-react';
import { ArchiveReason, type ClientDetail, type SessionMode } from '@psynote/contracts';
import { ARCHIVE_REASON_LABEL, SESSION_MODE_LABEL } from '@/shared/lib/labels';
import { useClient, useClientMutations } from '@/entities/practice/api';
import { PageHeader } from '@/shared/data-ui/PageHeader';
import { errorMessage } from '@/shared/api/errors';
import { dayMonth, localToday } from '@/shared/lib/dates';
import { formatMoney, moneyInput, parseMoney, withCurrency } from '@/shared/lib/money';
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  FormField,
  Input,
  Notice,
  Select,
  Skeleton,
  StatTile,
  Textarea,
  ToggleChip,
  toast,
  DateField,
  TimezoneSelect,
  useMediaQuery,
} from '@/shared/ui';
import { ConfirmButton, Page, Pill, Tabs } from '@/shared/ui-ext';
import { HistoryTab, NotesTab, PackagesTab, TechniquesTab } from './ClientTabs';
import { ProgressTab } from './ClientProgress';
import { ClientsSidebar } from './ClientsSidebar';
import { tx } from '@/shared/i18n';

type Tab = 'history' | 'progress' | 'techniques' | 'notes' | 'packages';
const TABS: { value: Tab; label: string }[] = [
  { value: 'packages', label: tx('Абонементы') },
  { value: 'history', label: tx('История') },
  { value: 'progress', label: tx('Прогресс') },
  { value: 'techniques', label: tx('Техники') },
  { value: 'notes', label: tx('Заметки') },
];

export default function ClientPage(): ReactNode {
  const { id = '' } = useParams();
  // Wide screens: the list on the left, the card on the right (switch clients without going back).
  const wide = useMediaQuery('(min-width: 1180px)');
  if (!wide) return <ClientView key={id} />;
  return (
    <div className="grid grid-cols-[260px_minmax(0,1fr)] items-start gap-4">
      <ClientsSidebar activeId={id} />
      <ClientView key={id} />
    </div>
  );
}

function ClientView(): ReactNode {
  const { id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const tab = (TABS.find((t) => t.value === params.get('tab'))?.value ?? TABS[0]!.value) as Tab;
  const { data: c, isLoading, error } = useClient(id);
  const mut = useClientMutations(id);
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [archiving, setArchiving] = useState(false);

  if (isLoading)
    return (
      <Page>
        <Skeleton className="rounded-card h-[36rem]" />
      </Page>
    );
  if (error || !c)
    return (
      <Page>
        <PageHeader title={tx('Клиент')} back={{ to: '/clients', label: tx('Клиенты') }} />
        <Notice tone="error">{tx('Клиент не найден')}</Notice>
      </Page>
    );

  return (
    <Page>
      <PageHeader
        title={c.name}
        back={{ to: '/clients', label: tx('Клиенты') }}
        meta={
          c.archive ? (
            <Pill>
              {tx('Архив ·')} {ARCHIVE_REASON_LABEL[c.archive.reason]}
            </Pill>
          ) : (
            SESSION_MODE_LABEL[c.mode]
          )
        }
        actions={
          <>
            <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
              <Pencil className="size-4" /> {tx('Изменить')}
            </Button>
            {c.archive ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  mut.unarchive.mutate(undefined, {
                    onSuccess: () => toast.success(tx('Клиент возвращён из архива')),
                  })
                }
              >
                <ArchiveRestore className="size-4" /> {tx('Вернуть')}
              </Button>
            ) : (
              <Button variant="ghost" size="sm" onClick={() => setArchiving(true)}>
                <Archive className="size-4" /> {tx('В архив')}
              </Button>
            )}
            <Button asChild variant="ghost" size="sm">
              <Link to={`/clients/${c.id}/documentation`}>
                <FileText className="size-4" /> {tx('Документация')}
              </Link>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link to={c.request ? `/techniques?q=${encodeURIComponent(c.request)}` : '/techniques'}>
                <Sparkles className="size-4" /> {tx('Подобрать техники')}
              </Link>
            </Button>
            {!c.archive ? (
              <Button asChild>
                <Link to={`/sessions/new?clientId=${c.id}`}>
                  <CalendarPlus className="size-4" /> {tx('Записать')}
                </Link>
              </Button>
            ) : null}
          </>
        }
      />

      <section className="bg-paper rounded-card shadow-paper flex flex-col gap-4 p-4 sm:p-5">
        {(c.contact || c.request) && (
          <div className="grid gap-3 sm:grid-cols-2">
            {c.contact ? (
              <div>
                <p className="text-caption text-muted-foreground">{tx('Контакт')}</p>
                <p className="text-body break-words">{c.contact}</p>
              </div>
            ) : null}
            {c.request ? (
              <div>
                <p className="text-caption text-muted-foreground">{tx('Запрос')}</p>
                <p className="text-body whitespace-pre-line">{c.request}</p>
              </div>
            ) : null}
          </div>
        )}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          <StatTile label={tx('Встреч')} value={c.stats.sessionsDone} />
          <StatTile label={tx('Получено')} value={formatMoney(c.stats.paidMinor)} />
          <StatTile
            label={tx('Не оплачено')}
            value={
              <span className={c.stats.debtMinor ? 'text-warn' : ''}>{formatMoney(c.stats.debtMinor)}</span>
            }
          />
          <StatTile
            label={tx('Первая встреча')}
            value={c.stats.firstDate ? dayMonth(c.stats.firstDate) : '—'}
          />
          <StatTile label={tx('Последняя')} value={c.stats.lastDate ? dayMonth(c.stats.lastDate) : '—'} />
        </div>
        {c.archive?.summary ? (
          <Notice surface="well">
            {tx('Итоги:')} {c.archive.summary}
          </Notice>
        ) : null}
      </section>

      <Tabs tabs={TABS} value={tab} onChange={(v) => setParams({ tab: v }, { replace: true })} />
      {tab === 'history' && <HistoryTab clientId={id} />}
      {tab === 'progress' && <ProgressTab client={c} />}
      {tab === 'techniques' && <TechniquesTab clientId={id} />}
      {tab === 'notes' && <NotesTab clientId={id} />}
      {tab === 'packages' && <PackagesTab client={c} />}

      <div className="flex justify-end">
        <ConfirmButton
          confirmLabel={tx('Удалить клиента и все его записи?')}
          onConfirm={() => mut.remove.mutate(undefined, { onSuccess: () => navigate('/clients') })}
        >
          <Trash2 className="size-4" /> {tx('Удалить клиента')}
        </ConfirmButton>
      </div>

      <EditClientDialog client={c} open={editing} onOpenChange={setEditing} />
      <ArchiveDialog clientId={c.id} open={archiving} onOpenChange={setArchiving} />
    </Page>
  );
}

function EditClientDialog({
  client,
  open,
  onOpenChange,
}: {
  client: ClientDetail;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}): ReactNode {
  const mut = useClientMutations(client.id);
  const [f, setF] = useState(() => ({
    name: client.name,
    contact: client.contact,
    request: client.request,
    mode: client.mode as SessionMode,
    timezone: client.timezone,
    count: String(client.priorHistory.count),
    received: moneyInput(client.priorHistory.receivedMinor),
    debt: moneyInput(client.priorHistory.debtMinor),
  }));
  const set = (k: 'name' | 'contact' | 'request' | 'count' | 'received' | 'debt') => (v: string) =>
    setF((x) => ({ ...x, [k]: v }));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    mut.update.mutate(
      {
        name: f.name,
        contact: f.contact,
        request: f.request,
        mode: f.mode,
        timezone: f.timezone,
        priorHistory: {
          count: Math.max(0, parseInt(f.count, 10) || 0),
          receivedMinor: parseMoney(f.received || '0') ?? 0,
          debtMinor: parseMoney(f.debt || '0') ?? 0,
          last: client.priorHistory.last,
        },
      },
      { onSuccess: () => onOpenChange(false), onError: (x) => toast.error(errorMessage(x)) },
    );
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{tx('Данные клиента')}</DialogTitle>
          </DialogHeader>
          <FormField label={tx('Имя')} required>
            {(p) => <Input {...p} value={f.name} onChange={(e) => set('name')(e.target.value)} />}
          </FormField>
          <FormField label={tx('Контакт')}>
            {(p) => <Input {...p} value={f.contact} onChange={(e) => set('contact')(e.target.value)} />}
          </FormField>
          <FormField label={tx('Запрос')}>
            {(p) => (
              <Textarea {...p} rows={3} value={f.request} onChange={(e) => set('request')(e.target.value)} />
            )}
          </FormField>
          <div className="flex gap-1.5">
            {(['online', 'offline'] as const).map((m) => (
              <ToggleChip key={m} on={f.mode === m} onClick={() => setF((x) => ({ ...x, mode: m }))}>
                {SESSION_MODE_LABEL[m]}
              </ToggleChip>
            ))}
          </div>
          <FormField
            label={tx('Часовой пояс клиента')}
            hint={tx('Если клиент живёт в другом поясе — покажем его время у записей')}
          >
            {(p) => (
              <TimezoneSelect
                {...p}
                allowSame
                value={f.timezone}
                onChange={(tz) => setF((x) => ({ ...x, timezone: tz }))}
              />
            )}
          </FormField>
          <ConsentHint />
          <fieldset className="border-line flex flex-col gap-3 border-t pt-4">
            <legend className="text-item font-semibold">{tx('До PsyNote')}</legend>
            <p className="text-caption text-muted-foreground">
              {tx('Встречи и деньги до начала учёта в приложении — входят в статистику клиента.')}
            </p>
            <div className="grid grid-cols-3 gap-3">
              <FormField label={tx('Встреч')}>
                {(p) => (
                  <Input
                    {...p}
                    inputMode="numeric"
                    value={f.count}
                    onChange={(e) => set('count')(e.target.value)}
                  />
                )}
              </FormField>
              <FormField label={withCurrency(tx('Получено'))}>
                {(p) => (
                  <Input
                    {...p}
                    inputMode="decimal"
                    value={f.received}
                    onChange={(e) => set('received')(e.target.value)}
                  />
                )}
              </FormField>
              <FormField label={withCurrency(tx('Долг'))}>
                {(p) => (
                  <Input
                    {...p}
                    inputMode="decimal"
                    value={f.debt}
                    onChange={(e) => set('debt')(e.target.value)}
                  />
                )}
              </FormField>
            </div>
          </fieldset>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              {tx('Отмена')}
            </Button>
            <Button type="submit" disabled={mut.update.isPending}>
              {tx('Сохранить')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ArchiveDialog({
  clientId,
  open,
  onOpenChange,
}: {
  clientId: string;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}): ReactNode {
  const mut = useClientMutations(clientId);
  const [reason, setReason] = useState<ArchiveReason>('goal_reached');
  const [summary, setSummary] = useState('');
  const [date, setDate] = useState(localToday());
  const submit = (e: FormEvent) => {
    e.preventDefault();
    mut.archive.mutate(
      { date, reason, summary },
      {
        onSuccess: () => {
          onOpenChange(false);
          toast.success(tx('Клиент в архиве, еженедельные записи остановлены'));
        },
        onError: (x) => toast.error(errorMessage(x)),
      },
    );
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{tx('Завершить работу')}</DialogTitle>
          </DialogHeader>
          <FormField label={tx('Причина')}>
            {(p) => (
              <Select
                {...p}
                title={tx('Причина')}
                value={reason}
                onValueChange={setReason}
                options={ArchiveReason.options.map((r) => ({ value: r, label: ARCHIVE_REASON_LABEL[r] }))}
              />
            )}
          </FormField>
          <FormField label={tx('Дата')}>
            {(p) => <DateField {...p} value={date} onChange={(v) => setDate(v)} />}
          </FormField>
          <FormField label={tx('Итоги работы')}>
            {(p) => <Textarea {...p} rows={3} value={summary} onChange={(e) => setSummary(e.target.value)} />}
          </FormField>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              {tx('Отмена')}
            </Button>
            <Button type="submit" disabled={mut.archive.isPending}>
              {tx('В архив')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
