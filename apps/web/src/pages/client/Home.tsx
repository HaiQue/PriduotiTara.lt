import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { BAG_OPTIONS, WINDOW_OPTIONS, type BagOption, type PickupWindow, type PickupStatus } from '@priduotitara/shared';
import { api } from '../../lib/api';
import { useAction } from '../../lib/mutations';
import { BAG_LABELS, WINDOW_LABELS, formatDateTime, formatEur, formatNumber, formatTime, initials } from '../../lib/format';
import type { ClientOverview } from '@priduotitara/shared';
import { Avatar, Button, Card, CardHeader, Empty, ErrorBox, Spinner, Stat, cx, table } from '../../components/ui';
import { useLocationCtx } from '../../layouts/ClientLayout';
import { useConfirm } from '../../components/ConfirmDialog';
import { useMe } from '../../lib/auth';

const AVATAR_COLORS = ['bg-forest-text', 'bg-[#F2E3C6]', 'bg-[#D6E2F5]', 'bg-[#EBD9E8]', 'bg-mint-soft', 'bg-warn-bg'];

function Chip({ active, children, onClick }: { active: boolean; children: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cx(
        'h-11 rounded-[10px] border px-[18px] text-sm',
        active ? 'border-mint bg-mint font-bold text-forest' : 'border-[#3A5E51] text-white hover:border-mint',
      )}
    >
      {children}
    </button>
  );
}

