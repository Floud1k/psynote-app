import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { MenuItem } from './menu';
import { AccountMenu } from './AccountMenu';
import { Logo } from './Logo';
import { RailButton } from './RailButton';
import { railSectionClass, sectionVar } from './railStyles';
import { tx } from '@/shared/i18n';

interface Props {
  app: MenuItem[];
  admin: MenuItem[];
  activeKey: string | undefined;
  /** Panel with labels is open: tooltips would duplicate it. */
  expanded: boolean;
}

/** Narrow glass strip of icons on the left, always visible. Settings sit at the bottom. */
export function Railbar({ app, admin, activeKey, expanded }: Props): ReactNode {
  const top = app.filter((i) => i.key !== 'settings');
  const settings = app.find((i) => i.key === 'settings');
  const item = (i: MenuItem) => (
    <li key={i.key}>
      <RailButton
        asChild
        label={i.label}
        hideTip={expanded}
        className={railSectionClass(i.key === activeKey)}
      >
        <Link to={i.to} aria-current={i.key === activeKey ? 'page' : undefined} style={sectionVar(i.section)}>
          <i.icon className="size-5" aria-hidden />
        </Link>
      </RailButton>
    </li>
  );

  return (
    <div className="flex w-15 shrink-0 flex-col items-center gap-3 py-3">
      <RailButton asChild label={tx('PsyNote — Сегодня')} hideTip={expanded}>
        <Link to="/today" className="rounded-field grid size-10 shrink-0 place-items-center">
          <Logo />
        </Link>
      </RailButton>
      <Divider />
      <ul className="flex min-h-0 w-full flex-1 flex-col items-center gap-1.5 overflow-y-auto py-0.5 [scrollbar-width:none]">
        {top.map(item)}
        {admin.length ? (
          <>
            <li aria-hidden className="py-1">
              <Divider />
            </li>
            {admin.map(item)}
          </>
        ) : null}
      </ul>
      {settings ? <ul className="flex w-full flex-col items-center gap-1.5">{item(settings)}</ul> : null}
      <Divider />
      <AccountMenu />
    </div>
  );
}

export function Divider(): ReactNode {
  return <span aria-hidden className="bg-line block h-px w-6 shrink-0" />;
}
