import type { ReactNode } from 'react';
import { TabPills } from '@/widgets/admin/AdminTabs';
import { tx } from '@/shared/i18n';

export function CatalogTabs(): ReactNode {
  return (
    <TabPills
      tabs={[
        { to: '/admin/catalog/techniques', label: tx('Техники'), end: false },
        { to: '/admin/catalog/vocabulary', label: tx('Словари') },
        { to: '/admin/catalog/search-lab', label: tx('Лаборатория поиска') },
      ]}
    />
  );
}
