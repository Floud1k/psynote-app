import * as AvatarPrimitive from '@radix-ui/react-avatar';
import type { ReactNode } from 'react';

import { cn } from './cn.js';

interface AvatarProps {
  src?: string | null;
  name: string;
  className?: string;
  referrerPolicy?: 'no-referrer';
}

/**
 * Falls back to initials rather than a generic silhouette: in a member list,
 * initials still tell you which row is which while images load or fail.
 */
export function Avatar({ src, name, className, referrerPolicy }: AvatarProps): ReactNode {
  return (
    <AvatarPrimitive.Root
      className={cn('relative flex h-8 w-8 shrink-0 overflow-hidden rounded-full', className)}
    >
      {src ? (
        <AvatarPrimitive.Image
          src={src}
          alt={name}
          referrerPolicy={referrerPolicy}
          className="h-full w-full object-cover"
        />
      ) : null}
      <AvatarPrimitive.Fallback className="bg-muted text-muted-foreground flex h-full w-full items-center justify-center text-xs font-medium">
        {initials(name)}
      </AvatarPrimitive.Fallback>
    </AvatarPrimitive.Root>
  );
}

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}
