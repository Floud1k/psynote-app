import { useState, type FormEvent, type ReactNode } from 'react';
import { Check, Package, Pencil, Trash2 } from 'lucide-react';
import type { ClientDetail } from '@psynote/contracts';
import {
  useClientHistory,
  useClientMutations,
  useClientNotes,
  useClientTechniques,
  useMarkPaid,
} from '@/entities/practice/api';
import { errorMessage } from '@/shared/api/errors';
import { dayMonth, localToday } from '@/shared/lib/dates';
import { formatMoney, parseMoney } from '@/shared/lib/money';
import { plural } from '@/shared/lib/plural';
import { Button, EmptyState, FormField, Input, Skeleton, Textarea, toast } from '@/shared/ui';
import { ConfirmButton, Pill, Section } from '@/shared/ui-ext';
import { SessionRow } from '@/widgets/practice/session-status';

export function HistoryTab({ clientId }: { clientId: string }): ReactNode {
  const { data, isLoading } = useClientHistory(clientId);
  const markPaid = useMarkPaid();
  if (isLoading) return <Skeleton className="rounded-card h-64" />;
  return (
    <Section title="Встречи">
      {data?.length ? (
        <ul className="flex flex-col">
          {data.map((s) => (
            <SessionRow
              key={s.id}
              s={s}
              showClient={false}
              showDate={dayMonth(s.date, localToday())}
              action={
                s.timing === 'done' && s.status === 'scheduled' && !s.paid ? (
                  <Button size="icon-sm" variant="outline" aria-label="Отметить оплату" onClick={() => markPaid.mutate({ id: s.id, paid: true })}>
                    <Check className="size-4" />
                  </Button>
                ) : null
              }
            />
          ))}
        </ul>
      ) : (
        <EmptyState title="Встреч пока не было" />
      )}
    </Section>
  );
}

