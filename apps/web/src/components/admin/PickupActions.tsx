import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useAction } from '../../lib/mutations';
import type { AdminPickup, Collector } from '@priduotitara/shared';
import { Button, Input } from '../ui';
import { useConfirm } from '../ConfirmDialog';

export function useActiveCollectors() {
  return useQuery({
    queryKey: ['admin', 'collectors'],
    queryFn: () => api.get<{ collectors: Collector[] }>('/admin/collectors').then((r) => r.collectors),
    select: (list) => list.filter((c) => c.status === 'active'),
  });
}

/** Užsakymo veiksmai administratoriui, kol surinkėjai neturi savo programėlės. */
export function PickupActions({ pickup }: { pickup: AdminPickup }) {
  const { data: collectors = [] } = useActiveCollectors();
  const ask = useConfirm();
  const [collectorId, setCollectorId] = useState('');
  const [units, setUnits] = useState('');
  const [receiptNo, setReceiptNo] = useState('');
  const [showDeliver, setShowDeliver] = useState(false);
  const inv = [['admin']];
  const assign = useAction((cid: string) => api.post(`/admin/pickups/${pickup.id}/assign`, { collectorId: cid }), inv);
  const status = useAction((s: 'en_route' | 'picked_up') => api.post(`/admin/pickups/${pickup.id}/status`, { status: s }), inv);
  const deliver = useAction((u: number) => api.post(`/admin/pickups/${pickup.id}/deliver`, { units: u, receiptNo }), inv);
  const cancel = useAction(() => api.post(`/admin/pickups/${pickup.id}/cancel`), inv);
  const error = assign.error ?? status.error ?? deliver.error ?? cancel.error;

  function submitDeliver(e: FormEvent) {
    e.preventDefault();
    const n = Number(units);
    if (Number.isInteger(n) && n > 0) deliver.mutate(n);
  }

  if (pickup.status === 'delivered' || pickup.status === 'cancelled') return null;

  return (
    <div className="flex flex-col items-start gap-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        {(pickup.status === 'pending' || pickup.status === 'assigned') && (
          <>
            <label className="sr-only" htmlFor={`col-${pickup.id}`}>
              Surinkėjas užsakymui #{pickup.number}
            </label>
            <select
              id={`col-${pickup.id}`}
              value={collectorId || pickup.collectorId || ''}
              onChange={(e) => setCollectorId(e.target.value)}
              className="h-9 max-w-[150px] rounded-lg border border-line-strong bg-white px-2 text-[13px]"
            >
              <option value="" disabled>
                Surinkėjas…
              </option>
              {collectors.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.online ? '' : ' (neprisijungęs)'}
                </option>
              ))}
            </select>
            <Button
              size="sm"
              variant="outline"
              disabled={!collectorId || collectorId === pickup.collectorId}
              loading={assign.isPending}
              onClick={() => assign.mutate(collectorId)}
            >
              {pickup.collectorId ? 'Keisti' : 'Priskirti'}
            </Button>
          </>
        )}
        {pickup.status === 'assigned' && (
          <Button size="sm" variant="outline" loading={status.isPending} onClick={() => status.mutate('en_route')}>
            Pakeliui
          </Button>
        )}
        {pickup.status === 'en_route' && (
          <Button size="sm" variant="outline" loading={status.isPending} onClick={() => status.mutate('picked_up')}>
            Paimta
          </Button>
        )}
        {pickup.collectorId && !showDeliver && (
          <Button size="sm" onClick={() => setShowDeliver(true)}>
            Įvesti kvitą
          </Button>
        )}
        {pickup.status === 'pending' && (
          <Button
            size="sm"
            variant="ghost"
            loading={cancel.isPending}
            onClick={async () => {
              if (
                await ask({
                  title: `Atšaukti užsakymą #${pickup.number}?`,
                  body: `${pickup.businessName}, ${pickup.locationName}`,
                  confirmLabel: 'Atšaukti užsakymą',
                  cancelLabel: 'Grįžti',
                  tone: 'danger',
                })
              )
                cancel.mutate();
            }}
          >
            Atšaukti
          </Button>
        )}
      </div>
      {showDeliver && (
        <form onSubmit={submitDeliver} className="flex flex-wrap items-center gap-1.5">
          <label className="sr-only" htmlFor={`units-${pickup.id}`}>
            Priduota vienetų pagal kvitą
          </label>
          <Input
            id={`units-${pickup.id}`}
            autoFocus
            type="number"
            min={1}
            step={1}
            placeholder="vnt. iš kvito"
            value={units}
            onChange={(e) => setUnits(e.target.value)}
            className="h-9 w-[120px] text-[13px]"
          />
          <label className="sr-only" htmlFor={`receipt-${pickup.id}`}>
            Kvito numeris
          </label>
          <Input
            id={`receipt-${pickup.id}`}
            placeholder="kvito nr."
            value={receiptNo}
            onChange={(e) => setReceiptNo(e.target.value)}
            maxLength={60}
            className="h-9 w-[110px] text-[13px]"
          />
          <Button size="sm" type="submit" loading={deliver.isPending} disabled={!units}>
            Priduota
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setShowDeliver(false)}>
            Atšaukti
          </Button>
        </form>
      )}
      {error && (
        <span role="alert" className="text-xs text-danger-fg">
          {error.message}
        </span>
      )}
    </div>
  );
}

export const mapsLink = (address: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
