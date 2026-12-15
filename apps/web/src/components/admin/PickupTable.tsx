import { MapPin } from 'lucide-react';
import { formatEur, formatNumber, formatTime, formatDateTime, BAG_LABELS, WINDOW_LABELS } from '../../lib/format';
import type { AdminPickup } from '@priduotitara/shared';
import { StatusBadge, table, Empty } from '../ui';
import { PickupActions, mapsLink } from './PickupActions';

export function PickupTable({
  pickups,
  showActions = true,
  empty = 'Užsakymų nėra',
}: {
  pickups: AdminPickup[];
  showActions?: boolean;
  empty?: string;
}) {
  if (pickups.length === 0) return <Empty>{empty}</Empty>;
  return (
    <div className={table.wrap}>
      <table className={`${table.table} min-w-[760px]`}>
        <thead>
          <tr>
            <th scope="col" className={table.th} style={{ width: '8%' }}>
              Nr.
            </th>
            <th scope="col" className={table.th} style={{ width: '26%' }}>
              Klientas
            </th>
            <th scope="col" className={table.th} style={{ width: '14%' }}>
              Kiekis
            </th>
            <th scope="col" className={table.th} style={{ width: '14%' }}>
              Surinkėjas
            </th>
            <th scope="col" className={table.th} style={{ width: '14%' }}>
              Būsena
            </th>
            {showActions && (
              <th scope="col" className={table.th} style={{ width: '24%' }}>
                Veiksmai
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {pickups.map((p) => (
            <tr key={p.id}>
              <td className={`${table.td} tabular text-muted`}>#{p.number}</td>
              <th scope="row" className={`${table.td} text-left font-semibold`}>
                <div>{p.businessName}</div>
                <div className="text-xs font-normal text-muted">
                  {p.locationName} ·{' '}
                  {p.status === 'delivered'
                    ? `priduota ${formatTime(p.deliveredAt)}`
                    : `${WINDOW_LABELS[p.window] ?? ''}${p.scheduledAt ? ` ${formatDateTime(p.scheduledAt)}` : ''}, užsakyta ${formatTime(p.createdAt)}`}
                </div>
                {p.address && (
                  <a
                    href={mapsLink(p.address)}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium"
                  >
                    <MapPin className="size-3" aria-hidden />
                    {p.address}
                  </a>
                )}
                {p.note && <div className="text-xs font-normal text-body">„{p.note}“</div>}
              </th>
              <td className={`${table.td} tabular`}>
                {p.units ? `${formatNumber(p.units)} vnt.` : `~${BAG_LABELS[p.bags] ?? p.bags}`}
                {p.depositCents ? (
                  <div className="text-xs text-muted">
                    {formatEur(p.depositCents)}
                    {p.receiptNo && ` · kvitas ${p.receiptNo}`}
                  </div>
                ) : null}
              </td>
              <td className={table.td}>{p.collectorName ?? <span className="text-muted">—</span>}</td>
              <td className={table.td}>
                <StatusBadge status={p.status} />
              </td>
              {showActions && (
                <td className={table.td}>
                  <PickupActions pickup={p} />
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
