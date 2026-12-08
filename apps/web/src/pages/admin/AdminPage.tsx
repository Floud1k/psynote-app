import type { ReactNode } from 'react';
import { useSection } from '@/shared/theme/section';
import { tx } from '@/shared/i18n';

/** Common admin page wrapper: section tint + spacing. */
export function AdminPage({ children }: { children: ReactNode }): ReactNode {
  useSection('admin');
  return <div className="flex flex-col gap-4 pt-1">{children}</div>;
}

export const ADMIN_CRUMB = { label: tx('Администрирование') };
