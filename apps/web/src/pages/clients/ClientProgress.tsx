import { useState, type FormEvent, type ReactNode } from 'react';
import { AlertTriangle, ClipboardList, Pencil, Plus, Trash2 } from 'lucide-react';
import { QUESTIONNAIRE_OPTIONS, QUESTIONNAIRES, type ClientDetail, type GoalMark } from '@psynote/contracts';
import { useClientMutations, useClientProgress, useClientScales } from '@/entities/practice/api';
import { LineChart } from '@/shared/charts/LineChart';
import { errorMessage } from '@/shared/api/errors';
import { dayMonth, localToday } from '@/shared/lib/dates';
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Notice,
  Skeleton,
  cn,
  toast,
} from '@/shared/ui';
import { ConfirmButton, Pill, Section } from '@/shared/ui-ext';
import { previewScore, series, trend, type QType } from './questionnaire';

const MARK_CLASS: Record<GoalMark, string> = { 1: 'bg-good', 0: 'bg-muted-foreground/40', [-1]: 'bg-bad' } as Record<GoalMark, string>;

export function ProgressTab({ client }: { client: ClientDetail }): ReactNode {
  const { data: progress, isLoading } = useClientProgress(client.id);
  const { data: scales } = useClientScales(client.id);
  const mut = useClientMutations(client.id);
  const [goal, setGoal] = useState('');
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const [quiz, setQuiz] = useState<QType | null>(null);
  const today = localToday();
  const wbToday = scales?.find((s) => s.type === 'wb' && s.date === today);

  const addGoal = (e: FormEvent) => {
    e.preventDefault();
    if (!goal.trim()) return;
    mut.addGoal.mutate(goal, { onSuccess: () => setGoal(''), onError: (x) => toast.error(errorMessage(x)) });
  };

  if (isLoading || !progress) return <Skeleton className="rounded-card h-72" />;

  const lastPhq = series(scales ?? [], 'phq9').at(-1);

  return (
    <div className="flex flex-col gap-4">
      {lastPhq?.item9 ? (
        <div className="bg-bad-wash text-bad rounded-card flex gap-3 p-4" role="alert">
          <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden />
          <div className="text-body">
            <p className="font-semibold">PHQ-9, пункт 9: мысли о смерти или самоповреждении ({dayMonth(lastPhq.date)})</p>
            <p>Оцените суицидальный риск на ближайшей встрече, обсудите план безопасности и контакты кризисной помощи (Дневник → Кризисный план).</p>
          </div>
        </div>
      ) : null}

      <Section title="Цели терапии">
        {progress.goals.length ? (
          <ul className="flex flex-col gap-2">
            {progress.goals.map((g) => (
              <li key={g.id} className="bg-paper-sunk rounded-well flex flex-col gap-2 px-3 py-2.5">
                {editing?.id === g.id ? (
                  <form
                    className="flex gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      mut.updateGoal.mutate({ goalId: g.id, text: editing.text }, { onSuccess: () => setEditing(null) });
                    }}
                  >
                    <Input value={editing.text} onChange={(e) => setEditing({ ...editing, text: e.target.value })} aria-label="Цель" autoFocus />
                    <Button type="submit" size="sm">OK</Button>
                  </form>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="text-item min-w-0 flex-1 font-medium">{g.text}</span>
                    <Button variant="ghost" size="icon-sm" aria-label="Изменить цель" onClick={() => setEditing({ id: g.id, text: g.text })}>
                      <Pencil className="size-3.5" />
                    </Button>
                    <ConfirmButton size="icon-sm" confirmLabel="Удалить?" onConfirm={() => mut.removeGoal.mutate(g.id)}>
                      <Trash2 className="size-3.5" />
                    </ConfirmButton>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <span className="flex gap-1" aria-label="Отметки по сессиям">
                    {g.marks.slice(-12).map((m, i) => (
                      <span key={i} className={cn('size-2.5 rounded-full', MARK_CLASS[m])} />
                    ))}
                  </span>
                  <span className="text-caption text-muted-foreground">
                    {g.marks.length ? `ближе ${g.closer} · так же ${g.same} · дальше ${g.further}` : 'Отмечайте на каждой сессии в карточке записи'}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
        <form onSubmit={addGoal} className="flex gap-2">
          <Input value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="Новая цель, например «засыпать без тревоги»" aria-label="Новая цель" />
          <Button type="submit" variant="secondary" disabled={!goal.trim()}>
            <Plus className="size-4" /> Цель
          </Button>
        </form>
      </Section>

      <Section title="Самочувствие сегодня">
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Самочувствие от 0 до 10">
          {Array.from({ length: 11 }, (_, n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={wbToday?.score === n}
              onClick={() => mut.recordScale.mutate({ type: 'wb', date: today, score: n })}
              className={cn(
                'text-control size-9 rounded-full font-semibold tabular-nums transition-colors',
                wbToday?.score === n ? 'bg-cta text-on-cta' : 'bg-paper-sunk hover:bg-glass-fill',
              )}
            >
              {n}
            </button>
          ))}
        </div>
      </Section>

      <Section
        title="Шкалы и опросники"
        actions={
          <>
            <Button size="sm" variant="secondary" onClick={() => setQuiz('gad7')}>
              <ClipboardList className="size-4" /> GAD-7
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setQuiz('phq9')}>
              <ClipboardList className="size-4" /> PHQ-9
            </Button>
          </>
        }
      >
        <div className="grid gap-4 md:grid-cols-3">
          {(
            [
              ['wb', 10, 'Самочувствие 0–10'],
              ['gad7', 21, 'GAD-7 · тревога'],
              ['phq9', 27, 'PHQ-9 · депрессия'],
            ] as const
          ).map(([type, max, name]) => {
            const list = series(scales ?? [], type);
            const last = list.at(-1);
            const tr = trend(list);
            return (
              <div key={type} className="bg-paper-sunk rounded-well flex flex-col gap-2 p-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-label font-semibold">{name}</span>
                  {tr ? <Pill tone={tr.better ? 'success' : tr.delta ? 'danger' : 'neutral'}>{tr.delta > 0 ? `+${tr.delta}` : tr.delta}</Pill> : null}
                </div>
                {last ? (
                  <>
                    <span className="text-section font-semibold tabular-nums">
                      {last.score}
                      <span className="text-caption text-muted-foreground ml-1.5 font-normal">{last.level || dayMonth(last.date)}</span>
                    </span>
                    <LineChart max={max} ariaLabel={name} points={list.slice(-12).map((r) => ({ label: dayMonth(r.date), value: r.score }))} />
                  </>
                ) : (
                  <span className="text-meta text-muted-foreground">Нет данных</span>
                )}
              </div>
            );
          })}
        </div>
        {(scales ?? []).filter((s) => s.type !== 'wb').length ? (
          <ul className="divide-line flex flex-col divide-y">
            {[...(scales ?? [])]
              .filter((s) => s.type !== 'wb')
              .reverse()
              .slice(0, 10)
              .map((s) => (
                <li key={s.id} className="text-meta flex items-center gap-2 py-2">
                  <span className="w-24 shrink-0">{dayMonth(s.date)}</span>
                  <span className="font-semibold">{QUESTIONNAIRES[s.type as QType].short}</span>
                  <span className="tabular-nums">{s.score}</span>
                  <span className="text-muted-foreground min-w-0 flex-1 truncate">{s.level}</span>
                  {s.item9 ? <Pill tone="danger">п.9: {s.item9}</Pill> : null}
                  <ConfirmButton size="icon-sm" confirmLabel="Удалить?" onConfirm={() => mut.removeScale.mutate(s.id)}>
                    <Trash2 className="size-3.5" />
                  </ConfirmButton>
                </li>
              ))}
          </ul>
        ) : null}
      </Section>

      {quiz ? <QuestionnaireDialog type={quiz} clientId={client.id} onClose={() => setQuiz(null)} /> : null}
    </div>
  );
}

function QuestionnaireDialog({ type, clientId, onClose }: { type: QType; clientId: string; onClose: () => void }): ReactNode {
  const q = QUESTIONNAIRES[type];
  const mut = useClientMutations(clientId);
  const [answers, setAnswers] = useState<(number | null)[]>(() => q.items.map(() => null));
  const [date, setDate] = useState(localToday());
  const p = previewScore(type, answers);

  const save = () =>
    mut.recordScale.mutate(
      { type, date, answers: answers as number[] },
      {
        onSuccess: (r) => {
          toast.success(`${q.short}: ${r.score} — ${r.level}`);
          onClose();
        },
        onError: (x) => toast.error(errorMessage(x)),
      },
    );

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{q.name}</DialogTitle>
          <p className="text-meta text-muted-foreground">Как часто за последние 2 недели клиента беспокоило следующее?</p>
        </DialogHeader>
        <ol className="mt-4 flex flex-col gap-4">
          {q.items.map((item, i) => (
            <li key={i} className="flex flex-col gap-2">
              <span className="text-body">
                {i + 1}. {item}
              </span>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4" role="radiogroup" aria-label={`Вопрос ${i + 1}`}>
                {QUESTIONNAIRE_OPTIONS.map((label, v) => (
                  <button
                    key={v}
                    type="button"
                    role="radio"
                    aria-checked={answers[i] === v}
                    onClick={() => setAnswers((a) => a.map((x, j) => (j === i ? v : x)))}
                    className={cn(
                      'text-label rounded-field min-h-9 px-2 py-1.5 text-left font-medium transition-colors',
                      answers[i] === v ? 'bg-cta text-on-cta' : 'bg-paper-sunk hover:bg-glass-fill',
                    )}
                  >
                    {v} · {label}
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ol>
        {p.risk ? (
          <Notice surface="well" tone="error" className="mt-4">
            Положительный ответ на вопрос о мыслях о смерти — оцените риск и обсудите план безопасности.
          </Notice>
        ) : null}
        <DialogFooter className="items-center">
          <span className="text-item mr-auto font-semibold tabular-nums">
            Сумма: {p.score} / {q.max}
            {p.level ? <span className="text-muted-foreground ml-2 font-normal">{p.level}</span> : null}
          </span>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-40" aria-label="Дата" />
          <Button onClick={save} disabled={!p.complete || mut.recordScale.isPending}>
            Сохранить
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

