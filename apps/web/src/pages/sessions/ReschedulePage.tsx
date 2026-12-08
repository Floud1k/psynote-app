import { useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useAvailability, useSession, useSessionMutations } from '@/entities/practice/api';
import { PageHeader } from '@/shared/data-ui/PageHeader';
import { errorMessage } from '@/shared/api/errors';
import {
  Button,
  FormField,
  Notice,
  Skeleton,
  ToggleChip,
  cn,
  toast,
  DateField,
  TimeField,
} from '@/shared/ui';
import { LabeledSwitch, Page, Section } from '@/shared/ui-ext';
import { DURATIONS } from './booking';
import { tx } from '@/shared/i18n';

export default function ReschedulePage(): ReactNode {
  const { id = '' } = useParams();
  const { data: s } = useSession(id);
  if (!s)
    return (
      <Page>
        <Skeleton className="rounded-card h-96" />
      </Page>
    );
  return <RescheduleForm key={s.id} s={s} />;
}

function RescheduleForm({ s }: { s: NonNullable<ReturnType<typeof useSession>['data']> }): ReactNode {
  const mut = useSessionMutations(s.id);
  const navigate = useNavigate();
  const [date, setDate] = useState(s.date);
  const [time, setTime] = useState(s.time);
  const [dur, setDur] = useState(s.durationMin);
  const [repeat, setRepeat] = useState(s.recurring);
  const [scope, setScope] = useState<'this' | 'following'>('this');
  const [err, setErr] = useState<string>();
  const { data: av } = useAvailability({ date, durationMin: dur, excludeSessionId: s.id });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    mut.reschedule.mutate(
      { date, time, durationMin: dur, repeatWeekly: repeat, scope },
      {
        onSuccess: () => {
          toast.success(tx('Перенесено'));
          navigate(`/sessions/${s.id}`, { replace: true });
        },
        onError: (x) => setErr(errorMessage(x)),
      },
    );
  };

  return (
    <Page>
      <PageHeader title={tx('Перенос записи')} back={{ to: `/sessions/${s.id}`, label: s.clientName }} />
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Section>
          <FormField label={tx('Дата')}>
            {(p) => <DateField {...p} value={date} onChange={(v) => setDate(v)} className="sm:w-56" />}
          </FormField>
          <div className="flex flex-wrap gap-1.5">
            {[...new Set([...DURATIONS, dur])]
              .sort((a, b) => a - b)
              .map((d) => (
                <ToggleChip key={d} on={dur === d} onClick={() => setDur(d)}>
                  {d} {tx('мин')}
                </ToggleChip>
              ))}
          </div>
          {av?.dayOff ? <Notice surface="well">{av.dayOff}</Notice> : null}
          <div className="flex flex-wrap gap-1.5">
            {av?.slots.map((sl) => (
              <button
                key={sl.time}
                type="button"
                disabled={sl.taken}
                aria-pressed={time === sl.time}
                onClick={() => setTime(sl.time)}
                className={cn(
                  'text-control h-9 min-w-18 rounded-full px-3 font-semibold tabular-nums',
                  time === sl.time ? 'bg-cta text-on-cta' : 'bg-paper-sunk hover:bg-glass-fill',
                  sl.taken && 'line-through opacity-40',
                )}
              >
                {sl.time}
              </button>
            ))}
            <TimeField
              value={time}
              onChange={(v) => setTime(v)}
              className="h-9 w-32"
              aria-label={tx('Другое время')}
            />
          </div>
          <LabeledSwitch label={tx('Каждую неделю')} checked={repeat} onCheckedChange={setRepeat} />
          {s.recurring && repeat ? (
            <div className="flex flex-col gap-1.5">
              <span className="text-label font-medium">{tx('Что перенести')}</span>
              <div className="flex gap-1.5">
                <ToggleChip on={scope === 'this'} onClick={() => setScope('this')}>
                  {tx('Только эту встречу')}
                </ToggleChip>
                <ToggleChip on={scope === 'following'} onClick={() => setScope('following')}>
                  {tx('Эту и следующие')}
                </ToggleChip>
              </div>
            </div>
          ) : null}
          {s.recurring && !repeat ? (
            <Notice surface="well">{tx('Будущие повторы этой серии будут отменены.')}</Notice>
          ) : null}
        </Section>
        {err ? <Notice tone="error">{err}</Notice> : null}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => navigate(-1)}>
            {tx('Отмена')}
          </Button>
          <Button type="submit" disabled={mut.reschedule.isPending}>
            {tx('Перенести')}
          </Button>
        </div>
      </form>
    </Page>
  );
}
