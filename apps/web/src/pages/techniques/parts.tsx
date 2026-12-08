import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router';
import { Clock, Plus, Star } from 'lucide-react';
import type { CatalogMeta, TechniqueListItem } from '@psynote/contracts';
import { Button, cn } from '@/shared/ui';
import { Pill } from '@/shared/ui-ext';
import { sourceBadge } from '@/entities/catalog/lib';
import { useLibraryMutations } from '@/entities/catalog/api';
import { tx } from '@/shared/i18n';

const TABS = [
  { to: '/techniques', label: tx('Поиск'), end: true },
  { to: '/techniques/favorites', label: tx('Избранное') },
  { to: '/techniques/mine', label: tx('Мои') },
  { to: '/techniques/notes', label: tx('Заметки') },
  { to: '/techniques/modalities', label: tx('Направления') },
];

/** Sub-navigation of the techniques section; keeps pick mode in the links. */
export function TechniquesNav({ pickFor }: { pickFor?: string | null }): ReactNode {
  const suffix = pickFor ? `?pickFor=${pickFor}` : '';
  return (
    <nav
      aria-label={tx('Разделы техник')}
      className="bg-paper-sunk scrollbar-none flex max-w-full gap-0.5 overflow-x-auto rounded-full p-0.5"
    >
      {TABS.map((t) => (
        <NavLink
          key={t.to}
          to={t.to + suffix}
          end={t.end}
          className={({ isActive }) =>
            cn(
              'text-label inline-flex h-8 shrink-0 items-center rounded-full px-3.5 font-semibold transition-colors',
              isActive ? 'bg-paper shadow-seg text-ink' : 'text-muted-foreground hover:text-ink',
            )
          }
        >
          {t.label}
        </NavLink>
      ))}
    </nav>
  );
}

export function modalityName(meta: CatalogMeta | undefined, key: string | null): string {
  if (!key) return tx('Авторская');
  return meta?.modalities.find((m) => m.key === key)?.name ?? key;
}

export function FavoriteStar({ slug, on, title }: { slug: string; on: boolean; title: string }): ReactNode {
  const mut = useLibraryMutations();
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-pressed={on}
      aria-label={
        on ? tx('Убрать из избранного: {{v0}}', { v0: title }) : tx('В избранное: {{v0}}', { v0: title })
      }
      onClick={(e) => {
        e.preventDefault();
        mut.favorite.mutate({ slug, on: !on });
      }}
    >
      <Star className={cn('size-4', on ? 'fill-warn text-warn' : '')} />
    </Button>
  );
}

/** One technique in a list: title, modality, duration, reasons, badges, star, optional pick action. */
export function TechniqueRow({
  t,
  meta,
  pickFor,
  onPick,
  picking,
}: {
  t: TechniqueListItem;
  meta: CatalogMeta | undefined;
  pickFor?: string | null;
  onPick?: (t: TechniqueListItem) => void;
  picking?: boolean;
}): ReactNode {
  const badge = sourceBadge(t);
  return (
    <li className="bg-paper rounded-card shadow-paper hover:bg-paper-sunk/60 flex items-start gap-2 p-3 transition-colors sm:p-4">
      <Link
        to={`/techniques/${t.slug}${pickFor ? `?pickFor=${pickFor}` : ''}`}
        className="flex min-w-0 flex-1 flex-col gap-1"
      >
        <span className="text-item font-semibold">{t.title}</span>
        <span className="text-meta text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1">
          <span>{modalityName(meta, t.modality)}</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3.5" aria-hidden /> {t.durationMin} {tx('мин')}
          </span>
          {badge ? <Pill tone={t.source === 'custom' ? 'primary' : 'info'}>{badge}</Pill> : null}
        </span>
        {t.reasons?.length ? (
          <span className="flex flex-wrap gap-1">
            {t.reasons.map((r) => (
              <Pill key={r} tone="success">
                {r}
              </Pill>
            ))}
          </span>
        ) : null}
      </Link>
      {pickFor && onPick ? (
        <Button size="sm" onClick={() => onPick(t)} disabled={picking}>
          <Plus className="size-4" /> {tx('К сессии')}
        </Button>
      ) : null}
      <FavoriteStar slug={t.slug} on={t.favorite} title={t.title} />
    </li>
  );
}

export function TechniqueList(props: {
  items: TechniqueListItem[];
  meta: CatalogMeta | undefined;
  pickFor?: string | null;
  onPick?: (t: TechniqueListItem) => void;
  picking?: boolean;
}): ReactNode {
  return (
    <ul className="flex flex-col gap-2">
      {props.items.map((t) => (
        <TechniqueRow
          key={t.slug}
          t={t}
          meta={props.meta}
          pickFor={props.pickFor ?? null}
          {...(props.onPick ? { onPick: props.onPick } : {})}
          picking={!!props.picking}
        />
      ))}
    </ul>
  );
}
