import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { Archive, ArchiveRestore, CalendarPlus, Pencil, Sparkles, Trash2 } from 'lucide-react';
import {
  ARCHIVE_REASON_LABEL,
  ArchiveReason,
  SESSION_MODE_LABEL,
  type ClientDetail,
  type SessionMode,
} from '@psynote/contracts';
import { useClient, useClientMutations } from '@/entities/practice/api';
import { PageHeader } from '@/shared/data-ui/PageHeader';
import { errorMessage } from '@/shared/api/errors';
import { dayMonth, localToday } from '@/shared/lib/dates';
import { formatMoney, moneyInput, parseMoney } from '@/shared/lib/money';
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
} from '@/shared/ui';
import { ConfirmButton, Page, Pill, Tabs } from '@/shared/ui-ext';
import { HistoryTab, NotesTab, PackagesTab, TechniquesTab } from './ClientTabs';
import { ProgressTab } from './ClientProgress';

type Tab = 'history' | 'progress' | 'techniques' | 'notes' | 'packages';
const TABS: { value: Tab; label: string }[] = [
  { value: 'history', label: 'История' },
  { value: 'progress', label: 'Прогресс' },
  { value: 'techniques', label: 'Техники' },
  { value: 'notes', label: 'Заметки' },
  { value: 'packages', label: 'Пакеты' },
];

export default function ClientPage(): ReactNode {
  const { id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const tab = (TABS.find((t) => t.value === params.get('tab'))?.value ?? 'history') as Tab;
  const { data: c, isLoading, error } = useClient(id);
  const mut = useClientMutations(id);
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [archiving, setArchiving] = useState(false);

  if (isLoading) return <Page><Skeleton className="rounded-card h-[36rem]" /></Page>;
  if (error || !c)
    return (
      <Page>
        <PageHeader title="Клиент" back={{ to: '/clients', label: 'Клиенты' }} />
        <Notice tone="error">Клиент не найден</Notice>
      </Page>
    );

  return (
    <Page>
      <PageHeader
        title={c.name}
        back={{ to: '/clients', label: 'Клиенты' }}
        meta={c.archive ? <Pill>Архив · {ARCHIVE_REASON_LABEL[c.archive.reason]}</Pill> : SESSION_MODE_LABEL[c.mode]}
        actions={
          <>
            <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
              <Pencil className="size-4" /> Изменить
            </Button>
            {c.archive ? (
              <Button variant="ghost" size="sm" onClick={() => mut.unarchive.mutate(undefined, { onSuccess: () => toast.success('Клиент возвращён из архива') })}>
                <ArchiveRestore className="size-4" /> Вернуть
              </Button>
            ) : (
              <Button variant="ghost" size="sm" onClick={() => setArchiving(true)}>
                <Archive className="size-4" /> В архив
              </Button>
            )}
            <Button asChild variant="ghost" size="sm">
              <Link to={c.request ? `/techniques?q=${encodeURIComponent(c.request)}` : '/techniques'}>
                <Sparkles className="size-4" /> Подобрать техники
              </Link>
            </Button>
            {!c.archive ? (
              <Button asChild>
                <Link to={`/sessions/new?clientId=${c.id}`}>
                  <CalendarPlus className="size-4" /> Записать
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
                <p className="text-caption text-muted-foreground">Контакт</p>
                <p className="text-body break-words">{c.contact}</p>
              </div>
            ) : null}
            {c.request ? (
              <div>
                <p className="text-caption text-muted-foreground">Запрос</p>
                <p className="text-body whitespace-pre-line">{c.request}</p>
              </div>
            ) : null}
          </div>
        )}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          <StatTile label="Встреч" value={c.stats.sessionsDone} />
          <StatTile label="Получено" value={formatMoney(c.stats.paidMinor)} />
          <StatTile label="Долг" value={<span className={c.stats.debtMinor ? 'text-warn' : ''}>{formatMoney(c.stats.debtMinor)}</span>} />
          <StatTile label="Первая встреча" value={c.stats.firstDate ? dayMonth(c.stats.firstDate) : '—'} />
          <StatTile label="Последняя" value={c.stats.lastDate ? dayMonth(c.stats.lastDate) : '—'} />
        </div>
        {c.archive?.summary ? <Notice surface="well">Итоги: {c.archive.summary}</Notice> : null}
      </section>

      <Tabs tabs={TABS} value={tab} onChange={(v) => setParams({ tab: v }, { replace: true })} />
      {tab === 'history' && <HistoryTab clientId={id} />}
      {tab === 'progress' && <ProgressTab client={c} />}
      {tab === 'techniques' && <TechniquesTab clientId={id} />}
      {tab === 'notes' && <NotesTab clientId={id} />}
      {tab === 'packages' && <PackagesTab client={c} />}

      <div className="flex justify-end">
        <ConfirmButton
          confirmLabel="Удалить клиента и все его записи?"
          onConfirm={() => mut.remove.mutate(undefined, { onSuccess: () => navigate('/clients') })}
        >
          <Trash2 className="size-4" /> Удалить клиента
        </ConfirmButton>
      </div>

      <EditClientDialog client={c} open={editing} onOpenChange={setEditing} />
      <ArchiveDialog clientId={c.id} open={archiving} onOpenChange={setArchiving} />
    </Page>
  );
}

