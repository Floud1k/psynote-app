import { useId, type ReactNode } from 'react';
import { cn } from '@/shared/ui';
import { SantaHat } from '@/shared/fx/SantaHat';
import { isSnowSeason } from '@/shared/fx/season';
import { useHatKnockedOff } from '@/shared/fx/newYearEgg';

/** PsyNote mark: a notebook leaf with a soft accent dot. */
export function Logo({
  size = 'small',
  className,
}: {
  size?: 'small' | 'large';
  className?: string;
}): ReactNode {
  const px = size === 'large' ? 52 : 34;
  const hat = useHatKnockedOff();
  // Unique per instance: a hidden copy's gradient would otherwise blank out the visible one.
  const gid = `psn-g-${useId().replace(/:/g, '')}`;
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <span className="relative inline-flex shrink-0">
        <svg width={px} height={px} viewBox="0 0 40 40" aria-hidden className="shrink-0">
          <defs>
            <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="var(--color-cta)" />
              <stop offset="1" stopColor="var(--color-topic-violet)" />
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="36" height="36" rx="11" fill={`url(#${gid})`} />
          <path d="M13 11h11a5 5 0 0 1 5 5v13H16a3 3 0 0 1-3-3V11Z" fill="#fff" opacity="0.94" />
          <path
            d="M17 17h8M17 21h8M17 25h5"
            stroke="var(--color-cta)"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <circle cx="29.5" cy="11" r="3.2" fill="#fff" />
        </svg>
        {/* New-year season: a Santa hat on the mark. */}
        {isSnowSeason() ? (
          <SantaHat
            className={cn(
              'absolute left-1/2 max-w-none -translate-x-1/2 -rotate-[30deg]',
              size === 'large' ? '-top-5 w-12' : '-top-3.5 w-8',
              // Easter egg: the hat flies off on a tap and drops back on.
              hat === 'off' && 'psn-hat-off',
              hat === 'back' && 'psn-hat-back',
            )}
          />
        ) : null}
      </span>
      {size === 'large' ? <span className="text-section font-bold tracking-tight">PsyNote</span> : null}
    </span>
  );
}