export function TechniquesTab({ clientId }: { clientId: string }): ReactNode {
  const { data, isLoading } = useClientTechniques(clientId);
  if (isLoading) return <Skeleton className="rounded-card h-48" />;
  return (
    <Section title="Техники в работе">
      {data?.length ? (
        <ul className="divide-line flex flex-col divide-y">
          {data.map((t) => (
            <li key={t.slug} className="flex flex-wrap items-center gap-2 py-2.5">
              <span className="text-item min-w-0 flex-1 font-medium">{t.title}</span>
              <span className="text-caption text-muted-foreground">
                {t.times} {plural(t.times, ['раз', 'раза', 'раз'])} · последний {dayMonth(t.lastDate)}
              </span>
              {t.worked ? <Pill tone="success">сработала · {t.worked}</Pill> : null}
              {t.partly ? <Pill tone="warning">частично · {t.partly}</Pill> : null}
              {t.failed ? <Pill tone="danger">нет · {t.failed}</Pill> : null}
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="Техники ещё не отмечались" description="Добавляйте их в карточке сессии" />
      )}
    </Section>
  );
}

export function NotesTab({ clientId }: { clientId: string }): ReactNode {
  const { data, isLoading } = useClientNotes(clientId);
  const mut = useClientMutations(clientId);
  const [text, setText] = useState('');
  const [date, setDate] = useState(localToday());
  const [editing, setEditing] = useState<{ id: string; text: string; date: string } | null>(null);

  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    mut.addNote.mutate({ date, text }, { onSuccess: () => setText(''), onError: (x) => toast.error(errorMessage(x)) });
  };

  return (
    <div className="flex flex-col gap-4">
      <Section title="Новая заметка">
        <form onSubmit={add} className="flex flex-col gap-3">
          <Textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="Наблюдения, гипотезы, важное о клиенте" aria-label="Текст заметки" />
          <div className="flex items-center gap-2">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-44" aria-label="Дата" />
            <Button type="submit" className="ml-auto" disabled={!text.trim() || mut.addNote.isPending}>Сохранить</Button>
          </div>
        </form>
      </Section>
      {isLoading ? (
        <Skeleton className="rounded-card h-40" />
      ) : data?.length ? (
        <ul className="flex flex-col gap-3">
          {data.map((n) => (
            <li key={n.id} className="bg-paper rounded-card shadow-paper p-4">
              {editing?.id === n.id ? (
                <form
                  className="flex flex-col gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    mut.updateNote.mutate({ noteId: n.id, date: editing.date, text: editing.text }, { onSuccess: () => setEditing(null) });
                  }}
                >
                  <Textarea rows={4} value={editing.text} onChange={(e) => setEditing({ ...editing, text: e.target.value })} aria-label="Текст" />
                  <div className="flex gap-2">
                    <Input type="date" className="w-44" value={editing.date} onChange={(e) => setEditing({ ...editing, date: e.target.value })} aria-label="Дата" />
                    <Button type="button" variant="ghost" className="ml-auto" onClick={() => setEditing(null)}>Отмена</Button>
                    <Button type="submit">Сохранить</Button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="mb-1.5 flex items-center gap-2">
                    <span className="text-caption text-muted-foreground">{dayMonth(n.date, localToday())}</span>
                    <Button variant="ghost" size="icon-sm" className="ml-auto" aria-label="Изменить" onClick={() => setEditing({ id: n.id, text: n.text, date: n.date })}>
                      <Pencil className="size-3.5" />
                    </Button>
                    <ConfirmButton size="icon-sm" confirmLabel="Удалить?" onConfirm={() => mut.removeNote.mutate(n.id)}>
                      <Trash2 className="size-3.5" />
                    </ConfirmButton>
                  </div>
                  <p className="text-body whitespace-pre-line">{n.text}</p>
                </>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="Заметок пока нет" />
      )}
    </div>
  );
}

export function PackagesTab({ client }: { client: ClientDetail }): ReactNode {
  const mut = useClientMutations(client.id);
  const [count, setCount] = useState('4');
  const [price, setPrice] = useState('');
  const [date, setDate] = useState(localToday());
  const [err, setErr] = useState<string>();

  const add = (e: FormEvent) => {
    e.preventDefault();
    const n = parseInt(count, 10);
    const p = parseMoney(price);
    if (!n || n < 1) return setErr('Сколько встреч в пакете?');
    if (p == null) return setErr('Укажите цену пакета');
    setErr(undefined);
    mut.addPackage.mutate(
      { sessionsCount: n, priceMinor: p, purchasedOn: date },
      { onSuccess: () => { setPrice(''); toast.success('Пакет добавлен'); }, onError: (x) => setErr(errorMessage(x)) },
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <Section title="Пакеты встреч">
        <p className="text-meta text-muted-foreground">
          Деньги за пакет считаются доходом в день покупки. Проведённые неоплаченные встречи после покупки списываются с пакета сами.
        </p>
        {client.packages.length ? (
          <ul className="flex flex-col gap-2">
            {client.packages.map((p) => (
              <li key={p.id} className="bg-paper-sunk rounded-well flex items-center gap-3 px-3 py-2.5">
                <Package className="text-cta size-5" aria-hidden />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-item font-semibold">
                    {p.used} из {p.sessionsCount} · {formatMoney(p.priceMinor)}
                  </span>
                  <span className="text-caption text-muted-foreground">куплен {dayMonth(p.purchasedOn, localToday())}</span>
                </span>
                {p.used >= p.sessionsCount ? <Pill>израсходован</Pill> : <Pill tone="success">осталось {p.sessionsCount - p.used}</Pill>}
                <ConfirmButton size="icon-sm" confirmLabel="Удалить?" onConfirm={() => mut.removePackage.mutate(p.id)}>
                  <Trash2 className="size-3.5" />
                </ConfirmButton>
              </li>
            ))}
          </ul>
        ) : null}
      </Section>
      <Section title="Продать пакет">
        <form onSubmit={add} className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
          <FormField label="Встреч">{(p) => <Input {...p} inputMode="numeric" value={count} onChange={(e) => setCount(e.target.value)} />}</FormField>
          <FormField label="Цена, BYN" error={err}>{(p) => <Input {...p} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />}</FormField>
          <FormField label="Дата покупки">{(p) => <Input {...p} type="date" value={date} onChange={(e) => setDate(e.target.value)} />}</FormField>
          <Button type="submit" disabled={mut.addPackage.isPending}>Добавить</Button>
        </form>
      </Section>
    </div>
  );
}
