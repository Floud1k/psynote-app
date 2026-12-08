import { useState, type ReactNode } from 'react';
import { ClientLocalTime } from '@/widgets/practice/client-time';
import { useResettableState } from '@/shared/lib/useSyncedState';
import { Link, useNavigate, useParams } from 'react-router';
import { Ban, CalendarClock, Check, Plus, RotateCcw, Trash2, UserX, Wallet } from 'lucide-react';
import {
  type GoalMark,
  type PaymentMethod,
  type SessionDetail,
  type SessionNote,
  type SessionTechnique,
  type TechniqueRating,
} from '@psynote/contracts';
import { PAYMENT_METHOD_LABEL } from '@/shared/lib/labels';
import { useSession, useSessionMutations } from '@/entities/practice/api';
import { PageHeader } from '@/shared/data-ui/PageHeader';
import { errorMessage } from '@/shared/api/errors';
import { localToday, relativeDay } from '@/shared/lib/dates';
import { formatMoney, moneyInput, parseMoney, withCurrency } from '@/shared/lib/money';
import { useDebouncedEffect } from '@/shared/lib/useDebounced';
import { Button, FormField, Input, Notice, Skeleton, Textarea, ToggleChip, cn, toast } from '@/shared/ui';
import { ConfirmButton, LabeledSwitch, Page, Section } from '@/shared/ui-ext';
import { StatusPill } from '@/widgets/practice/session-status';
import { tx } from '@/shared/i18n';

const RATING: { v: TechniqueRating; label: string; on: string }[] = [
  { v: 2, label: tx('Сработала'), on: 'bg-good text-white' },
  { v: 1, label: tx('Частично'), on: 'bg-warn text-white' },
  { v: 0, label: tx('Нет'), on: 'bg-bad text-white' },
];
const MARKS: { v: GoalMark; label: string }[] = [
  { v: 1, label: tx('Ближе') },
  { v: 0, label: tx('Так же') },
  { v: -1, label: tx('Дальше') },
];
const NOTE_FIELDS: { key: keyof SessionNote; label: string; hint: string }[] = [
  { key: 'did', label: tx('Что делали'), hint: tx('Темы, техники, ход сессии') },
  { key: 'obs', label: tx('Наблюдения'), hint: tx('Состояние клиента, перенос, гипотезы') },
  { key: 'hw', label: tx('Домашнее задание'), hint: tx('Покажется перед следующей встречей') },
  { key: 'plan', label: tx('План на следующую'), hint: tx('Покажется перед следующей встречей') },
];

