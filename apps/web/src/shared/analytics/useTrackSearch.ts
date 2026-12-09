import { useEffect } from 'react';
import { track } from './index';

/**
 * Records a search once the person stops changing it (never the query itself): how many
 * results it found, and whether there was text or only filters.
 */
export function useTrackSearch(
  area: string,
  input: { query: string; filters: number },
  results: number | undefined,
): void {
  const { query, filters } = input;
  useEffect(() => {
    if (results === undefined || (!query && !filters)) return;
    const timer = window.setTimeout(
      () => track('search.used', { area, results, hasQuery: !!query, filters, empty: results === 0 }),
      1500,
    );
    return () => window.clearTimeout(timer);
  }, [area, query, filters, results]);
}
