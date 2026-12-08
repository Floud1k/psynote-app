import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { cn } from '@/shared/ui';
import type { MenuItem } from './menu';
import { sectionVar } from './railStyles';
import { tx } from '@/shared/i18n';

const ITEM =
  'rounded-well text-control flex h-10 w-full items-center gap-2.5 px-2.5 text-left font-medium transition-colors';

/** Labelled menu that slides out next to the rail on hover (same items, readable names). */
export function MenuPanel({
  app,
  admin,
  activeKey,
  onNavigate,
}: {
  app: MenuItem[];
  admin: MenuItem[];
  activeKey: string | undefined;
  onNavigate: () => void;
}): ReactNode {
  const row = (i: MenuItem) => {
    const active = i.key === activeKey;
    return (
      <li key={i.key}>
        <Link
          to={i.to}
          onClick={onNavigate}
          style={sectionVar(i.section)}
          aria-current={active ? 'page' : undefined}
          className={cn(
            ITEM,
            active ? 'bg-paper shadow-seg text-ink dark:bg-ink/10' : 'text-ink/80 hover:bg-glass-fill',
          )}
        >
          <i.icon className="size-4.5 shrink-0 text-(--section)" aria-hidden />
          <span className="truncate">{i.label}</span>
        </Link>
      </li>
    );
  };
  return (
    <div className="flex h-full w-60 flex-col gap-1 overflow-y-auto px-2.5 py-3">
      <p className="text-label text-muted-foreground px-2.5 pt-1 pb-1.5 font-semibold">{tx('Блокнот')}</p>
      <ul className="flex flex-col gap-0.5">{app.map(row)}</ul>
      {admin.length ? (
        <>
          <p className="text-label text-muted-foreground mt-3 px-2.5 pb-1.5 font-semibold">
            {tx('Администрирование')}
          </p>
          <ul className="flex flex-col gap-0.5">{admin.map(row)}</ul>
        </>
      ) : null}
    </div>
  );
}
