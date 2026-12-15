import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { BAG_LABELS, formatDateTime, formatEur, formatNumber } from '../../lib/format';
import type { ClientPickup } from '@priduotitara/shared';
import { Card, Empty, ErrorBox, PageHeader, Spinner, StatusBadge, table } from '../../components/ui';
import { useLocationCtx } from '../../layouts/ClientLayout';

export function ClientPickups() {
  const { location } = useLocationCtx();
  const q = useQuery({
    queryKey: ['business', 'pickups', location.id],
    queryFn: () => api.get<{ pickups: ClientPickup[] }>(`/business/pickups?locationId=${location.id}`).then((r) => r.pickups),
  });
  return (
    <>
      <PageHeader title="Paėmimai" eyebrow={location.name} />
      <Card className="overflow-hidden">
        {q.isLoading ? (
          <Spinner />
        ) : q.error ? (
          <div className="p-4">
            <ErrorBox error={q.error} />
          </div>
        ) : q.data!.length === 0 ? (
          <Empty>Užsakymų dar nėra</Empty>
        ) : (
          <div className={table.wrap}>
            <table className={`${table.table} min-w-[860px]`}>
              <thead>
                <tr>
                  <th scope="col" className={table.th} style={{ width: '7%' }}>
                    Nr.
                  </th>
                  <th scope="col" className={table.th} style={{ width: '15%' }}>
                    Užsakyta
                  </th>
                  <th scope="col" className={table.th} style={{ width: '16%' }}>
                    Surinkėjas
                  </th>
                  <th scope="col" className={table.th} style={{ width: '15%' }}>
                    Būsena
                  </th>
                  <th scope="col" className={`${table.th} text-right`} style={{ width: '11%' }}>
                    Kiekis
                  </th>
                  <th scope="col" className={table.th} style={{ width: '12%' }}>
                    Kvitas
                  </th>
                  <th scope="col" className={`${table.th} text-right`} style={{ width: '12%' }}>
                    Užstatas
                  </th>
                  <th scope="col" className={`${table.th} text-right`} style={{ width: '12%' }}>
                    Jūsų komandai
                  </th>
                </tr>
              </thead>
              <tbody>
                {q.data!.map((p) => (
                  <tr key={p.id}>
                    <th scope="row" className={`${table.td} tabular text-left font-normal text-muted`}>
                      #{p.number}
                    </th>
                    <td className={table.td}>{formatDateTime(p.createdAt)}</td>
                    <td className={table.td}>{p.collectorName ?? '—'}</td>
                    <td className={table.td}>
                      <StatusBadge status={p.status} />
                    </td>
                    <td className={`${table.td} tabular text-right`}>
                      {p.units ? `${formatNumber(p.units)} vnt.` : `~${BAG_LABELS[p.bags] ?? p.bags}`}
                    </td>
                    <td className={`${table.td} tabular`}>{p.receiptNo ?? '—'}</td>
                    <td className={`${table.td} tabular text-right`}>{p.depositCents ? formatEur(p.depositCents) : '—'}</td>
                    <td className={`${table.td} tabular text-right font-semibold text-brand-dark`}>
                      {p.depositCents ? formatEur(p.clientCents) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
