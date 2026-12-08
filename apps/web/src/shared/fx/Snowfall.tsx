import { useEffect, useRef, type ReactNode } from 'react';

/** New-year season: 1 December – 15 January (local date). */
export function isSnowSeason(d = new Date()): boolean {
  const m = d.getMonth();
  const day = d.getDate();
  return m === 11 || (m === 0 && day <= 15);
}

const STORAGE_KEY = 'psynote.snow';

/** Snow is on in season unless the user turned it off (localStorage 'psynote.snow' = 'off'). */
export function snowEnabled(): boolean {
  try {
    if (window.localStorage.getItem(STORAGE_KEY) === 'off') return false;
  } catch {
    /* storage unavailable */
  }
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
  return isSnowSeason();
}

/** Depth layers: far flakes are small, slow, faint and soft; near ones bigger and faster. */
const LAYERS = [
  { share: 0.5, size: [0.6, 1.4], speed: [0.18, 0.35], alpha: [0.25, 0.45], sway: 0.25, crystal: 0 },
  { share: 0.35, size: [1.3, 2.4], speed: [0.35, 0.65], alpha: [0.45, 0.7], sway: 0.45, crystal: 0.08 },
  { share: 0.15, size: [2.4, 4.2], speed: [0.7, 1.15], alpha: [0.6, 0.9], sway: 0.7, crystal: 0.35 },
] as const;

interface Flake {
  layer: number;
  x: number;
  y: number;
  r: number;
  vy: number;
  sway: number;
  phase: number;
  freq: number;
  alpha: number;
  crystal: boolean;
  rot: number;
  spin: number;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** A soft round flake: bright core fading out — looks like a snowflake out of focus. */
function softSprite(color: string): HTMLCanvasElement {
  const s = 64;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grad.addColorStop(0, `rgba(${color},1)`);
  grad.addColorStop(0.35, `rgba(${color},0.85)`);
  grad.addColorStop(1, `rgba(${color},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, s, s);
  return c;
}

/** A six-armed crystal with side branches. */
function crystalSprite(color: string): HTMLCanvasElement {
  const s = 64;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d')!;
  g.translate(s / 2, s / 2);
  g.strokeStyle = `rgba(${color},0.95)`;
  g.lineCap = 'round';
  g.shadowColor = `rgba(${color},0.6)`;
  g.shadowBlur = 3;
  for (let i = 0; i < 6; i++) {
    g.save();
    g.rotate((i * Math.PI) / 3);
    g.lineWidth = 2.6;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -26);
    g.stroke();
    g.lineWidth = 2;
    for (const [at, len] of [
      [-10, 8],
      [-18, 6],
    ] as const) {
      g.beginPath();
      g.moveTo(0, at);
      g.lineTo(len, at - len);
      g.moveTo(0, at);
      g.lineTo(-len, at - len);
      g.stroke();
    }
    g.restore();
  }
  g.beginPath();
  g.arc(0, 0, 3, 0, Math.PI * 2);
  g.fillStyle = `rgba(${color},1)`;
  g.fill();
  return c;
}

/**
 * Natural-looking falling snow on a fixed canvas behind the content: three depth layers
 * (parallax), soft out-of-focus flakes with occasional rotating crystals up close, gusty wind
 * and per-flake sway. Sprites are pre-rendered; the loop pauses while the tab is hidden.
 */
export function Snowfall({ className }: { className?: string }): ReactNode {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !snowEnabled()) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isDark = () => document.documentElement.classList.contains('dark');
    let dark = isDark();
    const makeSprites = () => {
      const color = dark ? '255,255,255' : '160,178,214';
      return { soft: softSprite(color), crystal: crystalSprite(color) };
    };
    let sprites = makeSprites();

    let w = 0;
    let h = 0;
    let flakes: Flake[] = [];
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const make = (layer: number, y?: number): Flake => {
      const L = LAYERS[layer]!;
      return {
        layer,
        x: Math.random() * w,
        y: y ?? Math.random() * h,
        r: rand(L.size[0], L.size[1]),
        vy: rand(L.speed[0], L.speed[1]),
        sway: L.sway * rand(0.6, 1.4),
        phase: Math.random() * Math.PI * 2,
        freq: rand(0.006, 0.016),
        alpha: rand(L.alpha[0], L.alpha[1]),
        crystal: Math.random() < L.crystal,
        rot: Math.random() * Math.PI,
        spin: rand(-0.01, 0.01),
      };
    };

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const total = Math.min(220, Math.round((w * h) / 9000));
      flakes = [];
      LAYERS.forEach((L, i) => {
        for (let k = 0; k < Math.round(total * L.share); k++) flakes.push(make(i));
      });
      // Far layers first, so near flakes are drawn on top.
      flakes.sort((a, b) => a.layer - b.layer);
    };
    resize();

    // Wind: a slowly wandering base plus occasional gusts.
    let wind = 0;
    let windTarget = 0;
    let nextGust = 0;

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(48, now - last) / 16.7;
      last = now;
      if (now > nextGust) {
        windTarget = rand(-0.6, 0.9);
        nextGust = now + rand(3000, 8000);
      }
      wind += (windTarget - wind) * 0.004 * dt;
      const d = isDark();
      if (d !== dark) {
        dark = d;
        sprites = makeSprites();
      }

      ctx.clearRect(0, 0, w, h);
      for (const f of flakes) {
        const depth = 0.35 + f.layer * 0.45; // near flakes feel the wind more
        f.phase += f.freq * dt;
        f.y += f.vy * dt;
        f.x += (Math.sin(f.phase) * f.sway + wind * depth) * dt * 0.6;
        f.rot += f.spin * dt;
        if (f.y - f.r * 3 > h) Object.assign(f, make(f.layer, -f.r * 3));
        if (f.x < -10) f.x = w + 10;
        else if (f.x > w + 10) f.x = -10;

        // Fade in near the top edge so flakes don't pop into existence.
        const fade = Math.min(1, (f.y + f.r * 3) / 60);
        ctx.globalAlpha = f.alpha * fade;
        if (f.crystal) {
          const size = f.r * 4.2;
          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.rotate(f.rot);
          ctx.drawImage(sprites.crystal, -size / 2, -size / 2, size, size);
          ctx.restore();
        } else {
          // Soft sprite is drawn larger than the radius: the glow makes up the visible size.
          const size = f.r * (f.layer === 0 ? 3.2 : 2.6);
          ctx.drawImage(sprites.soft, f.x - size / 2, f.y - size / 2, size, size);
        }
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(tick);
    };
    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return <canvas ref={ref} aria-hidden className={className ?? 'pointer-events-none fixed inset-0 z-0'} />;
}
