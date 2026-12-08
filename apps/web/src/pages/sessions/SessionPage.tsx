import { useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Ban, CalendarClock, Plus, RotateCcw, Trash2, UserX } from 'lucide-react';
import {
  PAYMENT_METHOD_LABEL,
  type GoalMark,
  type PaymentMethod,
  type SessionDetail,
  type SessionNote,
  type SessionTechnique,
  type TechniqueRating,
} from '@psynote/contracts';
import { useSession, useSessionMutations } from '@/entities/practice/api';
import { PageHeader } from '@/shared/data-ui/PageHeader';
import { errorMessage } from '@/shared/api/errors';
import { localToday, relativeDay } from '@/shared/lib/dates';
import { formatMoney, moneyInput, parseMoney } from '@/shared/lib/money';
import { useDebouncedEffect } from '@/shared/lib/useDebounced';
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
  Skeleton,
  Textarea,
  ToggleChip,
  cn,
  toast,
} from '@/shared/ui';
import { ConfirmButton, LabeledSwitch, Page, Section } from '@/shared/ui-ext';
import { StatusPill } from '@/widgets/practice/session-status';

const RATING: { v: TechniqueRating; label: string; on: string }[] = [
  { v: 2, label: 'Сработала', on: 'bg-good text-white' },
  { v: 1, label: 'Частично', on: 'bg-warn text-white' },
  { v: 0, label: 'Нет', on: 'bg-bad text-white' },
];
const MARKS: { v: GoalMark; label: string }[] = [
  { v: 1, label: 'Ближе' },
  { v: 0, label: 'Так же' },
  { v: -1, label: 'Дальше' },
];
const NOTE_FIELDS: { key: keyof SessionNote; label: string; hint: string }[] = [
  { key: 'did', label: 'Что делали', hint: 'Темы, техники, ход сессии' },
  { key: 'obs', label: 'Наблюдения', hint: 'Состояние клиента, перенос, гипотезы' },
  { key: 'hw', label: 'Домашнее задание', hint: 'Покажется перед следующей встречей' },
  { key: 'plan', label: 'План на следующую', hint: 'Покажется перед следующей встречей' },
];

export default function SessionPage(): ReactNode {
  const { id = '' } = useParams();
  const { data: s, isLoading, error } = useSession(id);
  if (isLoading) return <Page><Skeleton className="rounded-card h-[36rem]" /></Page>;
  if (error || !s)
    return (
      <Page>
        <PageHeader title="Запись" back={{ to: '/today', label: 'Сегодня' }} />
        <Notice tone="error">Запись не найдена</Notice>
      </Page>
    );
  return <SessionView key={s.id} s={s} />;
}

