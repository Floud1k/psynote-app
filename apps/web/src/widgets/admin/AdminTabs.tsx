import type { ReactNode } from 'react';
import { NavLink } from 'react-router';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/shared/ui';
import { tx } from '@/shared/i18n';

export interface AdminTab {
  to: string;
  label: string;
  end?: boolean;
}

/** Sub-navigation card beside the content (CRM RbacLayout look); a pill row on phones. */
export function AdminTabsLayout({
  tabs,
  children,
  label,
}: {
  tabs: AdminTab[];
  children: ReactNode;
  label: string;
}): ReactNode {
  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
      <nav
        aria-label={label}
        className="bg-paper rounded-card shadow-paper scrollbar-none flex shrink-0 gap-1 overflow-x-auto p-1.5 lg:w-56 lg:flex-col lg:gap-0 lg:p-0 lg:py-1.5"
      >
        {tabs.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.end ?? true}
            className={({ isActive }) =>
              cn(
                'text-control flex shrink-0 items-center justify-between gap-2 rounded-full px-4 py-2 transition-colors lg:rounded-none lg:py-2.5',
                isActive ? 'bg-cta/10 text-cta font-semibold' : 'hover:bg-glass-fill',
              )
            }
          >
            {t.label}
            <ChevronRight className="hidden size-4 opacity-50 lg:block" aria-hidden />
          </NavLink>
        ))}
      </nav>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/** Horizontal tab pills under a page header (catalog sections). */
export function TabPills({ tabs }: { tabs: AdminTab[] }): ReactNode {
  return (
    <nav
      aria-label={tx('Разделы')}
      className="bg-paper-sunk flex w-fit max-w-full gap-1 overflow-x-auto rounded-full p-1"
    >
      {tabs.map((t) => (
        <NavLink
          key={t.to}
          to={t.to}
          end={t.end ?? true}
          className={({ isActive }) =>
            cn(
              'text-control shrink-0 rounded-full px-3.5 py-1.5 font-medium transition-colors',
              isActive ? 'bg-paper shadow-seg text-ink' : 'text-muted-foreground hover:text-ink',
            )
          }
        >
          {t.label}
        </NavLink>
      ))}
    </nav>
  );
}
