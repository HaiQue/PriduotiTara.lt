import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, ChevronDown } from 'lucide-react';
import { api } from '../../lib/api';
import { useAction } from '../../lib/mutations';
import { formatEur, formatNumber, periodLabel } from '../../lib/format';
import type { AdminPayouts, ClientPayoutGroup, CollectorPayoutGroup, GroupStatus } from '@priduotitara/shared';
import { useConfirm } from '../../components/ConfirmDialog';
import { Badge, Button, Card, Empty, ErrorBox, PageHeader, Spinner, cx, table } from '../../components/ui';

const statusBadge: Record<GroupStatus, { tone: 'success' | 'warn' | 'info' | 'neutral'; label: string }> = {
  ready: { tone: 'success', label: 'Paruošta' },
  waiting_client: { tone: 'warn', label: 'Laukia kliento' },
  exported: { tone: 'info', label: 'Eksportuota, laukia pervedimo' },
  paid: { tone: 'neutral', label: 'Pervesta' },
};
const selectable = (s: GroupStatus) => s === 'ready' || s === 'exported';

function thisPeriod() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function ClientGroup({ g, checked, onToggle }: { g: ClientPayoutGroup; checked: boolean; onToggle: () => void }) {
  const [open, setOpen] = useState(g.status === 'ready');
  const b = statusBadge[g.status];
  const lines = [
    ...g.payouts.map((p) => ({
      key: p.id,
      name: p.name,
      iban: p.ibanMasked,
      pct: p.pct,
      cents: p.amountCents,
      state: p.status === 'paid' ? 'Pervesta' : 'Eksportuota',
    })),
    ...g.preview.map((p) => ({ key: p.recipientId, name: p.name, iban: p.ibanMasked, pct: p.pct, cents: p.cents, state: 'Laukia' })),
  ];
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-[18px]">
        <div className="flex items-center gap-3.5">
          <input
            type="checkbox"
            checked={checked}
            disabled={!selectable(g.status)}
            onChange={onToggle}
            aria-label={`Pasirinkti ${g.businessName}`}
            className="size-5 accent-brand"
          />
          <div>
            <h2 className="text-lg font-semibold">{g.businessName}</h2>
            <p className="text-[13px] text-muted">
              {g.locationName} · {g.pickupCount} paėmimai · {formatNumber(g.units)} vnt.
              {g.problem && g.status === 'waiting_client' && (
                <>
                  {' '}
                  · <span className="text-warn-fg">{g.problem}</span>
                </>
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <span className="tabular text-lg font-bold">{formatEur(g.outstandingCents || g.clientCents)}</span>
          <Badge tone={b.tone}>{b.label}</Badge>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={`${open ? 'Suskleisti' : 'Išskleisti'} ${g.businessName}`}
            className="flex size-11 items-center justify-center rounded-[10px] border border-line"
          >
            <ChevronDown className={cx('size-4 transition-transform', open && 'rotate-180')} aria-hidden />
          </button>
        </div>
      </div>
      {open && (
        <>
          <div className="grid grid-cols-3 gap-px border-y border-line-soft bg-line-soft">
            <div className="bg-white px-5 py-3.5">
              <div className="text-xs text-muted">Užstato vertė</div>
              <div className="tabular text-lg font-bold">{formatEur(g.depositCents)}</div>
            </div>
            <div className="bg-white px-5 py-3.5">
              <div className="text-xs text-muted">Surinkėjams (50 %)</div>
              <div className="tabular text-lg font-bold">{formatEur(g.collectorCents)}</div>
            </div>
            <div className="bg-white px-5 py-3.5">
              <div className="text-xs text-muted">Kliento dalis (50 %)</div>
              <div className="tabular text-lg font-bold text-brand">{formatEur(g.clientCents)}</div>
            </div>
          </div>
          {lines.length === 0 ? (
            <Empty>Gavėjų nėra</Empty>
          ) : (
            <div className={table.wrap}>
              <table className={`${table.table} min-w-[620px]`}>
                <thead>
                  <tr>
                    <th scope="col" className={table.th} style={{ width: '30%' }}>
                      Gavėjas
                    </th>
                    <th scope="col" className={table.th} style={{ width: '32%' }}>
                      Banko sąskaita (IBAN)
                    </th>
                    <th scope="col" className={`${table.th} text-right`} style={{ width: '12%' }}>
                      Dalis
                    </th>
                    <th scope="col" className={`${table.th} text-right`} style={{ width: '14%' }}>
                      Suma
                    </th>
                    <th scope="col" className={table.th} style={{ width: '12%' }}>
                      Būsena
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((l) => (
                    <tr key={l.key}>
                      <th scope="row" className={`${table.td} text-left font-semibold`}>
                        {l.name}
                      </th>
                      <td className={`${table.td} font-mono text-[13px]`}>{l.iban ?? <Badge tone="warn">Trūksta IBAN</Badge>}</td>
                      <td className={`${table.td} tabular text-right`}>{l.pct != null ? `${formatNumber(l.pct)} %` : '—'}</td>
                      <td className={`${table.td} tabular text-right font-semibold`}>{formatEur(l.cents)}</td>
                      <td className={`${table.td} text-[13px] text-muted`}>{l.state}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </Card>
  );
}

function CollectorTable({
  groups,
  selected,
  toggle,
}: {
  groups: CollectorPayoutGroup[];
  selected: Set<string>;
  toggle: (id: string) => void;
}) {
  if (groups.length === 0)
    return (
      <Card>
        <Empty>Šį laikotarpį surinkėjams išmokėti nėra ką</Empty>
      </Card>
    );
  return (
    <Card className="overflow-hidden">
      <div className={table.wrap}>
        <table className={`${table.table} min-w-[680px]`}>
          <thead>
            <tr>
              <th scope="col" className={table.th} style={{ width: '6%' }}>
                <span className="sr-only">Pasirinkti</span>
              </th>
              <th scope="col" className={table.th} style={{ width: '24%' }}>
                Surinkėjas
              </th>
              <th scope="col" className={table.th} style={{ width: '24%' }}>
                IBAN
              </th>
              <th scope="col" className={`${table.th} text-right`} style={{ width: '14%' }}>
                Uždirbta
              </th>
              <th scope="col" className={`${table.th} text-right`} style={{ width: '14%' }}>
                Liko išmokėti
              </th>
              <th scope="col" className={table.th} style={{ width: '18%' }}>
                Būsena
              </th>
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => (
              <tr key={g.collectorId}>
                <td className={table.td}>
                  <input
                    type="checkbox"
                    className="size-5 accent-brand"
                    disabled={!selectable(g.status)}
                    checked={selected.has(g.collectorId)}
                    onChange={() => toggle(g.collectorId)}
                    aria-label={`Pasirinkti ${g.name}`}
                  />
                </td>
                <th scope="row" className={`${table.td} text-left`}>
                  <div className="font-semibold">{g.name}</div>
                  <div className="text-xs font-normal text-muted">
                    {g.pickupCount} paėm. · {formatNumber(g.units)} vnt.
                  </div>
                </th>
                <td className={`${table.td} font-mono text-[13px]`}>{g.ibanMasked ?? <Badge tone="warn">Trūksta IBAN</Badge>}</td>
                <td className={`${table.td} tabular text-right`}>{formatEur(g.earnedCents)}</td>
                <td className={`${table.td} tabular text-right font-semibold`}>{formatEur(g.outstandingCents)}</td>
                <td className={table.td}>
                  <Badge tone={statusBadge[g.status].tone}>{statusBadge[g.status].label}</Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

export function AdminPayoutsPage() {
  const [period, setPeriod] = useState(thisPeriod);
  const [tab, setTab] = useState<'clients' | 'collectors'>('clients');
  const [selLoc, setSelLoc] = useState<Set<string>>(new Set());
  const [selCol, setSelCol] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState('');
  const q = useQuery({ queryKey: ['admin', 'payouts', period], queryFn: () => api.get<AdminPayouts>(`/admin/payouts?period=${period}`) });

  const selection = useMemo(() => ({ period, locationIds: [...selLoc], collectorIds: [...selCol] }), [period, selLoc, selCol]);
  const selectedCents = useMemo(() => {
    if (!q.data) return 0;
    const c = q.data.clients
      .filter((g) => selLoc.has(g.locationId))
      .reduce((s, g) => s + g.outstandingCents + g.payouts.filter((p) => p.status === 'pending').reduce((a, p) => a + p.amountCents, 0), 0);
    const k = q.data.collectors
      .filter((g) => selCol.has(g.collectorId))
      .reduce((s, g) => s + g.outstandingCents + g.payouts.filter((p) => p.status === 'pending').reduce((a, p) => a + p.amountCents, 0), 0);
    return c + k;
  }, [q.data, selLoc, selCol]);
  const count = selLoc.size + selCol.size;

  const exportXml = useAction(() => api.download('/admin/payouts/export', selection, `ismokos-${period}.xml`), [['admin']]);
  const markPaid = useAction(() => api.post<{ paid: number; skipped: unknown[] }>('/admin/payouts/mark-paid', selection), [['admin']]);

  const toggle = (set: Set<string>, setter: (s: Set<string>) => void) => (id: string) => {
    const n = new Set(set);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    setter(n);
  };

  const ask = useConfirm();
  async function onPaid() {
    const ok = await ask({
      title: `Pažymėti ${formatEur(selectedCents)} kaip pervestą?`,
      body: 'Darykite tai tik tada, kai pervedimai jau patvirtinti banke. Gavėjai matys išmoką kaip atliktą.',
      confirmLabel: 'Taip, pervesta',
    });
    if (!ok) return;
    markPaid.mutate(undefined, {
      onSuccess: (r) => {
        setNotice(`Pažymėta pervesta: ${r.paid} pervedimai.`);
        setSelLoc(new Set());
        setSelCol(new Set());
      },
    });
  }

  return (
    <>
      <PageHeader
        eyebrow={
          <label className="inline-flex items-center gap-2">
            Laikotarpis:
            <input
              type="month"
              value={period}
              max={thisPeriod()}
              onChange={(e) => {
                if (e.target.value) {
                  setPeriod(e.target.value);
                  setSelLoc(new Set());
                  setSelCol(new Set());
                }
              }}
              className="rounded-md border border-line bg-white px-2 py-1 text-ink"
            />
          </label>
        }
        title="Išmokos"
        actions={
          <>
            <Button
              variant="outline"
              disabled={count === 0 || !q.data?.debtorConfigured}
              loading={exportXml.isPending}
              title={q.data && !q.data.debtorConfigured ? 'Nustatykite PAYOUT_DEBTOR_IBAN serverio aplinkoje' : undefined}
              onClick={() =>
                exportXml.mutate(undefined, {
                  onSuccess: () => setNotice('SEPA failas atsisiųstas. Įkelkite jį į banką ir patvirtinkite pervedimus.'),
                })
              }
            >
              <Download className="size-4" aria-hidden />
              Eksportuoti SEPA failą
            </Button>
            <Button disabled={count === 0} loading={markPaid.isPending} onClick={onPaid}>
              Pažymėti pasirinktas pervestomis
            </Button>
          </>
        }
      />
      {notice && (
        <div role="status" className="rounded-xl border border-mint-line bg-mint-soft px-4 py-3 text-sm font-semibold text-brand-dark">
          {notice}
        </div>
      )}
      {(exportXml.error || markPaid.error) && <ErrorBox error={exportXml.error ?? markPaid.error} />}
      {q.data && !q.data.debtorConfigured && (
        <div className="rounded-xl border border-warn-line bg-warn-bg px-4 py-3 text-sm text-warn-fg">
          SEPA eksportui nurodykite savo įmonės sąskaitą serverio nustatymuose (PAYOUT_DEBTOR_IBAN, PAYOUT_DEBTOR_NAME).
        </div>
      )}

      <div role="tablist" aria-label="Išmokų gavėjai" className="flex gap-1 border-b border-line">
        {(
          [
            ['clients', `Klientams (verslas) · ${q.data?.clients.length ?? 0}`],
            ['collectors', `Surinkėjams · ${q.data?.collectors.length ?? 0}`],
          ] as const
        ).map(([k, l]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={cx('h-11 border-b-2 px-4 text-sm', tab === k ? 'border-brand font-bold text-ink' : 'border-transparent text-muted')}
          >
            {l}
          </button>
        ))}
      </div>

      {q.isLoading ? (
        <Spinner />
      ) : q.error ? (
        <ErrorBox error={q.error} onRetry={() => q.refetch()} />
      ) : (
        <div className="flex flex-wrap items-start gap-6">
          <div className="flex min-w-0 flex-[3_1_600px] flex-col gap-5">
            {tab === 'clients' ? (
              q.data!.clients.length === 0 ? (
                <Card>
                  <Empty>Šį laikotarpį klientams išmokėti nėra ką</Empty>
                </Card>
              ) : (
                q.data!.clients.map((g) => (
                  <ClientGroup
                    key={g.locationId}
                    g={g}
                    checked={selLoc.has(g.locationId)}
                    onToggle={() => toggle(selLoc, setSelLoc)(g.locationId)}
                  />
                ))
              )
            ) : (
              <CollectorTable groups={q.data!.collectors} selected={selCol} toggle={toggle(selCol, setSelCol)} />
            )}
          </div>
          <aside className="flex min-w-0 flex-[1_1_280px] flex-col gap-5">
            <section className="flex flex-col gap-1.5 rounded-[14px] bg-forest p-5 text-white">
              <span className="text-[13px] text-forest-muted">Pasirinkta pervesti</span>
              <span className="tabular font-display text-4xl font-bold">{formatEur(selectedCents)}</span>
              <span className="text-[13px] text-forest-text">{count} gavėjų grupės</span>
              <div className="my-3 h-px bg-forest-line" />
              <div className="flex justify-between text-[13px]">
                <span className="text-forest-muted">Paruošta išmokėti</span>
                <span className="tabular">{formatEur(q.data!.summary.readyCents)}</span>
              </div>
              <div className="flex justify-between text-[13px]">
                <span className="text-forest-muted">Laukia klientų</span>
                <span className="tabular">{formatEur(q.data!.summary.waitingCents)}</span>
              </div>
              <div className="flex justify-between text-[13px]">
                <span className="text-forest-muted">Eksportuota</span>
                <span className="tabular">{formatEur(q.data!.summary.exportedCents)}</span>
              </div>
              <div className="flex justify-between text-[13px]">
                <span className="text-forest-muted">Pervesta ({periodLabel(period)})</span>
                <span className="tabular">{formatEur(q.data!.summary.paidCents)}</span>
              </div>
            </section>
            <Card className="flex flex-col gap-2.5 p-5">
              <h2 className="font-display text-base font-semibold">Kaip vyksta pervedimas</h2>
              <ol className="list-decimal pl-[18px] text-[13px] leading-relaxed text-body">
                <li>Klientas patvirtina laikotarpio pasidalijimą.</li>
                <li>Pažymite grupes ir eksportuojate SEPA failą.</li>
                <li>Įkeliate failą į banką – visi pervedimai vienu kartu.</li>
                <li>Pažymite „Pervesta“.</li>
              </ol>
              <p className="text-xs text-muted">Užstatas 0,10 €/vnt. · Surinkėjui 50 % · Klientui 50 %</p>
            </Card>
          </aside>
        </div>
      )}
    </>
  );
}
