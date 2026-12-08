import type { ClientPackage } from '../client.js';

export interface AllocationCandidate {
  id: string;
  date: string;
  time: string;
}

/**
 * Legacy package write-off (1:1): past, unpaid, not excluded sessions are charged to the
 * oldest package that still has sessions left and was bought on or before the session date.
 * @param used sessions already charged per package id
 * @returns sessionId -> packageId
 */
export function allocatePackages(
  packages: readonly ClientPackage[],
  used: ReadonlyMap<string, number>,
  candidates: readonly AllocationCandidate[],
): Map<string, string> {
  const left = [...packages]
    .sort((a, b) => (a.purchasedOn < b.purchasedOn ? -1 : a.purchasedOn > b.purchasedOn ? 1 : 0))
    .map((p) => ({ p, left: p.sessionsCount - (used.get(p.id) ?? 0) }));
  const out = new Map<string, string>();
  if (!left.some((x) => x.left > 0)) return out;
  const ordered = [...candidates].sort((a, b) =>
    a.date === b.date ? (a.time < b.time ? -1 : 1) : a.date < b.date ? -1 : 1,
  );
  for (const s of ordered) {
    const it = left.find((x) => x.left > 0 && s.date >= x.p.purchasedOn);
    if (!it) continue;
    it.left -= 1;
    out.set(s.id, it.p.id);
  }
  return out;
}

export function packageRemaining(pkg: ClientPackage, used: number): number {
  return Math.max(0, pkg.sessionsCount - used);
}