export default function SessionPage(): ReactNode {
  const { id = '' } = useParams();
  const { data: s, isLoading, error } = useSession(id);
  if (isLoading)
    return (
      <Page>
        <Skeleton className="rounded-card h-[36rem]" />
      </Page>
    );
  if (error || !s)
    return (
      <Page>
        <PageHeader title={tx('Запись')} back={{ to: '/today', label: tx('Сегодня') }} />
        <Notice tone="error">{tx('Запись не найдена')}</Notice>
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
        back={{ to: `/clients/${s.clientId}`, label: tx('Карточка клиента') }}
        meta={
          <span className="flex flex-wrap items-center gap-2">
            {relativeDay(s.date, today)}, {s.time} · {s.durationMin} {tx('мин')}
            {s.serviceName ? ` · ${s.serviceName}` : ''}{' '}
            <ClientLocalTime date={s.date} time={s.time} clientTz={s.clientTimezone} /> <StatusPill s={s} />
          </span>
        }
        actions={
          <>
            {s.status === 'scheduled' ? (
              <>
                <Button variant="ghost" size="sm" asChild>
                  <Link to={`/sessions/${s.id}/reschedule`}>
                    <CalendarClock className="size-4" /> {tx('Перенести')}
                  </Link>
                </Button>
                {s.timing !== 'later' ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => mut.noShow.mutate(undefined, { onError: fail })}
                  >
                    <UserX className="size-4" /> {tx('Не пришёл')}
                  </Button>
                ) : null}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => mut.cancel.mutate(undefined, { onError: fail })}
                >
                  <Ban className="size-4" /> {tx('Отменить')}
                </Button>
              </>
            ) : (
              <Button
                variant="outline"
                size="sm"
                onClick={() => mut.restore.mutate(undefined, { onError: fail })}
              >
                <RotateCcw className="size-4" /> {tx('Вернуть запись')}
              </Button>
            )}
          </>
        }
      />

      {s.previousNote ? (
        <section className="bg-info-wash rounded-card flex flex-col gap-1.5 p-4">
          <p className="text-label text-info font-semibold">
            {tx('С прошлой встречи (')}
            {relativeDay(s.previousNote.date, today)})
          </p>
          {s.previousNote.hw ? (
            <p className="text-body">
              <b>{tx('Домашнее задание:')}</b> {s.previousNote.hw}
            </p>
          ) : null}
          {s.previousNote.plan ? (
            <p className="text-body">
              <b>{tx('План:')}</b> {s.previousNote.plan}
            </p>
          ) : null}
        </section>
      ) : null}

      {/* Payment first: it is what is checked most often, so on phones it should not sit under the notes. */}
      <PaymentBlock s={s} />

      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <div className="flex flex-col gap-4">
          <NoteEditor s={s} />
          <TechniquesBlock s={s} />
        </div>
        <div className="flex flex-col gap-4">
          {s.goals.length ? <GoalsBlock s={s} /> : null}
          <LoadBlock s={s} />
          <div className="flex justify-end">
            <ConfirmButton
              confirmLabel={tx('Удалить запись?')}
              onConfirm={() => mut.remove.mutate(undefined, { onSuccess: () => navigate(-1), onError: fail })}
            >
              <Trash2 className="size-4" /> {tx('Удалить запись')}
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
  useDebouncedEffect(
    note,
    (n) =>
      mut.note.mutate(n, { onSuccess: () => setSaved(true), onError: (x) => toast.error(errorMessage(x)) }),
    900,
  );
  return (
    <Section
      title={tx('Заметки сессии')}
      actions={
        <span className="text-caption text-muted-foreground">
          {mut.note.isPending ? tx('Сохраняем…') : saved ? tx('Сохранено') : tx('Есть изменения')}
        </span>
      }
    >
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

function TechniquesBlock({ s }: { s: SessionDetail }): ReactNode {
  const mut = useSessionMutations(s.id);
  const save = (list: SessionTechnique[]) =>
    mut.techniques.mutate(list, { onError: (x) => toast.error(errorMessage(x)) });

  return (
    <Section
      title={tx('Техники')}
      actions={
        <Button asChild size="sm" variant="secondary">
          <Link to={`/techniques?pickFor=${s.id}`}>
            <Plus className="size-4" /> {tx('Подобрать')}
          </Link>
        </Button>
      }
    >
      {s.techniques.length ? (
        <ul className="flex flex-col gap-2">
          {s.techniques.map((t) => (
            <li
              key={t.slug}
              className="bg-paper-sunk rounded-well flex flex-wrap items-center gap-2 px-3 py-2"
            >
              <span className="text-item min-w-0 flex-1 font-medium">{t.title}</span>
              <div
                className="flex gap-1"
                role="radiogroup"
                aria-label={tx('Результат: {{v0}}', { v0: t.title })}
              >
                {RATING.map((r) => (
                  <button
                    key={r.v}
                    type="button"
                    role="radio"
                    aria-checked={t.rating === r.v}
                    onClick={() =>
                      save(
                        s.techniques.map((x) =>
                          x.slug === t.slug ? { ...x, rating: x.rating === r.v ? null : r.v } : x,
                        ),
                      )
                    }
                    className={cn(
                      'text-caption h-7 rounded-full px-2.5 font-semibold transition-colors',
                      t.rating === r.v ? r.on : 'bg-paper hover:bg-glass-fill',
                    )}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={tx('Убрать')}
                onClick={() => save(s.techniques.filter((x) => x.slug !== t.slug))}
              >
                <Trash2 className="size-3.5" />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-meta text-muted-foreground">
          {tx('Отметьте, какие техники применяли и сработали ли они.')}
        </p>
      )}
    </Section>
  );
}

function PaymentBlock({ s }: { s: SessionDetail }): ReactNode {
  const mut = useSessionMutations(s.id);
  const [price, setPrice] = useResettableState(s.priceMinor, moneyInput);
  const fail = (x: unknown) => toast.error(errorMessage(x));
  const savePrice = () => {
    const p = parseMoney(price);
    if (p == null) return setPrice(moneyInput(s.priceMinor));
    if (p !== s.priceMinor) mut.payment.mutate({ paid: s.paid, priceMinor: p }, { onError: fail });
  };
  return (
    <Section title={tx('Оплата')}>
      {/* Payment state is a coloured status, not a bare toggle: it must read at a glance. */}
      <div
        className={cn(
          'rounded-well flex flex-wrap items-center gap-3 p-3.5',
          s.paid ? 'bg-good-wash' : 'bg-warn-wash',
        )}
        aria-live="polite"
      >
        <span
          className={cn(
            'grid size-10 shrink-0 place-items-center rounded-full',
            s.paid ? 'bg-good text-white' : 'bg-warn text-white',
          )}
          aria-hidden
        >
          {s.paid ? <Check className="size-5" /> : <Wallet className="size-5" />}
        </span>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className={cn('text-title font-semibold', s.paid ? 'text-good' : 'text-warn')}>
            {s.paid ? tx('Оплачено') : tx('Не оплачено')}
          </span>
          <span className="text-meta text-muted-foreground">
            {s.paid
              ? s.packageId
                ? tx('{{v0}} · списано с пакета встреч', { v0: formatMoney(s.priceMinor) })
                : `${formatMoney(s.priceMinor)} · ${PAYMENT_METHOD_LABEL[s.paymentMethod].toLowerCase()}`
              : tx('Ждём оплату {{v0}}', { v0: formatMoney(s.priceMinor) })}
          </span>
        </div>
        {s.paid ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => mut.payment.mutate({ paid: false }, { onError: fail })}
          >
            {tx('Отменить оплату')}
          </Button>
        ) : (
          <Button
            onClick={() => mut.payment.mutate({ paid: true }, { onError: fail })}
            loading={mut.payment.isPending}
          >
            <Check className="size-4" aria-hidden /> {tx('Отметить оплату')}
          </Button>
        )}
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <FormField label={withCurrency(tx('Цена'))} className="w-32">
          {(p) => (
            <Input
              {...p}
              inputMode="decimal"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              onBlur={savePrice}
            />
          )}
        </FormField>
        <div className="flex gap-1.5 pb-0.5">
          {(['cash', 'card'] as PaymentMethod[]).map((m) => (
            <ToggleChip
              key={m}
              on={s.paymentMethod === m}
              onClick={() => mut.payment.mutate({ paid: s.paid, paymentMethod: m }, { onError: fail })}
            >
              {PAYMENT_METHOD_LABEL[m]}
            </ToggleChip>
          ))}
        </div>
      </div>
      <LabeledSwitch
        label={tx('Не списывать с пакета')}
        hint={tx('Встреча не будет автоматически оплачиваться из пакета')}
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
    <Section title={tx('Цели: стало ли ближе?')}>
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
    <Section title={tx('Насколько тяжело было вам')}>
      <div className="flex gap-1.5" role="radiogroup" aria-label={tx('Нагрузка от 1 до 5')}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={s.load === n}
            onClick={() => mut.load.mutate(s.load === n ? null : n)}
            className={cn(
              'text-control size-10 rounded-full font-semibold transition-colors',
              s.load === n ? 'bg-cta text-on-cta' : 'bg-paper-sunk hover:bg-glass-fill',
            )}
          >
            {n}
          </button>
        ))}
      </div>
      <p className="text-caption text-muted-foreground">
        {tx('1 — легко, 5 — очень тяжело. Помогает замечать выгорание (раздел «Время»).')}
      </p>
    </Section>
  );
}
