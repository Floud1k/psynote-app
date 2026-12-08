import type { ReactNode } from 'react';

export interface LinePoint {
  label: string;
  value: number;
}

/** Points → SVG polyline coordinates within a padded box (exported for tests). */
export function linePath(
  points: readonly number[],
  max: number,
  width: number,
  height: number,
  pad = 8,
): { x: number; y: number }[] {
  if (!points.length) return [];
  const step = points.length > 1 ? (width - pad * 2) / (points.length - 1) : 0;
  return points.map((v, i) => ({
    x: points.length > 1 ? pad + i * step : width / 2,
    y: pad + (1 - Math.min(Math.max(v, 0), max) / (max || 1)) * (height - pad * 2),
  }));
}

/** Small trend line for questionnaire scores. */
export function LineChart({
  points,
  max,
  ariaLabel,
  height = 110,
}: {
  points: LinePoint[];
  max: number;
  ariaLabel: string;
  height?: number;
}): ReactNode {
  const width = 320;
  const xy = linePath(
    points.map((p) => p.value),
    max,
    width,
    height,
  );
  return (
    <figure className="flex flex-col gap-1">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={ariaLabel} className="h-auto w-full">
        {[0.25, 0.5, 0.75].map((f) => (
          <line
            key={f}
            x1="8"
            x2={width - 8}
            y1={8 + f * (height - 16)}
            y2={8 + f * (height - 16)}
            className="stroke-line"
            strokeWidth="1"
          />
        ))}
        {xy.length > 1 ? (
          <polyline
            points={xy.map((p) => `${p.x},${p.y}`).join(' ')}
            fill="none"
            className="stroke-cta"
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ) : null}
        {xy.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r="3.5" className="fill-cta">
            <title>{`${points[i]!.label}: ${points[i]!.value}`}</title>
          </circle>
        ))}
      </svg>
      {points.length ? (
        <figcaption className="text-caption text-muted-foreground flex justify-between">
          <span>{points[0]!.label}</span>
          <span>{points[points.length - 1]!.label}</span>
        </figcaption>
      ) : null}
    </figure>
  );
}
