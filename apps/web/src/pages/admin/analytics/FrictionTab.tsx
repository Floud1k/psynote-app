import type { ReactNode } from 'react';
import type { FrictionRow } from '@psynote/contracts';
import { StatTile } from '@/shared/ui';
import { DataTable, type Column } from '@/shared/data-ui';
import { useAnalyticsFriction } from '@/entities/admin/api';
import { screenLabel, targetLabel } from '@/entities/admin/analytics-labels';
import { tx } from '@/shared/i18n';
import { Loading, Section, usePeriod } from './common';

const columns = (what: string): Column<FrictionRow>[] => [
  {
    key: 'screen',
    header: tx('Экран'),
    cell: (r) => <span title={r.screen}>{screenLabel(r.screen)}</span>,
    sortValue: (r) => r.screen,
  },
  {
    key: 'target',
    header: what,
    cell: (r) => <span title={r.target}>{targetLabel(r.target) || '—'}</span>,
    sortValue: (r) => r.target,
  },
  { key: 'count', header: tx('Раз'), type: 'number', cell: (r) => r.count, sortValue: (r) => r.count },
  { key: 'users', header: tx('Людей'), type: 'number', cell: (r) => r.users, sortValue: (r) => r.users },
];
const key = (r: FrictionRow) => `${r.screen}|${r.target}`;

export default function FrictionTab(): ReactNode {
  const { range } = usePeriod();
  const { data } = useAnalyticsFriction(range);
  if (!data) return <Loading />;
  const empty = tx('Затыков не замечено');
  return (
    <>
      <Section
        title={tx('Где люди спотыкаются')}
        hint={tx('Включая анонимных посетителей страниц входа, регистрации и цен.')}
      >
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          <StatTile label={tx('Яростных кликов')} value={data.totals.rageClicks} />
          <StatTile label={tx('Кликов «в никуда»')} value={data.totals.deadClicks} />
          <StatTile label={tx('Ошибок')} value={data.totals.errors} />
          <StatTile label={tx('Неверно заполненных форм')} value={data.totals.invalidForms} />
        </div>
      </Section>
      <Section
        title={tx('Яростные клики')}
        hint={tx('3 и больше кликов за секунду в одно место: интерфейс не отреагировал так, как ждали.')}
      >
        <DataTable columns={columns(tx('Элемент'))} rows={data.rageClicks} rowKey={key} empty={empty} />
      </Section>
      <Section
        title={tx('Клики «в никуда»')}
        hint={tx('Нажатия на то, что выглядит кнопкой, но ей не является, или на неактивные кнопки.')}
      >
        <DataTable columns={columns(tx('Элемент'))} rows={data.deadClicks} rowKey={key} empty={empty} />
      </Section>
      <Section
        title={tx('Ошибки')}
        hint={tx(
          'Код ошибки сервера или JS_ERROR в браузере. SUBSCRIPTION_EXPIRED — попытки работать с истёкшей подпиской.',
        )}
      >
        <DataTable columns={columns(tx('Код'))} rows={data.errors} rowKey={key} empty={empty} />
      </Section>
      <Section title={tx('Формы с ошибками')}>
        <DataTable
          columns={[
            ...columns(tx('Форма')),
            {
              key: 'fields',
              header: tx('Поля'),
              cell: (r) => r.fields.map((f) => `${f.field} (${f.count})`).join(', '),
            },
          ]}
          rows={data.invalidForms}
          rowKey={key}
          empty={empty}
        />
      </Section>
    </>
  );
}
