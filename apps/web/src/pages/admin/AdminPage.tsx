import type { ReactNode } from 'react';
import { useSection } from '@/shared/theme/section';

/** Common admin page wrapper: section tint + spacing. */
export function AdminPage({ children }: { children: ReactNode }): ReactNode {
  useSection('admin');
  return <div className="animate-fade-in flex flex-col gap-4 pt-1">{children}</div>;
}

export const ADMIN_CRUMB = { label: 'Администрирование' };
