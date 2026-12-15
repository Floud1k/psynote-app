import { ConsentHint } from '@/widgets/practice/client-time';
import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { LayoutList, Plus, Rows3, UserRound, Users } from 'lucide-react';
import { type ClientSummary, type SessionMode } from '@psynote/contracts';
import { SESSION_MODE_LABEL } from '@/shared/lib/labels';
import { useClients, useCreateClient } from '@/entities/practice/api';
import { PageHeader } from '@/shared/data-ui/PageHeader';
import { errorMessage } from '@/shared/api/errors';
import { dayMonth } from '@/shared/lib/dates';
import { formatMoney } from '@/shared/lib/money';
import { plural } from '@/shared/lib/plural';
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  FormField,
  Input,
  SearchField,
  Skeleton,
  Textarea,
  ToggleChip,
  TimezoneSelect,
} from '@/shared/ui';
import { Page, Pill } from '@/shared/ui-ext';
import { tx } from '@/shared/i18n';

type Filter = 'all' | 'debt' | 'archived';

export function filterClients(list: ClientSummary[], filter: Filter): ClientSummary[] {
  if (filter === 'debt') return list.filter((c) => c.debtMinor > 0);
  if (filter === 'archived') return list.filter((c) => c.archived);
  return list;
}

const COMPACT_KEY = 'psynote.clients.compact';

/** One-line rows for long client lists; the choice is kept on this device. */
function useCompactList(): [boolean, () => void] {
  const [compact, setCompact] = useState(() => {
    try {
      return localStorage.getItem(COMPACT_KEY) === '1';
    } catch {
      return false;
    }
  });
  const toggle = () =>
    setCompact((v) => {
      try {
        localStorage.setItem(COMPACT_KEY, v ? '0' : '1');
      } catch {
        // private mode: not remembered
      }
      return !v;
    });
  return [compact, toggle];
}

