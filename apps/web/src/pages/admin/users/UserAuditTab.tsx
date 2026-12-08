import { useState, type ReactNode } from 'react';
import { Pagination } from '@/shared/data-ui';
import { useAudit } from '@/entities/admin/api';
import { AuditTable } from '@/widgets/admin/AuditTable';

export function UserAuditTab({ userId }: { userId: string }): ReactNode {
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const { data, isLoading } = useAudit({ targetType: 'user', targetId: userId, page, pageSize });
  const total = data?.total ?? 0;
  return (
    <div className="flex flex-col gap-3">
      <AuditTable rows={data?.items} loading={isLoading} showTarget={false} />
      <Pagination
        page={page}
        pageSize={pageSize}
        totalCount={total}
        pageCount={Math.max(1, Math.ceil(total / pageSize))}
        onPageChange={setPage}
      />
    </div>
  );
}
