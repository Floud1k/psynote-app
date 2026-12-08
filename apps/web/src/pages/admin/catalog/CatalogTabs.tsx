import type { ReactNode } from 'react';
import { TabPills } from '@/widgets/admin/AdminTabs';

export function CatalogTabs(): ReactNode {
  return (
    <TabPills
      tabs={[
        { to: '/admin/catalog/techniques', label: 'Техники', end: false },
        { to: '/admin/catalog/vocabulary', label: 'Словари' },
        { to: '/admin/catalog/search-lab', label: 'Лаборатория поиска' },
      ]}
    />
  );
}
