import { useState, type FormEvent, type ReactNode } from 'react';
import { useResettableState } from '@/shared/lib/useSyncedState';
import { Link } from 'react-router';
import { LifeBuoy, Pencil, Phone, Trash2 } from 'lucide-react';
import { DiaryTag, type DiaryEntry } from '@psynote/contracts';
import { DIARY_MOODS, DIARY_TAG_LABEL } from '@/shared/lib/labels';
import { useCrisisPlan, useDiary, useJournalMutations } from '@/entities/journal/api';
import { PageHeader } from '@/shared/data-ui/PageHeader';
import { errorMessage } from '@/shared/api/errors';
import { localToday, relativeDay } from '@/shared/lib/dates';
import { Button, EmptyState, Skeleton, Textarea, ToggleChip, cn, toast } from '@/shared/ui';
import { ConfirmButton, MonthNav, Page, Pill, Section } from '@/shared/ui-ext';
import { EMERGENCY, HOTLINES, telHref } from './crisis-lines';
import { tx } from '@/shared/i18n';

export function DiaryPage(): ReactNode {
  const today = localToday();
  const [month, setMonth] = useState(today.slice(0, 7));
  const { data, isLoading } = useDiary(month);
  return (
    <Page>
      <PageHeader
        title={tx('Дневник')}
        description={tx(
          'Личные записи психолога: рефлексия, чувства, идеи. Видны только вам и хранятся зашифрованными.',
        )}
        actions={
          <>
            <MonthNav month={month} onChange={setMonth} max={today.slice(0, 7)} />
            <Button variant="outline" size="sm" asChild>
              <Link to="/diary/crisis-plan">
                <LifeBuoy className="size-4" /> {tx('Кризисный план')}
              </Link>
            </Button>
          </>
        }
      />
      <EntryForm />
      {isLoading ? (
        <Skeleton className="rounded-card h-48" />
      ) : data?.length ? (
        <ul className="flex flex-col gap-3">
          {data.map((e) => (
            <EntryCard key={e.id} e={e} today={today} />
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={<Pencil className="size-6" />}
          title={tx('В этом месяце записей нет')}
          description={tx('Дневник — только для вас: что осталось после сессий, чувства, мысли к супервизии.')}
        />
      )}
    </Page>
  );
}

function EntryForm({ entry, onDone }: { entry?: DiaryEntry; onDone?: () => void }): ReactNode {
  const mut = useJournalMutations();
  const [text, setText] = useState(entry?.text ?? '');
  const [tag, setTag] = useState<DiaryTag | null>(entry?.tag ?? null);
  const [mood, setMood] = useState<number | null>(entry?.mood ?? null);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    const body = { date: entry?.date ?? localToday(), text, tag, mood };
    const done = {
      onSuccess: () => {
        if (!entry) {
          setText('');
          setTag(null);
          setMood(null);
        }
        onDone?.();
      },
      onError: (x: unknown) => toast.error(errorMessage(x)),
    };
    if (entry) mut.updateDiary.mutate({ id: entry.id, ...body }, done);
    else mut.addDiary.mutate(body, done);
  };
  return (
    <Section title={entry ? undefined : tx('Новая запись')}>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <Textarea
          rows={entry ? 5 : 3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={tx('Что сейчас происходит со мной?')}
          aria-label={tx('Текст записи')}
        />
        <div className="flex flex-wrap gap-1.5" aria-label={tx('Метка')}>
          {DiaryTag.options.map((t) => (
            <ToggleChip key={t} on={tag === t} onClick={() => setTag(tag === t ? null : t)}>
              {DIARY_TAG_LABEL[t]}
            </ToggleChip>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <span className="text-label text-muted-foreground mr-1">{tx('Настроение')}</span>
          {DIARY_MOODS.map((m) => (
            <button
              key={m.v}
              type="button"
              title={m.name}
              aria-label={m.name}
              aria-pressed={mood === m.v}
              onClick={() => setMood(mood === m.v ? null : m.v)}
              className={cn(
                'grid size-9 place-items-center rounded-full text-lg transition-colors',
                mood === m.v ? 'bg-cta/20 ring-cta ring-2' : 'hover:bg-glass-fill',
              )}
            >
              {m.e}
            </button>
          ))}
          <div className="ml-auto flex gap-2">
            {entry ? (
              <Button type="button" variant="ghost" onClick={onDone}>
                {tx('Отмена')}
              </Button>
            ) : null}
            <Button type="submit" disabled={!text.trim()}>
              {entry ? tx('Сохранить') : tx('Записать')}
            </Button>
          </div>
        </div>
      </form>
    </Section>
  );
}

function EntryCard({ e, today }: { e: DiaryEntry; today: string }): ReactNode {
  const mut = useJournalMutations();
  const [editing, setEditing] = useState(false);
  if (editing)
    return (
      <li>
        <EntryForm entry={e} onDone={() => setEditing(false)} />
      </li>
    );
  const mood = DIARY_MOODS.find((m) => m.v === e.mood);
  return (
    <li className="bg-paper rounded-card shadow-paper flex flex-col gap-2 p-4">
      <div className="flex items-center gap-2">
        {mood ? (
          <span title={mood.name} className="text-lg">
            {mood.e}
          </span>
        ) : null}
        <span className="text-caption text-muted-foreground">
          {relativeDay(e.date, today)} ·{' '}
          {new Date(e.writtenAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
        </span>
        {e.tag ? <Pill tone="primary">{DIARY_TAG_LABEL[e.tag]}</Pill> : null}
        <Button
          variant="ghost"
          size="icon-sm"
          className="ml-auto"
          aria-label={tx('Изменить')}
          onClick={() => setEditing(true)}
        >
          <Pencil className="size-3.5" />
        </Button>
        <ConfirmButton
          size="icon-sm"
          confirmLabel={tx('Удалить?')}
          onConfirm={() => mut.removeDiary.mutate(e.id)}
        >
          <Trash2 className="size-3.5" />
        </ConfirmButton>
      </div>
      <p className="text-body whitespace-pre-line">{e.text}</p>
    </li>
  );
}

export function CrisisPlanPage(): ReactNode {
  const { data } = useCrisisPlan();
  const mut = useJournalMutations();
  const [text, setText] = useResettableState(data, (d) => d?.text ?? '');
  return (
    <Page>
      <PageHeader title={tx('Кризисная памятка')} back={{ to: '/diary', label: tx('Дневник') }} />
      <div className="bg-bad-wash text-bad rounded-card text-body p-4 font-semibold">
        {tx(
          'Если жизни угрожает опасность прямо сейчас — звоните 103 (скорая) или 112 с мобильного. Не оставляйте клиента одного.',
        )}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Section title={tx('Экстренные службы')}>
          <PhoneList items={EMERGENCY} />
        </Section>
        <Section title={tx('Телефоны доверия, круглосуточно')}>
          <PhoneList items={HOTLINES} />
          <p className="text-caption text-muted-foreground">
            {tx('Номера собраны из открытых источников в декабре 2026 года — проверьте номер своего города.')}
          </p>
        </Section>
      </div>
      <Section title={tx('Мои контакты на случай кризиса')}>
        <Textarea
          rows={5}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={tx('Супервизор, психиатр, кризисный центр вашего города…')}
          aria-label={tx('Мои контакты')}
        />
        <Button
          className="self-end"
          disabled={mut.saveCrisisPlan.isPending || text === (data?.text ?? '')}
          onClick={() =>
            mut.saveCrisisPlan.mutate(text, {
              onSuccess: () => toast.success(tx('Сохранено')),
              onError: (x) => toast.error(errorMessage(x)),
            })
          }
        >
          {tx('Сохранить')}
        </Button>
      </Section>
    </Page>
  );
}

function PhoneList({ items }: { items: { label: string; phone: string }[] }): ReactNode {
  return (
    <ul className="divide-line flex flex-col divide-y">
      {items.map((i, k) => (
        <li key={k}>
          <a href={telHref(i.phone)} className="hover:text-cta flex items-center gap-3 py-2.5">
            <Phone className="text-muted-foreground size-4" aria-hidden />
            <span className="text-control min-w-0 flex-1">{i.label}</span>
            <b className="tabular-nums">{i.phone}</b>
          </a>
        </li>
      ))}
    </ul>
  );
}
