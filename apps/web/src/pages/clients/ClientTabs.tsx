import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router';
import { CalendarPlus, Check, Package, Pencil, StickyNote, Trash2 } from 'lucide-react';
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
import { formatMoney, parseMoney, withCurrency } from '@/shared/lib/money';
import { plural } from '@/shared/lib/plural';
import { Button, EmptyState, FormField, Input, Skeleton, Textarea, toast, DateField } from '@/shared/ui';
import { ConfirmButton, Pill, Section } from '@/shared/ui-ext';
import { SessionRow } from '@/widgets/practice/session-status';
import { tx } from '@/shared/i18n';

export function HistoryTab({ clientId }: { clientId: string }): ReactNode {
  const { data, isLoading } = useClientHistory(clientId);
  const markPaid = useMarkPaid();
  if (isLoading) return <Skeleton className="rounded-card h-64" />;
  return (
    <Section title={tx('Встречи')}>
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
                  <Button
                    size="icon-sm"
                    variant="outline"
                    aria-label={tx('Отметить оплату')}
                    onClick={() => markPaid.mutate({ id: s.id, paid: true })}
                  >
                    <Check className="size-4" />
                  </Button>
                ) : null
              }
            />
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={<CalendarPlus className="size-6" />}
          title={tx('Встреч пока не было')}
          description={tx('Запишите клиента на первую встречу — здесь появится история, оплаты и заметки.')}
          action={
            <Button asChild size="sm">
              <Link to={`/sessions/new?clientId=${clientId}`}>
                <CalendarPlus className="size-4" /> {tx('Записать')}
              </Link>
            </Button>
          }
        />
      )}
    </Section>
  );
}

