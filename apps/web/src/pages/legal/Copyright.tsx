import type { ReactNode } from 'react';

/** «© 2025–2026 PsyNote · Lets Improove» — the end year is computed at runtime. */
export function copyrightText(now: Date = new Date()): string {
  const year = now.getFullYear();
  return `© ${year > 2025 ? `2025–${year}` : '2025'} PsyNote · Lets Improove`;
}

export function Copyright({ className }: { className?: string }): ReactNode {
  return <span className={className}>{copyrightText()}</span>;
}
