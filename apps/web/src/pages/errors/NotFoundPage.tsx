import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Button, EmptyState } from '@/shared/ui';

export function NotFoundPage(): ReactNode {
  return (
    <div className="bg-paper rounded-card shadow-paper grid min-h-[50dvh] place-items-center p-8">
      <EmptyState
        title="Страница не найдена"
        description="Возможно, ссылка устарела или раздел переехал."
        action={
          <Button asChild>
            <Link to="/today">На главную</Link>
          </Button>
        }
      />
    </div>
  );
}
