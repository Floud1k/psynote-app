import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { Plus, UserRound, Users } from 'lucide-react';
import { SESSION_MODE_LABEL, type ClientSummary, type SessionMode } from '@psynote/contracts';
import { useClients, useCreateClient } from '@/entities/practice/api';
import { PageHeader } from '@/shared/data-ui/PageHeader';
import { errorMessage } from '@/shared/api/errors';
import { dayMonth } from '@/shared/lib/dates';
import { formatMoney } from '@/shared/lib/money';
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
} from '@/shared/ui';
import { Page, Pill } from '@/shared/ui-ext';

type Filter = 'all' | 'debt' | 'archived';

export function filterClients(list: ClientSummary[], filter: Filter): ClientSummary[] {
  if (filter === 'debt') return list.filter((c) => c.debtMinor > 0);
  if (filter === 'archived') return list.filter((c) => c.archived);
  return list;
}

export default function ClientsPage(): ReactNode {
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [creating, setCreating] = useState(false);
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
        title="Клиенты"
        meta={data ? `${list.length}` : undefined}
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus className="size-4" /> Новый клиент
          </Button>
        }
      />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchField
          value={q}
          onChange={setQ}
          placeholder="Имя, запрос или текст заметок (от 3 букв)"
          label="Поиск клиентов"
          maxLength={200}
          className="sm:max-w-md"
        />
        <div className="flex gap-1.5">
          <ToggleChip on={filter === 'all'} onClick={() => setFilter('all')}>Все</ToggleChip>
          <ToggleChip on={filter === 'debt'} onClick={() => setFilter('debt')}>
            Должны{debtCount && filter !== 'archived' ? ` · ${debtCount}` : ''}
          </ToggleChip>
          <ToggleChip on={filter === 'archived'} onClick={() => setFilter('archived')}>Архив</ToggleChip>
        </div>
      </div>

      <section className="bg-paper rounded-card shadow-paper p-2 sm:p-3">
        {isLoading ? (
          <Skeleton className="h-64" />
        ) : list.length ? (
          <ul className="divide-line flex flex-col divide-y">
            {list.map((c) => (
              <li key={c.id}>
                <Link to={`/clients/${c.id}`} className="hover:bg-paper-sunk rounded-well flex items-center gap-3 px-3 py-3 transition-colors">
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
                            `${c.sessionsDone} встреч`,
                            c.nextSession ? `следующая ${dayMonth(c.nextSession.date)} в ${c.nextSession.time}` : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                    </span>
                  </span>
                  {c.archived ? <Pill>Архив</Pill> : null}
                  {c.debtMinor > 0 ? <Pill tone="warning">Долг {formatMoney(c.debtMinor)}</Pill> : null}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={<Users className="size-6" />}
            title={query ? 'Никого не нашли' : filter === 'archived' ? 'Архив пуст' : 'Клиентов пока нет'}
            description={query ? 'Попробуйте другое слово' : undefined}
            action={!query ? <Button onClick={() => setCreating(true)}>Добавить клиента</Button> : undefined}
          />
        )}
      </section>
      <CreateClientDialog open={creating} onOpenChange={setCreating} />
    </Page>
  );
}

export function CreateClientDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }): ReactNode {
  const create = useCreateClient();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [request, setRequest] = useState('');
  const [mode, setMode] = useState<SessionMode>('online');
  const [err, setErr] = useState<string>();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setErr('Укажите имя');
    create.mutate(
      { name, contact, request, mode, timezone: null },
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
              <UserRound className="size-5" /> Новый клиент
            </DialogTitle>
          </DialogHeader>
          <FormField label="Имя" required error={err}>
            {(p) => <Input {...p} value={name} onChange={(e) => setName(e.target.value)} autoFocus />}
          </FormField>
          <FormField label="Контакт" hint="Телефон, Telegram, email">
            {(p) => <Input {...p} value={contact} onChange={(e) => setContact(e.target.value)} />}
          </FormField>
          <FormField label="Запрос">
            {(p) => <Textarea {...p} rows={3} value={request} onChange={(e) => setRequest(e.target.value)} />}
          </FormField>
          <div className="flex gap-1.5">
            {(['online', 'offline'] as const).map((m) => (
              <ToggleChip key={m} on={mode === m} onClick={() => setMode(m)}>
                {SESSION_MODE_LABEL[m]}
              </ToggleChip>
            ))}
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Отмена</Button>
            <Button type="submit" disabled={create.isPending}>Создать</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