export default function ClientsPage(): ReactNode {
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [creating, setCreating] = useState(false);
  const [compact, toggleCompact] = useCompactList();
  const query = q.trim();
  const { data, isLoading } = useClients({
    ...(query ? { q: query } : {}),
    status: filter === 'archived' ? 'archived' : 'active',
    searchNotes: query.length >= 3,
  });
  const list = useMemo(() => filterClients(data ?? [], filter), [data, filter]);
  const debtCount = (data ?? []).filter((c) => c.debtMinor > 0).length;

  return (
    <Page>
      <PageHeader
        title={tx('Клиенты')}
        meta={data ? `${list.length}` : undefined}
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus className="size-4" /> {tx('Новый клиент')}
          </Button>
        }
      />
      {/* One row from md up; below, the search has its own line and the toggle never runs over the chips. */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <SearchField
          value={q}
          onChange={setQ}
          placeholder={tx('Имя, запрос или текст заметок (от 3 букв)')}
          label={tx('Поиск клиентов')}
          maxLength={200}
          className="min-w-0 md:max-w-md md:flex-1"
        />
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <div className="flex min-w-0 flex-wrap gap-1.5">
            <ToggleChip on={filter === 'all'} onClick={() => setFilter('all')}>
              {tx('Все')}
            </ToggleChip>
            <ToggleChip on={filter === 'debt'} onClick={() => setFilter('debt')}>
              {tx('Не оплачено')}
              {debtCount && filter !== 'archived' ? ` · ${debtCount}` : ''}
            </ToggleChip>
            <ToggleChip on={filter === 'archived'} onClick={() => setFilter('archived')}>
              {tx('Архив')}
            </ToggleChip>
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            className="ml-auto shrink-0"
            aria-pressed={compact}
            aria-label={compact ? tx('Подробный список') : tx('Компактный список')}
            title={compact ? tx('Подробный список') : tx('Компактный список')}
            onClick={toggleCompact}
          >
            {compact ? <LayoutList className="size-4" /> : <Rows3 className="size-4" />}
          </Button>
        </div>
      </div>

      <section className="bg-paper rounded-card shadow-paper p-2 sm:p-3">
        {isLoading ? (
          <Skeleton className="h-64" />
        ) : list.length ? (
          <ul className="divide-line flex flex-col divide-y">
            {list.map((c) =>
              compact ? (
                // Compact: one line per client — name, next meeting, unpaid — for long lists.
                <li key={c.id}>
                  <Link
                    to={`/clients/${c.id}`}
                    className="hover:bg-paper-sunk rounded-well flex items-center gap-3 px-3 py-1.5 transition-colors"
                  >
                    <span className="text-control min-w-0 flex-1 truncate font-semibold">{c.name}</span>
                    <span className="text-caption text-muted-foreground hidden shrink-0 sm:inline">
                      {c.nextSession ? `${dayMonth(c.nextSession.date)}, ${c.nextSession.time}` : '—'}
                    </span>
                    {c.archived ? <Pill>{tx('Архив')}</Pill> : null}
                    {c.debtMinor > 0 ? <Pill tone="warning">{formatMoney(c.debtMinor)}</Pill> : null}
                  </Link>
                </li>
              ) : (
                <li key={c.id}>
                  <Link
                    to={`/clients/${c.id}`}
                    className="hover:bg-paper-sunk rounded-well flex items-center gap-3 px-3 py-3 transition-colors"
                  >
                    <span className="bg-cta/12 text-cta grid size-10 shrink-0 place-items-center rounded-full font-semibold">
                      {c.name.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-item truncate font-semibold">{c.name}</span>
                      <span className="text-caption text-muted-foreground truncate">
                        {c.match
                          ? c.match
                          : [
                              SESSION_MODE_LABEL[c.mode],
                              `${c.sessionsDone} ${plural(c.sessionsDone, ['встреча', 'встречи', 'встреч'])}`,
                              c.sessionsPlanned
                                ? tx('запланировано {{v0}}', { v0: c.sessionsPlanned })
                                : null,
                              c.nextSession
                                ? tx('следующая {{v0}} в {{v1}}', {
                                    v0: dayMonth(c.nextSession.date),
                                    v1: c.nextSession.time,
                                  })
                                : null,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                      </span>
                    </span>
                    {c.archived ? <Pill>{tx('Архив')}</Pill> : null}
                    {c.debtMinor > 0 ? (
                      <Pill tone="warning">
                        {tx('Не оплачено')} {formatMoney(c.debtMinor)}
                      </Pill>
                    ) : null}
                  </Link>
                </li>
              ),
            )}
          </ul>
        ) : (
          <EmptyState
            icon={<Users className="size-6" />}
            title={
              query
                ? tx('Никого не нашли')
                : filter === 'archived'
                  ? tx('Архив пуст')
                  : filter === 'debt'
                    ? tx('Все встречи оплачены')
                    : tx('Клиентов пока нет')
            }
            description={query ? tx('Попробуйте другое слово') : undefined}
            action={
              // Adding a client only makes sense from the full list, not from "unpaid" or the archive.
              !query && filter === 'all' ? (
                <Button onClick={() => setCreating(true)}>{tx('Добавить клиента')}</Button>
              ) : undefined
            }
          />
        )}
      </section>
      <CreateClientDialog open={creating} onOpenChange={setCreating} />
    </Page>
  );
}

export function CreateClientDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}): ReactNode {
  const create = useCreateClient();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [request, setRequest] = useState('');
  const [mode, setMode] = useState<SessionMode>('online');
  const [timezone, setTimezone] = useState<string | null>(null);
  const [err, setErr] = useState<string>();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setErr(tx('Укажите имя'));
    create.mutate(
      { name, contact, request, mode, timezone },
      {
        onSuccess: (c) => {
          onOpenChange(false);
          setName('');
          setContact('');
          setRequest('');
          navigate(`/clients/${c.id}`);
        },
        onError: (x) => setErr(errorMessage(x)),
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserRound className="size-5" /> {tx('Новый клиент')}
            </DialogTitle>
          </DialogHeader>
          <FormField label={tx('Имя')} required error={err}>
            {(p) => <Input {...p} value={name} onChange={(e) => setName(e.target.value)} autoFocus />}
          </FormField>
          <FormField label={tx('Контакт')} hint={tx('Телефон, Telegram, email')}>
            {(p) => <Input {...p} value={contact} onChange={(e) => setContact(e.target.value)} />}
          </FormField>
          <FormField label={tx('Запрос')}>
            {(p) => <Textarea {...p} rows={3} value={request} onChange={(e) => setRequest(e.target.value)} />}
          </FormField>
          <div className="flex gap-1.5">
            {(['online', 'offline'] as const).map((m) => (
              <ToggleChip key={m} on={mode === m} onClick={() => setMode(m)}>
                {SESSION_MODE_LABEL[m]}
              </ToggleChip>
            ))}
          </div>
          <FormField
            label={tx('Часовой пояс клиента')}
            hint={tx('Если клиент живёт в другом поясе — покажем его время у записей')}
          >
            {(p) => <TimezoneSelect {...p} allowSame value={timezone} onChange={setTimezone} />}
          </FormField>
          <ConsentHint />
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              {tx('Отмена')}
            </Button>
            <Button type="submit" disabled={create.isPending}>
              {tx('Создать')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
