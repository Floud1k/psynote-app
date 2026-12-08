import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { isSnowSeason } from './season';

/**
 * New-year easter egg: a tap on the logo knocks the Santa hat off and lets a short snowfall run
 * (about four seconds, then everything is back). Only in the season.
 */
const EVENT = 'psynote:new-year-egg';
const SNOW_MS = 4200;
const HAT_MS = 2600;
const FLAKES = 46;

export function playNewYearEgg(): void {
  if (!isSnowSeason()) return;
  window.dispatchEvent(new CustomEvent(EVENT));
}

/** The logo's hat: 'idle' (on, no animation), 'off' (flying away), 'back' (dropping back on). */
export type HatState = 'idle' | 'off' | 'back';

export function useHatKnockedOff(): HatState {
  const [state, setState] = useState<HatState>('idle');
  useEffect(() => {
    let timer: number | undefined;
    const on = () => {
      setState('off');
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setState('back'), HAT_MS);
    };
    window.addEventListener(EVENT, on);
    return () => {
      window.removeEventListener(EVENT, on);
      window.clearTimeout(timer);
    };
  }, []);
  return state;
}

interface Flake {
  id: number;
  style: CSSProperties;
}

function makeFlakes(seed: number): Flake[] {
  return Array.from({ length: FLAKES }, (_, i) => {
    const size = 4 + Math.random() * 6;
    return {
      id: seed * 1000 + i,
      style: {
        left: `${Math.random() * 100}vw`,
        width: size,
        height: size,
        opacity: 0.55 + Math.random() * 0.4,
        animationDuration: `${2.4 + Math.random() * 1.8}s`,
        animationDelay: `${Math.random() * 1.2}s`,
        '--psn-drift': `${(Math.random() - 0.5) * 120}px`,
      } as CSSProperties,
    };
  });
}

/** Mounted once in the app shell: draws the snowfall over everything while the egg plays. */
export function NewYearSnow(): ReactNode {
  const [flakes, setFlakes] = useState<Flake[] | null>(null);
  useEffect(() => {
    let timer: number | undefined;
    let n = 0;
    // Plays even with "reduce motion": it runs only on the user's own tap, briefly and without flashing.
    const on = () => {
      n += 1;
      setFlakes(makeFlakes(n));
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setFlakes(null), SNOW_MS + 1400);
    };
    window.addEventListener(EVENT, on);
    return () => {
      window.removeEventListener(EVENT, on);
      window.clearTimeout(timer);
    };
  }, []);
  if (!flakes) return null;
  return createPortal(
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[60] overflow-hidden">
      {flakes.map((f) => (
        <span key={f.id} className="psn-flake" style={f.style} />
      ))}
    </div>,
    document.body,
  );
}
