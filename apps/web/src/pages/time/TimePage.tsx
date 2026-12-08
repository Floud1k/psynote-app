import { useState, type FormEvent, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { Check, Trash2 } from 'lucide-react';
import { SUPERVISION_TYPE_LABEL, SupervisionType } from '@psynote/contracts';
import { useClients } from '@/entities/practice/api';
import { useTechniqueStats, useTimeStats } from '@/entities/finance/api';
import { useJournalMutations, useSupervision, useTopics } from '@/entities/journal/api';
import { BarChart } from '@/shared/charts/BarChart';
import { PageHeader } from '@/shared/data-ui/PageHeader';
import { errorMessage } from '@/shared/api/errors';
import { dayMonth, localToday, WEEKDAYS_SHORT, weekday } from '@/shared/lib/dates';
import { formatMoney, parseMoney } from '@/shared/lib/money';
import { Button, Checkbox, EmptyState, FormField, Input, Select, Skeleton, StatTile, Textarea, ToggleChip, cn, toast } from '@/shared/ui';
import { ConfirmButton, Page, Pill, Section, Tabs } from '@/shared/ui-ext';

type Tab = 'stats' | 'techniques' | 'supervision';

/** "2 ч 30 мин" from minutes. */
export function hoursLabel(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m} мин`;
  return m ? `${h} ч ${m} мин` : `${h} ч`;
}

export default function TimePage(): ReactNode {
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'stats';
  return (
    <Page>
      <PageHeader title="Время" />
      <Tabs<Tab>
        tabs={[
          { value: 'stats', label: 'Статистика' },
          { value: 'techniques', label: 'Техники' },
          { value: 'supervision', label: 'Супервизия' },
        ]}
        value={tab}
        onChange={(v) => setParams({ tab: v }, { replace: true })}
      />
      {tab === 'stats' && <Stats />}
      {tab === 'techniques' && <Techniques />}
      {tab === 'supervision' && <Supervision />}
    </Page>
  );
}

function Stats(): ReactNode {
  const { data: t } = useTimeStats();
  if (!t) return <Skeleton className="rounded-card h-80" />;
  const today = localToday();
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <StatTile label="Сессий на неделе" value={t.totals.weekSessions} />
        <StatTile label="Часов на неделе" value={hoursLabel(t.totals.weekMinutes)} />
        <StatTile label="Средняя нагрузка" value={t.totals.avgLoad ?? '—'} />
        <StatTile label="Неявки (90 дней)" value={`${t.totals.noShowRate}%`} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Ближайшие 7 дней">
          <BarChart
            ariaLabel="Сессии по дням"
            bars={t.week.map((d) => ({ label: WEEKDAYS_SHORT[weekday(d.date)]!, value: d.sessions, highlight: d.date === today }))}
          />
        </Section>
        <Section title="Этот месяц по неделям" actions={<span className="text-meta text-muted-foreground">{t.totals.monthSessions} сессий · {hoursLabel(t.totals.monthMinutes)}</span>}>
          <BarChart ariaLabel="Сессии по неделям месяца" bars={t.month.map((r) => ({ label: r.label, value: r.sessions, caption: `${r.sessions}` }))} />
        </Section>
      </div>
      {t.totals.avgLoad !== null && t.totals.avgLoad >= 4 ? (
        <div className="bg-warn-wash text-warn rounded-card p-4">
          <p className="font-semibold">Высокая нагрузка</p>
          <p className="text-body">Средняя оценка тяжести сессий — {t.totals.avgLoad} из 5. Подумайте о супервизии и отдыхе.</p>
        </div>
      ) : null}
      <Section title={`Супервизия и развитие · ${t.supervision.year}`}>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {SupervisionType.options.map((k) => (
            <StatTile key={k} label={SUPERVISION_TYPE_LABEL[k]} value={`${t.supervision.hoursByType[k] ?? 0} ч`} />
          ))}
          <StatTile label="Потрачено" value={formatMoney(t.supervision.costMinor)} />
        </div>
      </Section>
    </div>
  );
}

function Techniques(): ReactNode {
  const { data } = useTechniqueStats();
  if (!data) return <Skeleton className="rounded-card h-64" />;
  return (
    <Section title="Эффективность техник">
      {data.length ? (
        <ul className="divide-line flex flex-col divide-y">
          {data.map((t) => {
            const pct = t.rated ? Math.round((t.worked / t.rated) * 100) : null;
            return (
              <li key={t.slug} className="flex flex-wrap items-center gap-2 py-2.5">
                <span className="text-item min-w-0 flex-1 font-medium">{t.title}</span>
                <span className="text-caption text-muted-foreground">{t.used}× · {t.clients} кл.</span>
                {pct !== null ? <Pill tone={pct >= 60 ? 'success' : pct >= 30 ? 'warning' : 'danger'}>сработала {pct}%</Pill> : <Pill>без оценки</Pill>}
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState title="Пока нечего показать" description="Отмечайте техники и результат в карточках сессий" />
      )}
    </Section>
  );
}

function Supervision(): ReactNode {
  const year = +localToday().slice(0, 4);
  const { data: records } = useSupervision();
  const { data: topics } = useTopics();
  const { data: clients } = useClients({ status: 'all' });
  const mut = useJournalMutations();
  const [type, setType] = useState<SupervisionType>('sup');
  const [date, setDate] = useState(localToday());
  const [hours, setHours] = useState('1');
  const [cost, setCost] = useState('');
  const [text, setText] = useState('');
  const [addExpense, setAddExpense] = useState(true);
  const [topic, setTopic] = useState('');
  const [topicClient, setTopicClient] = useState<string>('');

  const add = (e: FormEvent) => {
    e.preventDefault();
    const h = parseFloat(hours.replace(',', '.'));
    const c = parseMoney(cost || '0');
    if (!Number.isFinite(h) || c == null) return toast.error('Проверьте часы и стоимость');
    mut.addSupervision.mutate(
      { type, date, hours: h, costMinor: c, text, addExpense },
      { onSuccess: () => { setText(''); setCost(''); toast.success('Записано'); }, onError: (x) => toast.error(errorMessage(x)) },
    );
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="flex flex-col gap-4">
        <Section title="Добавить">
          <form onSubmit={add} className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-1.5">
              {SupervisionType.options.map((k) => (
                <ToggleChip key={k} on={type === k} onClick={() => setType(k)}>{SUPERVISION_TYPE_LABEL[k]}</ToggleChip>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2">
              <FormField label="Дата">{(p) => <Input {...p} type="date" value={date} onChange={(e) => setDate(e.target.value)} />}</FormField>
              <FormField label="Часы">{(p) => <Input {...p} inputMode="decimal" value={hours} onChange={(e) => setHours(e.target.value)} />}</FormField>
              <FormField label="Стоимость">{(p) => <Input {...p} inputMode="decimal" value={cost} placeholder="BYN" onChange={(e) => setCost(e.target.value)} />}</FormField>
            </div>
            <Textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="Что разбирали, выводы" aria-label="Заметка" />
            <Checkbox label="Добавить стоимость в траты месяца" checked={addExpense} onCheckedChange={setAddExpense} />
            <Button type="submit" className="self-end" disabled={mut.addSupervision.isPending}>Сохранить</Button>
          </form>
        </Section>
        <Section title={`Записи`}>
          {records?.length ? (
            <ul className="divide-line flex flex-col divide-y">
              {records.map((r) => (
                <li key={r.id} className="flex items-start gap-2 py-2.5">
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="text-control font-medium">
                      {SUPERVISION_TYPE_LABEL[r.type]} · {r.hours} ч{r.costMinor ? ` · ${formatMoney(r.costMinor)}` : ''}
                    </span>
                    <span className="text-caption text-muted-foreground">{dayMonth(r.date, `${year}-01-01`)}</span>
                    {r.text ? <span className="text-meta whitespace-pre-line">{r.text}</span> : null}
                  </div>
                  <ConfirmButton size="icon-sm" confirmLabel="Удалить?" onConfirm={() => mut.removeSupervision.mutate(r.id)}>
                    <Trash2 className="size-3.5" />
                  </ConfirmButton>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-meta text-muted-foreground">Записей пока нет.</p>
          )}
        </Section>
      </div>
      <Section title="Темы к супервизии">
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!topic.trim()) return;
            mut.addTopic.mutate({ text: topic, date: localToday(), clientId: topicClient || null }, { onSuccess: () => setTopic('') });
          }}
        >
          <Textarea rows={2} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Что хочется обсудить" aria-label="Тема" />
          <div className="flex gap-2">
            <Select
              title="Клиент"
              placeholder="Без клиента"
              className="flex-1"
              value={topicClient || undefined}
              onValueChange={setTopicClient}
              options={[{ value: '', label: 'Без клиента' }, ...(clients ?? []).map((c) => ({ value: c.id, label: c.name }))] as { value: string; label: string }[]}
              search={{ placeholder: 'Имя', empty: 'Никого' }}
            />
            <Button type="submit" variant="secondary" disabled={!topic.trim()}>Добавить</Button>
          </div>
        </form>
        {topics?.length ? (
          <ul className="flex flex-col gap-2">
            {topics.map((t) => (
              <li key={t.id} className={cn('bg-paper-sunk rounded-well flex items-start gap-2 px-3 py-2', t.resolved && 'opacity-60')}>
                <Button
                  variant={t.resolved ? 'default' : 'outline'}
                  size="icon-sm"
                  aria-label={t.resolved ? 'Вернуть в работу' : 'Обсудили'}
                  onClick={() => mut.updateTopic.mutate({ id: t.id, resolved: !t.resolved })}
                >
                  <Check className="size-3.5" />
                </Button>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className={cn('text-body', t.resolved && 'line-through')}>{t.text}</span>
                  <span className="text-caption text-muted-foreground">{[t.clientName, dayMonth(t.date)].filter(Boolean).join(' · ')}</span>
                </div>
                <ConfirmButton size="icon-sm" confirmLabel="Удалить?" onConfirm={() => mut.removeTopic.mutate(t.id)}>
                  <Trash2 className="size-3.5" />
                </ConfirmButton>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-meta text-muted-foreground">Записывайте вопросы по ходу работы — к супервизии всё будет под рукой.</p>
        )}
      </Section>
    </div>
  );
}
