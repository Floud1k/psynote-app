import { useState, type ReactNode } from 'react';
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

interface Props {
  app: MenuItem[];
  admin: MenuItem[];
  activeKey: string | undefined;
}

/**
 * Narrow glass strip on the left: the logo is always there and slides the icons out / folds them
 * away; each name shows as a tooltip. Admin sections sit behind one icon (a menu), settings at the bottom.
 */
export function Railbar({ app, admin, activeKey }: Props): ReactNode {
  const [open, toggle] = useRailOpen();
  const top = app.filter((i) => i.key !== 'settings');
  const settings = app.find((i) => i.key === 'settings');
  const item = (i: MenuItem) => (
    <li key={i.key}>
      <RailButton asChild label={i.label} className={railSectionClass(i.key === activeKey)}>
        <Link to={i.to} aria-current={i.key === activeKey ? 'page' : undefined} style={sectionVar(i.section)}>
          <i.icon className="size-5" aria-hidden />
        </Link>
      </RailButton>
    </li>
  );

  return (
    <div className="flex max-h-full min-h-0 w-15 shrink-0 flex-col items-center py-3">
      {/* The logo folds the menu away and slides it back out (the choice is remembered). */}
      <RailButton
        label={open ? tx('Скрыть меню') : tx('Показать меню')}
        aria-expanded={open}
        aria-controls="rail-menu"
        onClick={toggle}
        className="rounded-field grid size-10 shrink-0 cursor-pointer place-items-center transition-transform active:scale-95"
      >
        <Logo />
      </RailButton>
      <div
        id="rail-menu"
        inert={!open}
        className={cn(
          'grid min-h-0 w-full transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.05,0.7,0.1,1)] motion-reduce:transition-none',
          open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
        )}
      >
        <div className="flex min-h-0 flex-col items-center gap-3 overflow-hidden pt-3">
          <Divider />
          <ul className="flex min-h-0 w-full flex-col items-center gap-1.5 overflow-y-auto py-0.5 [scrollbar-width:none]">
            {top.map(item)}
          </ul>
          <Divider />
          <ul className="flex w-full shrink-0 flex-col items-center gap-1.5">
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
      </div>
    </div>
  );
}

const RAIL_KEY = 'psynote.rail';

/** Rail open or folded; folded by default, the last choice is kept on this device. */
function useRailOpen(): [boolean, () => void] {
  const [open, setOpen] = useState(() => {
    try {
      return localStorage.getItem(RAIL_KEY) === 'open';
    } catch {
      return false;
    }
  });
  const toggle = () =>
    setOpen((v) => {
      try {
        localStorage.setItem(RAIL_KEY, v ? 'closed' : 'open');
      } catch {
        // private mode: the choice just isn't remembered
      }
      return !v;
    });
  return [open, toggle];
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
