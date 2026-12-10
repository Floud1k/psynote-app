import { useState, type FormEvent, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { Check, Trash2 } from 'lucide-react';
import { SupervisionType } from '@psynote/contracts';
import { SUPERVISION_TYPE_LABEL } from '@/shared/lib/labels';
import { useClients } from '@/entities/practice/api';
import { useTechniqueStats, useTimeStats } from '@/entities/finance/api';
import { useJournalMutations, useSupervision, useTopics } from '@/entities/journal/api';
import { BarChart } from '@/shared/charts/BarChart';
import { PageHeader } from '@/shared/data-ui/PageHeader';
import { errorMessage } from '@/shared/api/errors';
import { dayMonth, localToday, WEEKDAYS_SHORT, weekday } from '@/shared/lib/dates';
import { formatMoney, parseMoney, getDisplayCurrency } from '@/shared/lib/money';
import {
  Button,
  Checkbox,
  EmptyState,
  FormField,
  Input,
  Select,
  Skeleton,
  StatTile,
  Textarea,
  ToggleChip,
  cn,
  toast,
  DateField,
} from '@/shared/ui';
import { ConfirmButton, Page, Pill, Section, Tabs } from '@/shared/ui-ext';
import { tx } from '@/shared/i18n';

type Tab = 'stats' | 'techniques' | 'supervision';

/** "2 ч 30 мин" from minutes. */
export function hoursLabel(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return tx('{{v0}} мин', { v0: m });
  return m ? tx('{{v0}} ч {{v1}} мин', { v0: h, v1: m }) : tx('{{v0}} ч', { v0: h });
}

export default function TimePage(): ReactNode {
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'stats';
  return (
    <Page>
      <PageHeader title={tx('Время')} />
      <Tabs<Tab>
        tabs={[
          { value: 'stats', label: tx('Статистика') },
          { value: 'techniques', label: tx('Техники') },
          { value: 'supervision', label: tx('Супервизия') },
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
        <StatTile label={tx('Сессий на неделе')} value={t.totals.weekSessions} />
        <StatTile label={tx('Часов на неделе')} value={hoursLabel(t.totals.weekMinutes)} />
        <StatTile label={tx('Средняя нагрузка')} value={t.totals.avgLoad ?? '—'} />
        <StatTile label={tx('Неявки (90 дней)')} value={`${t.totals.noShowRate}%`} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Section title={tx('Ближайшие 7 дней')}>
          <BarChart
            ariaLabel={tx('Сессии по дням')}
            bars={t.week.map((d) => ({
              label: WEEKDAYS_SHORT[weekday(d.date)]!,
              value: d.sessions,
              highlight: d.date === today,
            }))}
          />
        </Section>
        <Section
          title={tx('Этот месяц по неделям')}
          actions={
            <span className="text-meta text-muted-foreground">
              {t.totals.monthSessions} {tx('сессий ·')} {hoursLabel(t.totals.monthMinutes)}
            </span>
          }
        >
          <BarChart
            ariaLabel={tx('Сессии по неделям месяца')}
            bars={t.month.map((r) => ({ label: r.label, value: r.sessions, caption: `${r.sessions}` }))}
          />
        </Section>
      </div>
      {t.totals.avgLoad !== null && t.totals.avgLoad >= 4 ? (
        <div className="bg-warn-wash text-warn rounded-card p-4">
          <p className="font-semibold">{tx('Высокая нагрузка')}</p>
          <p className="text-body">
            {tx('Средняя оценка тяжести сессий —')} {t.totals.avgLoad}{' '}
            {tx('из 5. Подумайте о супервизии и отдыхе.')}
          </p>
        </div>
      ) : null}
      <Section title={tx('Супервизия и развитие · {{v0}}', { v0: t.supervision.year })}>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {SupervisionType.options.map((k) => (
            <StatTile
              key={k}
              label={SUPERVISION_TYPE_LABEL[k]}
              value={tx('{{v0}} ч', { v0: t.supervision.hoursByType[k] ?? 0 })}
            />
          ))}
          <StatTile label={tx('Потрачено')} value={formatMoney(t.supervision.costMinor)} />
        </div>
      </Section>
    </div>
  );
}

function Techniques(): ReactNode {
  const { data } = useTechniqueStats();
  if (!data) return <Skeleton className="rounded-card h-64" />;
  return (
    <Section title={tx('Эффективность техник')}>
      {data.length ? (
        <ul className="divide-line flex flex-col divide-y">
          {data.map((t) => {
            const pct = t.rated ? Math.round((t.worked / t.rated) * 100) : null;
            return (
              <li key={t.slug} className="flex flex-wrap items-center gap-2 py-2.5">
                <span className="text-item min-w-0 flex-1 font-medium">{t.title}</span>
                <span className="text-caption text-muted-foreground">
                  {t.used}× · {t.clients} {tx('кл.')}
                </span>
                {pct !== null ? (
                  <Pill tone={pct >= 60 ? 'success' : pct >= 30 ? 'warning' : 'danger'}>
                    {tx('сработала')} {pct}%
                  </Pill>
                ) : (
                  <Pill>{tx('без оценки')}</Pill>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState
          title={tx('Пока нечего показать')}
          description={tx('Отмечайте техники и результат в карточках сессий')}
        />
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
    if (!Number.isFinite(h) || c == null) return toast.error(tx('Проверьте часы и стоимость'));
    mut.addSupervision.mutate(
      { type, date, hours: h, costMinor: c, text, addExpense },
      {
        onSuccess: () => {
          setText('');
          setCost('');
          toast.success(tx('Записано'));
        },
        onError: (x) => toast.error(errorMessage(x)),
      },
    );
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="flex flex-col gap-4">
        <Section title={tx('Добавить')}>
          <form onSubmit={add} className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-1.5">
              {SupervisionType.options.map((k) => (
                <ToggleChip key={k} on={type === k} onClick={() => setType(k)}>
                  {SUPERVISION_TYPE_LABEL[k]}
                </ToggleChip>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2">
              <FormField label={tx('Дата')}>
                {(p) => <DateField {...p} value={date} onChange={(v) => setDate(v)} />}
              </FormField>
              <FormField label={tx('Часы')}>
                {(p) => (
                  <Input
                    {...p}
                    inputMode="decimal"
                    value={hours}
                    onChange={(e) => setHours(e.target.value)}
                  />
                )}
              </FormField>
              <FormField label={tx('Стоимость')}>
                {(p) => (
                  <Input
                    {...p}
                    inputMode="decimal"
                    value={cost}
                    placeholder={getDisplayCurrency()}
                    onChange={(e) => setCost(e.target.value)}
                  />
                )}
              </FormField>
            </div>
            <Textarea
              rows={2}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={tx('Что разбирали, выводы')}
              aria-label={tx('Заметка')}
            />
            <Checkbox
              label={tx('Добавить стоимость в расходы месяца')}
              checked={addExpense}
              onCheckedChange={setAddExpense}
            />
            <Button type="submit" className="self-end" disabled={mut.addSupervision.isPending}>
              {tx('Сохранить')}
            </Button>
          </form>
        </Section>
        <Section title={tx('Записи')}>
          {records?.length ? (
            <ul className="divide-line flex flex-col divide-y">
              {records.map((r) => (
                <li key={r.id} className="flex items-start gap-2 py-2.5">
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="text-control font-medium">
                      {SUPERVISION_TYPE_LABEL[r.type]} · {r.hours} {tx('ч')}
                      {r.costMinor ? ` · ${formatMoney(r.costMinor)}` : ''}
                    </span>
                    <span className="text-caption text-muted-foreground">
                      {dayMonth(r.date, `${year}-01-01`)}
                    </span>
                    {r.text ? <span className="text-meta whitespace-pre-line">{r.text}</span> : null}
                  </div>
                  <ConfirmButton
                    size="icon-sm"
                    confirmLabel={tx('Удалить?')}
                    onConfirm={() => mut.removeSupervision.mutate(r.id)}
                  >
                    <Trash2 className="size-3.5" />
                  </ConfirmButton>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              title={tx('Записей пока нет.')}
              description={tx('Отмечайте супервизии и личную терапию — здесь будут часы и расходы за год.')}
            />
          )}
        </Section>
      </div>
      <Section title={tx('Темы к супервизии')}>
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!topic.trim()) return;
            mut.addTopic.mutate(
              { text: topic, date: localToday(), clientId: topicClient || null },
              { onSuccess: () => setTopic('') },
            );
          }}
        >
          <Textarea
            rows={2}
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder={tx('Что хочется обсудить')}
            aria-label={tx('Тема')}
          />
          <div className="flex gap-2">
            <Select
              title={tx('Клиент')}
              placeholder={tx('Без клиента')}
              className="flex-1"
              value={topicClient || undefined}
              onValueChange={setTopicClient}
              options={
                [
                  { value: '', label: tx('Без клиента') },
                  ...(clients ?? []).map((c) => ({ value: c.id, label: c.name })),
                ] as { value: string; label: string }[]
              }
              search={{ placeholder: tx('Имя'), empty: tx('Никого') }}
            />
            <Button type="submit" variant="secondary" disabled={!topic.trim()}>
              {tx('Добавить')}
            </Button>
          </div>
        </form>
        {topics?.length ? (
          <ul className="flex flex-col gap-2">
            {topics.map((t) => (
              <li
                key={t.id}
                className={cn(
                  'bg-paper-sunk rounded-well flex items-start gap-2 px-3 py-2',
                  t.resolved && 'opacity-60',
                )}
              >
                <Button
                  variant={t.resolved ? 'default' : 'outline'}
                  size="icon-sm"
                  aria-label={t.resolved ? tx('Вернуть в работу') : tx('Обсудили')}
                  onClick={() => mut.updateTopic.mutate({ id: t.id, resolved: !t.resolved })}
                >
                  <Check className="size-3.5" />
                </Button>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className={cn('text-body', t.resolved && 'line-through')}>{t.text}</span>
                  <span className="text-caption text-muted-foreground">
                    {[t.clientName, dayMonth(t.date)].filter(Boolean).join(' · ')}
                  </span>
                </div>
                <ConfirmButton
                  size="icon-sm"
                  confirmLabel={tx('Удалить?')}
                  onConfirm={() => mut.removeTopic.mutate(t.id)}
                >
                  <Trash2 className="size-3.5" />
                </ConfirmButton>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-meta text-muted-foreground">
            {tx('Записывайте вопросы по ходу работы — к супервизии всё будет под рукой.')}
          </p>
        )}
      </Section>
    </div>
  );
}
