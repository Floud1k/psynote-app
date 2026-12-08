import { useSyncExternalStore } from 'react';

/**
 * Below Tailwind's `sm` the layout is a phone's. The same width as the CSS
 * breakpoint, so a component that switches in script switches together with
 * the classes around it.
 */
export const COMPACT_QUERY = '(max-width: 639.98px)';

/** One subscribe function per query, so React does not resubscribe on every render. */
const subscribers = new Map<string, (notify: () => void) => () => void>();

function subscribeTo(query: string): (notify: () => void) => () => void {
  let subscribe = subscribers.get(query);
  if (!subscribe) {
    subscribe = (notify) => {
      if (typeof window.matchMedia !== 'function') return () => undefined;
      const media = window.matchMedia(query);
      media.addEventListener('change', notify);
      return () => {
        media.removeEventListener('change', notify);
      };
    };
    subscribers.set(query, subscribe);
  }
  return subscribe;
}

/** Whether a media query matches now, re-rendering when it stops or starts to. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    subscribeTo(query),
    // jsdom has no matchMedia: there, as on a server, the wide layout is assumed.
    () => typeof window.matchMedia === 'function' && window.matchMedia(query).matches,
    () => false,
  );
}

/** A phone-sized screen: pickers open as sheets from the bottom, not as popovers. */
export function useCompact(): boolean {
  return useMediaQuery(COMPACT_QUERY);
}