function OrderForm({ locationId, pickupNote, disabled }: { locationId: string; pickupNote: string; disabled: boolean }) {
  const [bags, setBags] = useState<BagOption>('4-6');
  const [window, setWindow] = useState<PickupWindow>('asap');
  const [when, setWhen] = useState('');
  const [note, setNote] = useState('');
  const [done, setDone] = useState(false);
  const order = useAction(
    () =>
      api.post('/business/pickups', {
        locationId,
        bags,
        window,
        note,
        scheduledAt: window === 'scheduled' && when ? new Date(when).toISOString() : undefined,
      }),
    [['business']],
  );
  function submit(e: FormEvent) {
    e.preventDefault();
    order.mutate(undefined, {
      onSuccess: () => {
        setDone(true);
        setNote('');
        setTimeout(() => setDone(false), 5000);
      },
    });
  }
  return (
    <form onSubmit={submit} className="flex min-w-0 flex-[3_1_520px] flex-col gap-5 rounded-2xl bg-forest p-7 text-white">
      <h2 className="text-[22px] font-semibold">Užsakyti paėmimą</h2>
      <fieldset className="flex flex-col gap-2.5">
        <legend className="mb-2.5 text-[13px] text-forest-muted">Kiek maišų ar dėžių paruošta?</legend>
        <div className="flex flex-wrap gap-2">
          {BAG_OPTIONS.map((b) => (
            <Chip key={b} active={bags === b} onClick={() => setBags(b)}>
              {BAG_LABELS[b]!}
            </Chip>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2.5 text-[13px] text-forest-muted">Kada paimti?</legend>
        <div className="flex flex-wrap gap-2">
          {WINDOW_OPTIONS.map((w) => (
            <Chip key={w} active={window === w} onClick={() => setWindow(w)}>
              {w === 'scheduled' ? 'Pasirinkti laiką' : WINDOW_LABELS[w]!}
            </Chip>
          ))}
        </div>
        {window === 'scheduled' && (
          <label className="mt-3 flex flex-col gap-1.5 text-[13px] text-forest-muted">
            Data ir laikas
            <input
              type="datetime-local"
              required
              value={when}
              onChange={(e) => setWhen(e.target.value)}
              min={new Date().toISOString().slice(0, 16)}
              className="h-11 max-w-[260px] rounded-[10px] border border-[#3A5E51] bg-forest-2 px-3 text-white [color-scheme:dark]"
            />
          </label>
        )}
      </fieldset>
      <label className="flex flex-col gap-1.5 text-[13px] text-forest-muted">
        Pastaba surinkėjui (nebūtina)
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={300}
          placeholder="pvz. maišai prie galinių durų"
          className="h-11 rounded-[10px] border border-[#3A5E51] bg-forest-2 px-3 text-white placeholder:text-forest-muted"
        />
      </label>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-4">
        <span className="text-[13px] text-forest-muted">
          {pickupNote ? (
            `Paėmimo vieta: ${pickupNote}`
          ) : (
            <Link to="/klientas/nustatymai" className="text-forest-muted">
              Nurodykite paėmimo vietą nustatymuose
            </Link>
          )}
        </span>
        <Button type="submit" variant="light" size="lg" loading={order.isPending} disabled={disabled}>
          Kviesti surinkėją
        </Button>
      </div>
      {order.error && (
        <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-fg">
          {order.error.message}
        </p>
      )}
      {done && (
        <p role="status" className="rounded-lg bg-mint px-3 py-2 text-sm font-semibold text-forest">
          Užsakymas priimtas! Pranešime, kai surinkėjas jį paims.
        </p>
      )}
    </form>
  );
}

const STEPS: { status: PickupStatus[]; label: string }[] = [
  { status: ['pending'], label: 'Užsakyta' },
  { status: ['assigned', 'en_route'], label: 'Surinkėjas priskirtas' },
  { status: ['picked_up'], label: 'Paimta, vežama į taromatą' },
  { status: ['delivered'], label: 'Priduota – suma bus patvirtinta pagal kvitą' },
];

function Tracker({ data }: { data: ClientOverview }) {
  const p = data.active[0];
  const ask = useConfirm();
  const cancel = useAction((id: string) => api.post(`/business/pickups/${id}/cancel`), [['business']]);
  if (!p) {
    return (
      <Card className="flex min-w-0 flex-[2_1_340px] flex-col gap-4 p-6">
        <h2 className="text-lg font-semibold">Vykdomas paėmimas</h2>
        <p className="text-sm text-muted">Šiuo metu aktyvių užsakymų nėra.</p>
        {data.location.scheduleNote && (
          <div className="mt-auto rounded-[10px] bg-ground px-3.5 py-3 text-[13px] text-body">
            Reguliarus grafikas: {data.location.scheduleNote}
          </div>
        )}
      </Card>
    );
  }
  const idx = STEPS.findIndex((s) => s.status.includes(p.status));
  const times = [p.createdAt, p.assignedAt, p.pickedUpAt, null];
  return (
    <Card className="flex min-w-0 flex-[2_1_340px] flex-col gap-4 p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Vykdomas paėmimas</h2>
        <span className="text-[13px] text-muted">
          #{p.number}
          {data.active.length > 1 && ` (+${data.active.length - 1})`}
        </span>
      </div>
      {p.collectorName ? (
        <div className="flex items-center gap-3">
          <Avatar text={initials(p.collectorName)} className="size-11" />
          <div>
            <div className="font-semibold">{p.collectorName}</div>
            <div className="text-[13px] text-muted">Surinkėjas</div>
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted">
          Ieškome laisvo surinkėjo… {p.window === 'scheduled' && p.scheduledAt && `(suplanuota ${formatDateTime(p.scheduledAt)})`}
        </p>
      )}
      <ol className="flex flex-col gap-3 text-sm">
        {STEPS.map((s, i) => (
          <li key={s.label} className={cx('flex items-center gap-3', i === idx && 'font-semibold', i > idx && 'text-muted')}>
            <span
              aria-hidden
              className={cx(
                'size-[22px] shrink-0 rounded-full',
                i < idx && 'bg-brand',
                i === idx && 'border-[6px] border-brand bg-white',
                i > idx && 'border-2 border-line-strong',
              )}
            />
            {s.label}
            {i <= idx && times[i] ? ` · ${formatTime(times[i])}` : ''}
            {i === idx && <span className="sr-only">(dabartinis žingsnis)</span>}
          </li>
        ))}
      </ol>
      {p.status === 'pending' && (
        <Button
          variant="ghost"
          size="sm"
          className="self-start"
          loading={cancel.isPending}
          onClick={async () => {
            if (await ask({ title: 'Atšaukti užsakymą?', confirmLabel: 'Atšaukti užsakymą', cancelLabel: 'Grįžti', tone: 'danger' }))
              cancel.mutate(p.id);
          }}
        >
          Atšaukti užsakymą
        </Button>
      )}
      {data.location.scheduleNote && (
        <div className="mt-auto rounded-[10px] bg-ground px-3.5 py-3 text-[13px] text-body">
          Reguliarus grafikas: {data.location.scheduleNote} · <Link to="/klientas/nustatymai">Keisti</Link>
        </div>
      )}
    </Card>
  );
}

export function ClientHome() {
  const { location } = useLocationCtx();
  const { data: me } = useMe();
  const q = useQuery({
    queryKey: ['business', 'overview', location.id],
    queryFn: () => api.get<ClientOverview>(`/business/overview?locationId=${location.id}`),
    refetchInterval: 30_000,
  });
  if (q.isLoading) return <Spinner />;
  if (q.error || !q.data) return <ErrorBox error={q.error} onRetry={() => q.refetch()} />;
  const d = q.data;

  return (
    <>
      <div>
        <p className="mb-1 text-sm text-muted">
          {location.name}
          {location.address && ` · ${location.address}`}
        </p>
        <h1 className="text-[28px] leading-tight font-bold tracking-tight sm:text-[32px]">Tara nebetrukdo – ji virsta premija komandai</h1>
      </div>
      <div className="flex flex-wrap items-stretch gap-6">
        <OrderForm
          locationId={location.id}
          pickupNote={location.pickupNote}
          disabled={me?.businessStatus !== 'active' || d.active.filter((a) => a.status === 'pending').length >= 3}
        />
        <Tracker data={d} />
      </div>
      <section aria-label="Šio mėnesio rezultatai" className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-4">
        <Stat label="Priduota šį mėnesį" value={`${formatNumber(d.month.units)} vnt.`} />
        <Stat label="Užstato vertė" value={formatEur(d.month.depositCents)} />
        <Stat tone="success" label="Jūsų komandai" value={formatEur(d.month.clientCents)} />
        <Link
          to="/klientas/pasidalijimas"
          className="flex flex-col gap-2.5 rounded-[14px] border border-line bg-white p-5 text-ink no-underline hover:border-brand"
        >
          <span className="text-[13px] text-muted">
            {d.recipients.length
              ? `Dalijama ${d.recipients.length} ${d.recipients.length === 1 ? 'daliai' : 'dalimis'}`
              : 'Gavėjų dar nėra'}
          </span>
          <span className="flex">
            {d.recipients.slice(0, 6).map((n, i) => (
              <Avatar
                key={i}
                text={initials(n)}
                className={cx('size-[34px] border-2 border-white text-xs', i > 0 && '-ml-2')}
                color={AVATAR_COLORS[i % AVATAR_COLORS.length]}
              />
            ))}
          </span>
          <span className="text-[13px] font-semibold text-brand">Tvarkyti pasidalijimą →</span>
        </Link>
      </section>
      <Card className="overflow-hidden">
        <CardHeader
          title="Paskutiniai paėmimai"
          action={
            <Link to="/klientas/paemimai" className="text-[13px] font-semibold">
              Visa istorija
            </Link>
          }
        />
        {d.recent.length === 0 ? (
          <Empty>Priduotų paėmimų dar nėra. Užsakykite pirmą!</Empty>
        ) : (
          <div className={table.wrap}>
            <table className={`${table.table} min-w-[640px]`}>
              <thead>
                <tr>
                  <th scope="col" className={table.th} style={{ width: '20%' }}>
                    Data
                  </th>
                  <th scope="col" className={table.th} style={{ width: '22%' }}>
                    Surinkėjas
                  </th>
                  <th scope="col" className={`${table.th} text-right`} style={{ width: '18%' }}>
                    Kiekis
                  </th>
                  <th scope="col" className={`${table.th} text-right`} style={{ width: '20%' }}>
                    Užstato vertė
                  </th>
                  <th scope="col" className={`${table.th} text-right`} style={{ width: '20%' }}>
                    Jūsų komandai
                  </th>
                </tr>
              </thead>
              <tbody>
                {d.recent.map((p) => (
                  <tr key={p.id}>
                    <th scope="row" className={`${table.td} text-left font-medium`}>
                      {formatDateTime(p.deliveredAt)}
                    </th>
                    <td className={table.td}>{p.collectorName ?? '—'}</td>
                    <td className={`${table.td} tabular text-right`}>{formatNumber(p.units)} vnt.</td>
                    <td className={`${table.td} tabular text-right`}>{formatEur(p.depositCents)}</td>
                    <td className={`${table.td} tabular text-right font-semibold text-brand-dark`}>{formatEur(p.clientCents)}</td>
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
