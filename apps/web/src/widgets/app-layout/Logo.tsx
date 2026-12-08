import type { ReactNode } from 'react';
import { cn } from '@/shared/ui';

/** PsyNote mark: a notebook leaf with a soft accent dot. */
export function Logo({ size = 'small', className }: { size?: 'small' | 'large'; className?: string }): ReactNode {
  const px = size === 'large' ? 52 : 34;
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <svg width={px} height={px} viewBox="0 0 40 40" aria-hidden className="shrink-0">
        <defs>
          <linearGradient id="psn-g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--color-cta)" />
            <stop offset="1" stopColor="var(--color-topic-violet)" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="36" height="36" rx="11" fill="url(#psn-g)" />
        <path d="M13 11h11a5 5 0 0 1 5 5v13H16a3 3 0 0 1-3-3V11Z" fill="#fff" opacity="0.94" />
        <path d="M17 17h8M17 21h8M17 25h5" stroke="var(--color-cta)" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="29.5" cy="11" r="3.2" fill="#fff" />
      </svg>
      {size === 'large' ? <span className="text-section font-bold tracking-tight">PsyNote</span> : null}
    </span>
  );
}
