import type { ReactNode } from 'react';
import type { AuditEntry } from '@psynote/contracts';
import { DataTable, type Column } from '@/shared/data-ui';
import { fmtDateTime } from '@/entities/admin/helpers';
import { tx } from '@/shared/i18n';

/** Russian names for frequent actions; unknown ones show the raw code. */
export const ACTION_LABEL: Record<string, string> = {
  'auth.register': tx('Регистрация'),
  'auth.login': tx('Вход'),
  'auth.login_failed': tx('Неудачный вход'),
  'auth.password_changed': tx('Смена пароля'),
  'auth.refresh_reuse_detected': tx('Повторное использование токена'),
  'admin.user.create': tx('Создан пользователь'),
  'admin.user.update': tx('Изменён пользователь'),
  'admin.user.block': tx('Блокировка'),
  'admin.user.unblock': tx('Разблокировка'),
  'admin.user.reset_password': tx('Сброс пароля'),
  'admin.user.delete': tx('Удалён пользователь'),
  'admin.user.impersonate': tx('Вход от имени'),
  'admin.subscription.set': tx('Подписка изменена'),
  'admin.subscription.extend': tx('Подписка продлена'),
  'admin.plan.create': tx('Создан тариф'),
  'admin.plan.update': tx('Изменён тариф'),
};

export function actionLabel(action: string): string {
  return ACTION_LABEL[action] ?? action;
}

export function compactJson(meta: Record<string, unknown>): string {
  const keys = Object.keys(meta);
  if (!keys.length) return '';
  return JSON.stringify(meta);
}

export function AuditTable({
  rows,
  loading,
  showTarget = true,
}: {
  rows: AuditEntry[] | undefined;
  loading?: boolean;
  showTarget?: boolean;
}): ReactNode {
  const columns: Column<AuditEntry>[] = [
    { key: 'at', header: tx('Когда'), type: 'date', cell: (r) => fmtDateTime(r.at) },
    {
      key: 'action',
      header: tx('Действие'),
      cell: (r) => (
        <span className="flex flex-col">
          <span className="font-medium">{actionLabel(r.action)}</span>
          <span className="text-caption text-muted-foreground font-code">{r.action}</span>
        </span>
      ),
    },
    {
      key: 'actor',
      header: tx('Кто'),
      cell: (r) => (
        <span>
          {r.actorEmail ?? (r.actorId ? r.actorId.slice(0, 8) : tx('система'))}
          {r.impersonatorId ? (
            <span className="text-warn text-caption block">{tx('от имени пользователя')}</span>
          ) : null}
        </span>
      ),
    },
    ...(showTarget
      ? [
          {
            key: 'target',
            header: tx('Объект'),
            cell: (r: AuditEntry) =>
              r.targetType ? (
                <span className="font-code text-label">{`${r.targetType}:${r.targetId ?? ''}`}</span>
              ) : (
                '—'
              ),
          } satisfies Column<AuditEntry>,
        ]
      : []),
    {
      key: 'meta',
      header: tx('Детали'),
      hideOnCards: false,
      cell: (r) => (
        <code className="font-code text-caption text-muted-foreground break-all">{compactJson(r.meta)}</code>
      ),
    },
    {
      key: 'ip',
      header: 'IP',
      hideOnCards: true,
      cell: (r) => <span className="font-code text-caption">{r.ip ?? '—'}</span>,
    },
  ];
  return (
    <DataTable
      columns={columns}
      rows={rows}
      rowKey={(r) => r.id}
      loading={loading}
      dense
      caption={tx('Журнал аудита')}
      empty={tx('Записей нет')}
    />
  );
}
