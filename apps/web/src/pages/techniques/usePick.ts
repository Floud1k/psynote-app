import { useNavigate, useSearchParams } from 'react-router';
import type { TechniqueListItem } from '@psynote/contracts';
import { toast } from '@/shared/ui';
import { errorMessage } from '@/shared/api/errors';
import { usePickForSession } from '@/entities/catalog/api';
import { tx } from '@/shared/i18n';

/** Pick mode (?pickFor=<sessionId>): adds the technique to the session and returns to it. */
export function usePick() {
  const [params] = useSearchParams();
  const pickFor = params.get('pickFor');
  const navigate = useNavigate();
  const pick = usePickForSession();
  const onPick = (t: Pick<TechniqueListItem, 'slug' | 'title'>) => {
    if (!pickFor) return;
    pick.mutate(
      { sessionId: pickFor, slug: t.slug, title: t.title },
      {
        onSuccess: () => {
          toast.success(tx('Добавлено к сессии: {{v0}}', { v0: t.title }));
          navigate(`/sessions/${pickFor}`);
        },
        onError: (e) => toast.error(errorMessage(e)),
      },
    );
  };
  return { pickFor, onPick, picking: pick.isPending };
}
