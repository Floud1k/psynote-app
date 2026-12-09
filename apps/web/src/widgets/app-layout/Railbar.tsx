import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { ShieldCheck } from 'lucide-react';
import type { MenuItem } from './menu';
import { AccountMenu } from './AccountMenu';
import { Logo } from './Logo';
import { RailButton } from './RailButton';
import { RAIL_BUTTON, railSectionClass, sectionVar } from './railStyles';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
  cn,
} from '@/shared/ui';
import { tx } from '@/shared/i18n';
import { playNewYearEgg } from '@/shared/fx/newYearEgg';

interface Props {
  app: MenuItem[];
  admin: MenuItem[];
  activeKey: string | undefined;
}

/**
 * Narrow glass strip of icons on the left, always visible; each name shows as a tooltip.
 * Admin sections sit behind one icon (a menu), settings at the bottom.
 */
export function Railbar({ app, admin, activeKey }: Props): ReactNode {
  const top = app.filter((i) => i.key !== 'settings');
  const settings = app.find((i) => i.key === 'settings');
  const item = (i: MenuItem) => (
    <li key={i.key}>
      <RailButton asChild label={i.label} className={railSectionClass(i.key === activeKey)}>
        <Link
          to={i.to}
          data-track={`nav.rail.${i.key}`}
          aria-current={i.key === activeKey ? 'page' : undefined}
          style={sectionVar(i.section)}
        >
          <i.icon className="size-5" aria-hidden />
        </Link>
      </RailButton>
    </li>
  );

  return (
    <div className="flex w-15 shrink-0 flex-col items-center gap-3 py-3">
      <RailButton asChild label={tx('PsyNote — Сегодня')}>
        <Link
          to="/today"
          onClick={playNewYearEgg}
          className="rounded-field grid size-10 shrink-0 place-items-center"
        >
          <Logo />
        </Link>
      </RailButton>
      <Divider />
      <ul className="flex min-h-0 w-full flex-1 flex-col items-center gap-1.5 overflow-y-auto py-0.5 [scrollbar-width:none]">
        {top.map(item)}
      </ul>
      <ul className="flex w-full flex-col items-center gap-1.5">
        {admin.length ? (
          <li>
            <AdminMenu admin={admin} activeKey={activeKey} />
          </li>
        ) : null}
        {settings ? item(settings) : null}
      </ul>
      <Divider />
      <AccountMenu />
    </div>
  );
}

/** «Администрирование» as one rail icon that opens the list of admin sections. */
function AdminMenu({ admin, activeKey }: { admin: MenuItem[]; activeKey: string | undefined }): ReactNode {
  const navigate = useNavigate();
  const active = admin.find((i) => i.key === activeKey);
  return (
    <DropdownMenu>
      <RailButton label={tx('Администрирование')} asChild>
        <DropdownMenuTrigger
          className={cn(RAIL_BUTTON, railSectionClass(Boolean(active)))}
          style={sectionVar('admin')}
          aria-current={active ? 'page' : undefined}
        >
          <ShieldCheck className="size-5" aria-hidden />
        </DropdownMenuTrigger>
      </RailButton>
      <DropdownMenuContent side="right" align="end" sideOffset={12} className="w-56">
        <DropdownMenuLabel className="text-caption text-muted-foreground px-2.5 py-1.5 font-semibold">
          {tx('Администрирование')}
        </DropdownMenuLabel>
        {admin.map((i) => (
          <DropdownMenuItem
            key={i.key}
            data-track={`nav.admin.${i.key}`}
            onSelect={() => navigate(i.to)}
            className={cn(i.key === activeKey && 'bg-paper-sunk font-semibold')}
          >
            <i.icon className="size-4 text-(--section)" style={sectionVar(i.section)} aria-hidden /> {i.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function Divider(): ReactNode {
  return <span aria-hidden className="bg-line block h-px w-6 shrink-0" />;
}