function EditClientDialog({ client, open, onOpenChange }: { client: ClientDetail; open: boolean; onOpenChange: (v: boolean) => void }): ReactNode {
  const mut = useClientMutations(client.id);
  const [f, setF] = useState(() => ({
    name: client.name,
    contact: client.contact,
    request: client.request,
    mode: client.mode as SessionMode,
    count: String(client.priorHistory.count),
    received: moneyInput(client.priorHistory.receivedMinor),
    debt: moneyInput(client.priorHistory.debtMinor),
  }));
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    mut.update.mutate(
      {
        name: f.name,
        contact: f.contact,
        request: f.request,
        mode: f.mode,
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
            <DialogTitle>Данные клиента</DialogTitle>
          </DialogHeader>
          <FormField label="Имя" required>
            {(p) => <Input {...p} value={f.name} onChange={(e) => set('name')(e.target.value)} />}
          </FormField>
          <FormField label="Контакт">{(p) => <Input {...p} value={f.contact} onChange={(e) => set('contact')(e.target.value)} />}</FormField>
          <FormField label="Запрос">{(p) => <Textarea {...p} rows={3} value={f.request} onChange={(e) => set('request')(e.target.value)} />}</FormField>
          <div className="flex gap-1.5">
            {(['online', 'offline'] as const).map((m) => (
              <ToggleChip key={m} on={f.mode === m} onClick={() => setF((x) => ({ ...x, mode: m }))}>
                {SESSION_MODE_LABEL[m]}
              </ToggleChip>
            ))}
          </div>
          <fieldset className="border-line flex flex-col gap-3 border-t pt-4">
            <legend className="text-item font-semibold">До PsyNote</legend>
            <p className="text-caption text-muted-foreground">Встречи и деньги до начала учёта в приложении — входят в статистику клиента.</p>
            <div className="grid grid-cols-3 gap-3">
              <FormField label="Встреч">{(p) => <Input {...p} inputMode="numeric" value={f.count} onChange={(e) => set('count')(e.target.value)} />}</FormField>
              <FormField label="Получено, BYN">{(p) => <Input {...p} inputMode="decimal" value={f.received} onChange={(e) => set('received')(e.target.value)} />}</FormField>
              <FormField label="Долг, BYN">{(p) => <Input {...p} inputMode="decimal" value={f.debt} onChange={(e) => set('debt')(e.target.value)} />}</FormField>
            </div>
          </fieldset>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Отмена</Button>
            <Button type="submit" disabled={mut.update.isPending}>Сохранить</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ArchiveDialog({ clientId, open, onOpenChange }: { clientId: string; open: boolean; onOpenChange: (v: boolean) => void }): ReactNode {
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
          toast.success('Клиент в архиве, еженедельные записи остановлены');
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
            <DialogTitle>Завершить работу</DialogTitle>
          </DialogHeader>
          <FormField label="Причина">
            {(p) => (
              <Select
                {...p}
                title="Причина"
                value={reason}
                onValueChange={setReason}
                options={ArchiveReason.options.map((r) => ({ value: r, label: ARCHIVE_REASON_LABEL[r] }))}
              />
            )}
          </FormField>
          <FormField label="Дата">{(p) => <Input {...p} type="date" value={date} onChange={(e) => setDate(e.target.value)} />}</FormField>
          <FormField label="Итоги работы">{(p) => <Textarea {...p} rows={3} value={summary} onChange={(e) => setSummary(e.target.value)} />}</FormField>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Отмена</Button>
            <Button type="submit" disabled={mut.archive.isPending}>В архив</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
