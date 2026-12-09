import {
  loadStripe,
  type Appearance,
  type CustomFontSource,
  type Stripe,
  type StripeElementLocale,
} from '@stripe/stripe-js';
import { currentLang } from '@/shared/i18n';

/** Languages of the app that Stripe Elements speaks; the rest follow the browser. */
const STRIPE_LOCALES: Record<string, StripeElementLocale> = { ru: 'ru', en: 'en', pl: 'pl' };

const loaded = new Map<string, Promise<Stripe | null>>();

/** Stripe.js once per key and language (it is loaded from js.stripe.com on first use). */
export function stripeFor(publishableKey: string): Promise<Stripe | null> {
  const locale = STRIPE_LOCALES[currentLang()] ?? 'auto';
  const key = `${publishableKey}|${locale}`;
  let p = loaded.get(key);
  if (!p) {
    p = loadStripe(publishableKey, { locale });
    loaded.set(key, p);
  }
  return p;
}

/**
 * A theme token as `rgb()/rgba()`: the tokens may be `color-mix()`/`oklch()`, which Stripe's
 * frames do not understand, so the browser paints it on a 1×1 canvas and we read the pixel.
 */
export function tokenColor(name: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback;
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  if (!raw) return fallback;
  if (/^#[0-9a-f]{3,8}$/i.test(raw) || /^rgba?\(/i.test(raw)) return raw;
  try {
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    if (!ctx) return fallback;
    ctx.fillStyle = fallback;
    ctx.fillStyle = raw;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data as unknown as number[];
    return a === 255 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${(a! / 255).toFixed(3)})`;
  } catch {
    return fallback;
  }
}

/** Our Geist, served from /fonts with CORS so Stripe's frames can use it. */
export function stripeFonts(
  origin = typeof window === 'undefined' ? '' : window.location.origin,
): CustomFontSource[] {
  const subsets: [string, string][] = [
    [
      'latin',
      'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
    ],
    [
      'latin-ext',
      'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF',
    ],
    ['cyrillic', 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116'],
    ['cyrillic-ext', 'U+0460-052F,U+1C80-1C8A,U+20B4,U+2DE0-2DFF,U+A640-A69F,U+FE2E-FE2F'],
  ];
  return subsets.map(([subset, unicodeRange]) => ({
    family: 'Geist',
    src: `url(${origin}/fonts/geist-${subset}-wght-normal.woff2)`,
    weight: '100 900',
    display: 'swap',
    unicodeRange,
  }));
}

/** The payment form in the app's own look: colours, type and radii come from the current theme. */
export function stripeAppearance(): Appearance {
  const cta = tokenColor('--color-cta', '#3b5bdb');
  const ink = tokenColor('--color-ink', '#14161b');
  const muted = tokenColor('--color-muted-foreground', '#5f6774');
  const paper = tokenColor('--color-paper', '#ffffff');
  const sunk = tokenColor('--color-paper-sunk', '#f5f6f8');
  const line = tokenColor('--color-line', 'rgba(20, 32, 56, 0.08)');
  const bad = tokenColor('--color-bad', '#c9372f');
  const dark = typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
  return {
    theme: dark ? 'night' : 'stripe',
    variables: {
      fontFamily: "Geist, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif",
      fontSizeBase: '15px',
      fontWeightMedium: '500',
      colorPrimary: cta,
      colorBackground: paper,
      colorText: ink,
      colorTextSecondary: muted,
      colorTextPlaceholder: muted,
      colorDanger: bad,
      colorIcon: muted,
      borderRadius: '12px',
      spacingUnit: '4px',
      gridRowSpacing: '14px',
      focusBoxShadow: `0 0 0 3px ${withAlpha(cta, 0.22)}`,
      focusOutline: 'none',
    },
    rules: {
      '.Input': {
        backgroundColor: sunk,
        border: `1px solid ${line}`,
        boxShadow: 'none',
        padding: '12px 14px',
      },
      '.Input:focus': { borderColor: cta },
      '.Input--invalid': { borderColor: bad },
      '.Label': { fontWeight: '500', color: ink, marginBottom: '6px' },
      '.Tab': { backgroundColor: sunk, border: `1px solid ${line}`, boxShadow: 'none' },
      '.Tab:hover': { color: ink },
      '.Tab--selected': { borderColor: cta, backgroundColor: paper, boxShadow: `0 0 0 1px ${cta}` },
      '.AccordionItem': { backgroundColor: sunk, border: `1px solid ${line}`, boxShadow: 'none' },
      '.Block': { backgroundColor: sunk, border: `1px solid ${line}`, boxShadow: 'none' },
    },
  };
}

/** `rgb(1, 2, 3)` / `#rrggbb` → the same colour with alpha. */
export function withAlpha(color: string, alpha: number): string {
  const rgb = color.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (rgb) return `rgba(${rgb[1]}, ${rgb[2]}, ${rgb[3]}, ${alpha})`;
  const hex = color.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i);
  if (hex)
    return `rgba(${parseInt(hex[1]!, 16)}, ${parseInt(hex[2]!, 16)}, ${parseInt(hex[3]!, 16)}, ${alpha})`;
  return color;
}
