import { useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { CreditCard, Building2, UserCheck, Search } from 'lucide-react';
import { api } from '../../lib/api';
import { formatEur, formatNumber, formatToday, initials, PICKUP_STATUS_LABELS } from '../../lib/format';
import type { AdminDashboard } from '@priduotitara/shared';
import { Avatar, Card, CardHeader, ErrorBox, PageHeader, Spinner, Stat, cx } from '../../components/ui';
import { PickupTable } from '../../components/admin/PickupTable';

export function AdminDashboardPage() {
  const q = useQuery({
    queryKey: ['admin', 'dashboard'],
    queryFn: () => api.get<AdminDashboard>('/admin/dashboard'),
    refetchInterval: 30_000,
  });
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'active' | 'done'>('active');

  if (q.isLoading) return <Spinner />;
  if (q.error || !q.data) return <ErrorBox error={q.error} onRetry={() => q.refetch()} />;
  const { kpis, actions, collectors } = q.data;

  const s = search.trim().toLowerCase();
  const list = (tab === 'active' ? q.data.active : q.data.doneToday).filter(
    (p) => !s || `${p.number} ${p.businessName} ${p.locationName} ${p.collectorName ?? ''}`.toLowerCase().includes(s),
  );

  const todo = [
    actions.readyPayouts > 0 && {
      icon: CreditCard,
      tone: 'bg-warn-bg text-warn-fg',
      title: `${actions.readyPayouts} išmokos paruoštos pervesti`,
      sub: `Iš viso ${formatEur(kpis.readyPayoutCents)}`,
      to: '/admin/ismokos',
      cta: 'Peržiūrėti',
    },
    actions.newLeads > 0 && {
      icon: Building2,
      tone: 'bg-info-bg text-info-fg',
      title: `${actions.newLeads} nauja verslo paraiška`,
      sub: 'Iš viešo puslapio formos',
      to: '/admin/klientai',
      cta: 'Peržiūrėti',
    },
    actions.pendingCollectors > 0 && {
      icon: UserCheck,
      tone: 'bg-mint-soft text-brand-dark',
      title: `${actions.pendingCollectors} surinkėjai laukia patikros`,
      sub: 'Tapatybė ir banko sąskaita',
      to: '/admin/surinkejai',
      cta: 'Tikrinti',
    },
  ].filter(Boolean) as { icon: typeof CreditCard; tone: string; title: string; sub: string; to: string; cta: string }[];

  return (
    <>
      <PageHeader
        eyebrow={`${formatToday()} · Vilnius`}
        title="Valdymo skydelis"
        actions={
          <label className="flex h-11 w-[280px] max-w-full items-center gap-2 rounded-[10px] border border-line bg-white px-3.5">
            <Search className="size-4 text-muted" aria-hidden />
            <span className="sr-only">Ieškoti užsakymo</span>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Ieškoti užsakymo, kliento, surinkėjo…"
              className="min-w-0 flex-1 bg-transparent text-sm outline-none"
            />
          </label>
        }
      />

      <section aria-label="Rodikliai" className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
        <Stat
          label="Šiandienos užsakymai"
          value={kpis.todayPickups}
          sub={`${kpis.activeCount} aktyvūs · ${kpis.deliveredToday} priduoti`}
        />
        <Stat
          label="Surinkėjai prisijungę"
          value={
            <>
              {kpis.collectorsOnline} <span className="text-lg font-medium text-muted">/ {kpis.collectorsTotal}</span>
            </>
          }
          sub={`${kpis.collectorsFree} laisvi dabar`}
        />
        <Stat
          label="Tara šį mėnesį"
          value={
            <>
              {formatNumber(kpis.monthUnits)} <span className="text-lg font-medium text-muted">vnt.</span>
            </>
          }
          sub={`Užstato vertė ${formatEur(kpis.monthDepositCents)}`}
        />
        <Stat
          tone="warn"
          label="Paruošta išmokėti"
          value={formatEur(kpis.readyPayoutCents)}
          sub={
            <Link to="/admin/ismokos" className="font-semibold text-warn-fg">
              {actions.readyPayouts} gavėjų grupės · Peržiūrėti →
            </Link>
          }
        />
      </section>

      <Card className="overflow-hidden">
        <CardHeader
          title="Užsakymai"
          action={
            <div role="tablist" aria-label="Užsakymų filtras" className="flex gap-1.5">
              {(
                [
                  ['active', `Aktyvūs (${q.data.active.length})`],
                  ['done', `Šiandien priduoti (${q.data.doneToday.length})`],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={tab === k}
                  onClick={() => setTab(k)}
                  className={cx(
                    'h-8 rounded-lg border px-3 text-[13px]',
                    tab === k ? 'border-ink bg-ink text-white' : 'border-line bg-white',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          }
        />
        <PickupTable
          pickups={list}
          showActions={tab === 'active'}
          empty={s ? 'Nieko nerasta' : tab === 'active' ? 'Aktyvių užsakymų nėra' : 'Šiandien dar nieko nepriduota'}
        />
      </Card>

      <div className="flex flex-wrap gap-6">
        <Card className="flex min-w-0 flex-[1_1_420px] flex-col gap-1 px-5 py-[18px]">
          <h2 className="mb-2 text-lg font-semibold">Laukia jūsų veiksmo</h2>
          {todo.length === 0 && <p className="py-4 text-sm text-muted">Viskas sutvarkyta.</p>}
          {todo.map((t, i) => (
            <div key={t.title} className={cx('flex items-center gap-3.5 py-3', i < todo.length - 1 && 'border-b border-line-soft')}>
              <span className={cx('flex size-9 items-center justify-center rounded-[10px]', t.tone)}>
                <t.icon className="size-[18px]" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold">{t.title}</div>
                <div className="text-[13px] text-muted">{t.sub}</div>
              </div>
              <Link to={t.to} className="text-[13px] font-semibold whitespace-nowrap">
                {t.cta}
              </Link>
            </div>
          ))}
        </Card>
        <Card className="flex min-w-0 flex-[1_1_420px] flex-col gap-1 px-5 py-[18px]">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Surinkėjai dabar</h2>
            <Link to="/admin/surinkejai" className="text-[13px] font-semibold">
              Visi
            </Link>
          </div>
          {collectors.length === 0 && <p className="py-4 text-sm text-muted">Aktyvių surinkėjų dar nėra.</p>}
          {collectors.map((c, i) => (
            <div key={c.id} className={cx('flex items-center gap-3 py-2.5', i < collectors.length - 1 && 'border-b border-line-soft')}>
              <Avatar text={initials(c.name)} />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold">{c.name}</div>
                <div className="text-[13px] text-muted">
                  {c.busy
                    ? `#${c.jobNumber} · ${PICKUP_STATUS_LABELS[c.jobStatus!]}`
                    : c.online
                      ? `Laisvas · ${c.area || '—'}`
                      : 'Neprisijungęs'}
                </div>
              </div>
              <span className={cx('text-xs font-semibold', c.busy ? 'text-info-fg' : c.online ? 'text-brand' : 'text-muted')}>
                {c.busy ? 'Užimtas' : c.online ? 'Laisvas' : 'Offline'}
              </span>
            </div>
          ))}
        </Card>
      </div>
    </>
  );
}
