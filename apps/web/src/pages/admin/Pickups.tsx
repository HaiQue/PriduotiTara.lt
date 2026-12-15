import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import type { AdminPickup } from '@priduotitara/shared';
import { Card, ErrorBox, PageHeader, Spinner, cx } from '../../components/ui';
import { PickupTable } from '../../components/admin/PickupTable';

export function AdminPickupsPage() {
  const [scope, setScope] = useState<'active' | 'all'>('active');
  const q = useQuery({
    queryKey: ['admin', 'pickups', scope],
    queryFn: () => api.get<{ pickups: AdminPickup[] }>(`/admin/pickups?scope=${scope}`).then((r) => r.pickups),
    refetchInterval: 30_000,
  });
  return (
    <>
      <PageHeader
        title="Užsakymai"
        actions={
          <div role="tablist" aria-label="Užsakymų filtras" className="flex gap-1.5">
            {(
              [
                ['active', 'Aktyvūs'],
                ['all', 'Visi (paskutiniai 300)'],
              ] as const
            ).map(([k, l]) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={scope === k}
                onClick={() => setScope(k)}
                className={cx(
                  'h-9 rounded-lg border px-3 text-[13px]',
                  scope === k ? 'border-ink bg-ink text-white' : 'border-line bg-white',
                )}
              >
                {l}
              </button>
            ))}
          </div>
        }
      />
      <Card className="overflow-hidden">
        {q.isLoading ? (
          <Spinner />
        ) : q.error ? (
          <div className="p-4">
            <ErrorBox error={q.error} onRetry={() => q.refetch()} />
          </div>
        ) : (
          <PickupTable pickups={q.data!} />
        )}
      </Card>
    </>
  );
}
