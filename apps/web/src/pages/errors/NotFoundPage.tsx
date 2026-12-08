import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Button, EmptyState } from '@/shared/ui';
import { tx } from '@/shared/i18n';

export function NotFoundPage(): ReactNode {
  return (
    <div className="bg-paper rounded-card shadow-paper grid min-h-[50dvh] place-items-center p-8">
      <EmptyState
        title={tx('Страница не найдена')}
        description={tx('Возможно, ссылка устарела или раздел переехал.')}
        action={
          <Button asChild>
            <Link to="/today">{tx('На главную')}</Link>
          </Button>
        }
      />
    </div>
  );
}