function SessionView({ s }: { s: SessionDetail }): ReactNode {
  const mut = useSessionMutations(s.id);
  const navigate = useNavigate();
  const today = localToday();
  const fail = (x: unknown) => toast.error(errorMessage(x));

  return (
    <Page>
      <PageHeader
        title={s.clientName}
        back={{ to: `/clients/${s.clientId}`, label: 'Карточка клиента' }}
        meta={
          <span className="flex flex-wrap items-center gap-2">
            {relativeDay(s.date, today)}, {s.time} · {s.durationMin} мин
            {s.serviceName ? ` · ${s.serviceName}` : ''} <StatusPill s={s} />
          </span>
        }
        actions={
          <>
            {s.status === 'scheduled' ? (
              <>
                <Button variant="ghost" size="sm" asChild>
                  <Link to={`/sessions/${s.id}/reschedule`}>
                    <CalendarClock className="size-4" /> Перенести
                  </Link>
                </Button>
                {s.timing !== 'later' ? (
                  <Button variant="ghost" size="sm" onClick={() => mut.noShow.mutate(undefined, { onError: fail })}>
                    <UserX className="size-4" /> Не пришёл
                  </Button>
                ) : null}
                <Button variant="ghost" size="sm" onClick={() => mut.cancel.mutate(undefined, { onError: fail })}>
                  <Ban className="size-4" /> Отменить
                </Button>
              </>
            ) : (
              <Button variant="outline" size="sm" onClick={() => mut.restore.mutate(undefined, { onError: fail })}>
                <RotateCcw className="size-4" /> Вернуть запись
              </Button>
            )}
          </>
        }
      />

      {s.previousNote ? (
        <section className="bg-info-wash rounded-card flex flex-col gap-1.5 p-4">
          <p className="text-label text-info font-semibold">С прошлой встречи ({relativeDay(s.previousNote.date, today)})</p>
          {s.previousNote.hw ? <p className="text-body"><b>Домашнее задание:</b> {s.previousNote.hw}</p> : null}
          {s.previousNote.plan ? <p className="text-body"><b>План:</b> {s.previousNote.plan}</p> : null}
        </section>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <div className="flex flex-col gap-4">
          <NoteEditor s={s} />
          <TechniquesBlock s={s} />
        </div>
        <div className="flex flex-col gap-4">
          <PaymentBlock s={s} />
          {s.goals.length ? <GoalsBlock s={s} /> : null}
          <LoadBlock s={s} />
          <div className="flex justify-end">
            <ConfirmButton confirmLabel="Удалить запись?" onConfirm={() => mut.remove.mutate(undefined, { onSuccess: () => navigate(-1), onError: fail })}>
              <Trash2 className="size-4" /> Удалить запись
            </ConfirmButton>
          </div>
        </div>
      </div>
    </Page>
  );
}

function NoteEditor({ s }: { s: SessionDetail }): ReactNode {
  const mut = useSessionMutations(s.id);
  const [note, setNote] = useState<SessionNote>(s.note);
  const [saved, setSaved] = useState(true);
  useDebouncedEffect(note, (n) => mut.note.mutate(n, { onSuccess: () => setSaved(true), onError: (x) => toast.error(errorMessage(x)) }), 900);
  return (
    <Section title="Заметки сессии" actions={<span className="text-caption text-muted-foreground">{mut.note.isPending ? 'Сохраняем…' : saved ? 'Сохранено' : 'Есть изменения'}</span>}>
      {NOTE_FIELDS.map((f) => (
        <FormField key={f.key} label={f.label} hint={f.hint}>
          {(p) => (
            <Textarea
              {...p}
              rows={f.key === 'did' || f.key === 'obs' ? 4 : 2}
              value={note[f.key]}
              onChange={(e) => {
                setSaved(false);
                setNote((n) => ({ ...n, [f.key]: e.target.value }));
              }}
            />
          )}
        </FormField>
      ))}
    </Section>
  );
}

/** Lowercase latin slug for a free-text technique (custom techniques use "my-…"). */
export function slugify(title: string): string {
  const map: Record<string, string> = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya' };
  const latin = title.toLowerCase().split('').map((c) => map[c] ?? c).join('');
  const slug = latin.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 100);
  return `my-${slug || 'technique'}`;
}

function TechniquesBlock({ s }: { s: SessionDetail }): ReactNode {
  const mut = useSessionMutations(s.id);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const save = (list: SessionTechnique[]) => mut.techniques.mutate(list, { onError: (x) => toast.error(errorMessage(x)) });

  return (
    <Section
      title="Техники"
      actions={
        <Button size="sm" variant="secondary" onClick={() => setAdding(true)}>
          <Plus className="size-4" /> Добавить
        </Button>
      }
    >
      {s.techniques.length ? (
        <ul className="flex flex-col gap-2">
          {s.techniques.map((t) => (
            <li key={t.slug} className="bg-paper-sunk rounded-well flex flex-wrap items-center gap-2 px-3 py-2">
              <span className="text-item min-w-0 flex-1 font-medium">{t.title}</span>
              <div className="flex gap-1" role="radiogroup" aria-label={`Результат: ${t.title}`}>
                {RATING.map((r) => (
                  <button
                    key={r.v}
                    type="button"
                    role="radio"
                    aria-checked={t.rating === r.v}
                    onClick={() => save(s.techniques.map((x) => (x.slug === t.slug ? { ...x, rating: x.rating === r.v ? null : r.v } : x)))}
                    className={cn('text-caption h-7 rounded-full px-2.5 font-semibold transition-colors', t.rating === r.v ? r.on : 'bg-paper hover:bg-glass-fill')}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
              <Button variant="ghost" size="icon-sm" aria-label="Убрать" onClick={() => save(s.techniques.filter((x) => x.slug !== t.slug))}>
                <Trash2 className="size-3.5" />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-meta text-muted-foreground">Отметьте, какие техники применяли и сработали ли они.</p>
      )}
      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent>
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!title.trim()) return;
              const slug = slugify(title);
              if (!s.techniques.some((x) => x.slug === slug)) save([...s.techniques, { slug, title: title.trim(), rating: null }]);
              setTitle('');
              setAdding(false);
            }}
          >
            <DialogHeader>
              <DialogTitle>Добавить технику</DialogTitle>
            </DialogHeader>
            <FormField label="Название техники" hint="Поиск по базе «Под рукой» появится в разделе «Техники»">
              {(p) => <Input {...p} value={title} onChange={(e) => setTitle(e.target.value)} autoFocus placeholder="Заземление «5-4-3-2-1»" />}
            </FormField>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setAdding(false)}>Отмена</Button>
              <Button type="submit" disabled={!title.trim()}>Добавить</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Section>
  );
}

function PaymentBlock({ s }: { s: SessionDetail }): ReactNode {
  const mut = useSessionMutations(s.id);
  const [price, setPrice] = useState(moneyInput(s.priceMinor));
  useEffect(() => setPrice(moneyInput(s.priceMinor)), [s.priceMinor]);
  const fail = (x: unknown) => toast.error(errorMessage(x));
  const savePrice = () => {
    const p = parseMoney(price);
    if (p == null) return setPrice(moneyInput(s.priceMinor));
    if (p !== s.priceMinor) mut.payment.mutate({ paid: s.paid, priceMinor: p }, { onError: fail });
  };
  return (
    <Section title="Оплата">
      <div className="flex items-center justify-between gap-3">
        <span className="text-section font-semibold tabular-nums">{formatMoney(s.priceMinor)}</span>
        <LabeledSwitch label={s.paid ? 'Оплачено' : 'Не оплачено'} checked={s.paid} onCheckedChange={(v) => mut.payment.mutate({ paid: v }, { onError: fail })} />
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <FormField label="Цена, BYN" className="w-32">
          {(p) => <Input {...p} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} onBlur={savePrice} />}
        </FormField>
        <div className="flex gap-1.5 pb-0.5">
          {(['cash', 'card'] as PaymentMethod[]).map((m) => (
            <ToggleChip key={m} on={s.paymentMethod === m} onClick={() => mut.payment.mutate({ paid: s.paid, paymentMethod: m }, { onError: fail })}>
              {PAYMENT_METHOD_LABEL[m]}
            </ToggleChip>
          ))}
        </div>
      </div>
      {s.packageId ? <Notice surface="well">Списано с пакета встреч.</Notice> : null}
      <LabeledSwitch
        label="Не списывать с пакета"
        hint="Встреча не будет автоматически оплачиваться из пакета"
        checked={s.noPackage}
        onCheckedChange={(v) => mut.noPackage.mutate(v, { onError: fail })}
      />
    </Section>
  );
}

function GoalsBlock({ s }: { s: SessionDetail }): ReactNode {
  const mut = useSessionMutations(s.id);
  const setMark = (goalId: string, v: GoalMark) => {
    const marks = { ...s.goalMarks };
    if (marks[goalId] === v) delete marks[goalId];
    else marks[goalId] = v;
    mut.goalMarks.mutate(marks, { onError: (x) => toast.error(errorMessage(x)) });
  };
  return (
    <Section title="Цели: стало ли ближе?">
      <ul className="flex flex-col gap-3">
        {s.goals.map((g) => (
          <li key={g.id} className="flex flex-col gap-1.5">
            <span className="text-body">{g.text}</span>
            <div className="flex gap-1.5">
              {MARKS.map((m) => (
                <ToggleChip key={m.v} on={s.goalMarks[g.id] === m.v} onClick={() => setMark(g.id, m.v)}>
                  {m.label}
                </ToggleChip>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function LoadBlock({ s }: { s: SessionDetail }): ReactNode {
  const mut = useSessionMutations(s.id);
  return (
    <Section title="Насколько тяжело было вам">
      <div className="flex gap-1.5" role="radiogroup" aria-label="Нагрузка от 1 до 5">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={s.load === n}
            onClick={() => mut.load.mutate(s.load === n ? null : n)}
            className={cn('text-control size-10 rounded-full font-semibold transition-colors', s.load === n ? 'bg-cta text-on-cta' : 'bg-paper-sunk hover:bg-glass-fill')}
          >
            {n}
          </button>
        ))}
      </div>
      <p className="text-caption text-muted-foreground">1 — легко, 5 — очень тяжело. Помогает замечать выгорание (раздел «Время»).</p>
    </Section>
  );
}
