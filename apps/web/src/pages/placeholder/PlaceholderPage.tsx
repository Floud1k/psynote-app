import type { ReactNode } from 'react';
import { Hammer } from 'lucide-react';
import { PageHeader } from '@/shared/data-ui/PageHeader';
import { EmptyState } from '@/shared/ui';
import { tx } from '@/shared/i18n';

/** Stand-in for screens being built: the route works end-to-end, the content follows. */
export default function PlaceholderPage({ title, crumbs }: { title: string; crumbs?: string[] }): ReactNode {
  return (
    <div className="animate-fade-in flex flex-col gap-4 pt-1">
      <PageHeader title={title} breadcrumbs={crumbs?.map((label) => ({ label }))} />
      <div className="bg-paper rounded-card shadow-paper p-6">
        <EmptyState
          icon={<Hammer className="size-6" aria-hidden />}
          title={tx('Раздел в разработке')}
          description={tx('Скоро здесь появится содержимое.')}
        />
      </div>
    </div>
  );
}
