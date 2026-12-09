/**
 * Screen ids are route patterns (`/clients/:id/*`), never real paths: ids and names stay out.
 * The only concrete values kept are tab names, which tell which part of a page was used.
 */

export interface RouteMatchLike {
  route: { path?: string };
  params: Record<string, string | undefined>;
}

const WORD = '[a-z]+(?:-[a-z]+)*';
const TAB = new RegExp(`^${WORD}$`);
/** A splat that is a section name (`stats`, `modalities/cbt`), not an id. */
const SECTION = new RegExp(`^${WORD}(?:/${WORD})?$`);
const ID_SEGMENT =
  /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|\d[\w-]*|[\w-]*\d[\w-]*\d[\w-]*)$/i;

export function screenOf(matches: readonly RouteMatchLike[], search: string): string {
  let path = '';
  for (const m of matches) {
    const p = m.route.path;
    if (!p) continue;
    path = p.startsWith('/') ? p : `${path.replace(/\/$/, '')}/${p}`;
  }
  const last = matches.at(-1);
  if (last) {
    const tab = last.params.tab;
    if (tab && TAB.test(tab)) path = path.replace(':tab', tab);
    const splat = last.params['*'];
    if (splat && SECTION.test(splat)) path = path.replace(/\*$/, splat);
  }
  const qTab = new URLSearchParams(search).get('tab');
  if (qTab && TAB.test(qTab)) path += `?tab=${qTab}`;
  return (path || '/').slice(0, 96);
}

/** Internal link target as a pattern: `/clients/0190…` → `/clients/:id`. */
export function pathPattern(pathname: string): string {
  const parts = pathname.split('/').map((s) => (s && ID_SEGMENT.test(s) ? ':id' : s));
  return parts.join('/').slice(0, 80) || '/';
}