export function TechniquesTab({ clientId }: { clientId: string }): ReactNode {
  const { data, isLoading } = useClientTechniques(clientId);
  if (isLoading) return <Skeleton className="rounded-card h-48" />;
  return (
    <Section title={tx('Техники в работе')}>
      {data?.length ? (
        <ul className="divide-line flex flex-col divide-y">
          {data.map((t) => (
            <li key={t.slug} className="flex flex-wrap items-center gap-2 py-2.5">
              <span className="text-item min-w-0 flex-1 font-medium">{t.title}</span>
              <span className="text-caption text-muted-foreground">
                {t.times} {plural(t.times, ['раз', 'раза', 'раз'])} {tx('· последний')} {dayMonth(t.lastDate)}
              </span>
              {t.worked ? (
                <Pill tone="success">
                  {tx('сработала ·')} {t.worked}
                </Pill>
              ) : null}
              {t.partly ? (
                <Pill tone="warning">
                  {tx('частично ·')} {t.partly}
                </Pill>
              ) : null}
              {t.failed ? (
                <Pill tone="danger">
                  {tx('нет ·')} {t.failed}
                </Pill>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          title={tx('Техники ещё не отмечались')}
          description={tx('Добавляйте их в карточке сессии')}
        />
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
    mut.addNote.mutate(
      { date, text },
      { onSuccess: () => setText(''), onError: (x) => toast.error(errorMessage(x)) },
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <Section title={tx('Новая заметка')}>
        <form onSubmit={add} className="flex flex-col gap-3">
          <Textarea
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={tx('Наблюдения, гипотезы, важное о клиенте')}
            aria-label={tx('Текст заметки')}
          />
          <div className="flex items-center gap-2">
            <DateField value={date} onChange={(v) => setDate(v)} className="w-44" aria-label={tx('Дата')} />
            <Button type="submit" className="ml-auto" disabled={!text.trim() || mut.addNote.isPending}>
              {tx('Сохранить')}
            </Button>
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
                    mut.updateNote.mutate(
                      { noteId: n.id, date: editing.date, text: editing.text },
                      { onSuccess: () => setEditing(null) },
                    );
                  }}
                >
                  <Textarea
                    rows={4}
                    value={editing.text}
                    onChange={(e) => setEditing({ ...editing, text: e.target.value })}
                    aria-label={tx('Текст')}
                  />
                  <div className="flex gap-2">
                    <DateField
                      className="w-44"
                      value={editing.date}
                      onChange={(v) => setEditing({ ...editing, date: v })}
                      aria-label={tx('Дата')}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      className="ml-auto"
                      onClick={() => setEditing(null)}
                    >
                      {tx('Отмена')}
                    </Button>
                    <Button type="submit">{tx('Сохранить')}</Button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="mb-1.5 flex items-center gap-2">
                    <span className="text-caption text-muted-foreground">
                      {dayMonth(n.date, localToday())}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="ml-auto"
                      aria-label={tx('Изменить')}
                      onClick={() => setEditing({ id: n.id, text: n.text, date: n.date })}
                    >
                      <Pencil className="size-3.5" />
                    </Button>
                    <ConfirmButton
                      size="icon-sm"
                      confirmLabel={tx('Удалить?')}
                      onConfirm={() => mut.removeNote.mutate(n.id)}
                    >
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
        <EmptyState
          icon={<StickyNote className="size-6" />}
          title={tx('Заметок пока нет')}
          description={tx('Записывайте то, что важно помнить о клиенте: история, договорённости, наблюдения.')}
        />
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
    if (!n || n < 1) return setErr(tx('Сколько встреч в абонементе?'));
    if (p == null) return setErr(tx('Укажите цену абонемента'));
    setErr(undefined);
    mut.addPackage.mutate(
      { sessionsCount: n, priceMinor: p, purchasedOn: date },
      {
        onSuccess: () => {
          setPrice('');
          toast.success(tx('Абонемент добавлен'));
        },
        onError: (x) => setErr(errorMessage(x)),
      },
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <Section title={tx('Абонементы')}>
        <p className="text-meta text-muted-foreground">
          {tx(
            'Абонемент — оплата сразу за несколько встреч. Деньги считаются доходом в день покупки, а каждая проведённая встреча засчитывается в абонемент сама: отмечать оплату не нужно.',
          )}
        </p>
        {client.packages.length ? (
          <ul className="flex flex-col gap-2">
            {client.packages.map((p) => (
              <li key={p.id} className="bg-paper-sunk rounded-well flex items-center gap-3 px-3 py-2.5">
                <Package className="text-cta size-5" aria-hidden />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-item font-semibold">
                    {p.used} {tx('из')} {p.sessionsCount} · {formatMoney(p.priceMinor)}
                  </span>
                  <span className="text-caption text-muted-foreground">
                    {tx('куплен')} {dayMonth(p.purchasedOn, localToday())}
                  </span>
                </span>
                {p.used >= p.sessionsCount ? (
                  <Pill>{tx('израсходован')}</Pill>
                ) : (
                  <Pill tone="success">
                    {tx('осталось')} {p.sessionsCount - p.used}
                  </Pill>
                )}
                <ConfirmButton
                  size="icon-sm"
                  confirmLabel={tx('Удалить?')}
                  onConfirm={() => mut.removePackage.mutate(p.id)}
                >
                  <Trash2 className="size-3.5" />
                </ConfirmButton>
              </li>
            ))}
          </ul>
        ) : null}
      </Section>
      <Section title={tx('Новый абонемент')}>
        <form onSubmit={add} className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
          <FormField label={tx('Встреч')}>
            {(p) => (
              <Input {...p} inputMode="numeric" value={count} onChange={(e) => setCount(e.target.value)} />
            )}
          </FormField>
          <FormField label={withCurrency(tx('Цена'))} error={err}>
            {(p) => (
              <Input {...p} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
            )}
          </FormField>
          <FormField label={tx('Дата покупки')}>
            {(p) => <DateField {...p} value={date} onChange={(v) => setDate(v)} />}
          </FormField>
          <Button type="submit" disabled={mut.addPackage.isPending}>
            {tx('Добавить')}
          </Button>
        </form>
      </Section>
    </div>
  );
}
