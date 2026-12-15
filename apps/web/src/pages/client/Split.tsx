import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, Copy, Lock, Trash2, Minus, Plus } from 'lucide-react';
import { isValidIban, splitAmount } from '@priduotitara/shared';
import { api } from '../../lib/api';
import { useAction } from '../../lib/mutations';
import { formatDateTime, formatEur, formatNumber, initials, periodLabel } from '../../lib/format';
import type { SplitRecipient, SplitState } from '@priduotitara/shared';
import { Avatar, Badge, Button, Card, ErrorBox, Field, Input, PageHeader, Spinner, cx } from '../../components/ui';
import { useLocationCtx } from '../../layouts/ClientLayout';
import { useConfirm } from '../../components/ConfirmDialog';

const COLORS = ['bg-forest-text', 'bg-[#F2E3C6]', 'bg-[#D6E2F5]', 'bg-[#EBD9E8]', 'bg-mint-soft', 'bg-warn-bg'];

function AddRecipient({ locationId }: { locationId: string }) {
  const empty = { name: '', role: '', email: '', iban: '' };
  const [f, setF] = useState(empty);
  const [selfEntry, setSelfEntry] = useState(true);
  const [ibanError, setIbanError] = useState('');
  const add = useAction((body: object) => api.post('/business/recipients', body), [['business']]);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!selfEntry && f.iban && !isValidIban(f.iban)) return setIbanError('Neteisingas IBAN');
    setIbanError('');
    add.mutate(
      { locationId, name: f.name, role: f.role, email: f.email, iban: selfEntry ? undefined : f.iban },
      { onSuccess: () => setF(empty) },
    );
  }
  return (
    <form id="prideti" onSubmit={submit} className="flex flex-col gap-3.5 bg-surface-2 px-6 py-5">
      <h3 className="font-sans text-[15px] font-semibold">Pridėti gavėją</h3>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3">
        <Field label="Vardas ir pavardė">
          {(id) => <Input id={id} required value={f.name} onChange={set('name')} placeholder="pvz. Jonas Jonaitis" />}
        </Field>
        <Field label="Pareigos">{(id) => <Input id={id} value={f.role} onChange={set('role')} placeholder="pvz. Barmenas" />}</Field>
        <Field label="El. paštas (nebūtina)">
          {(id) => <Input id={id} type="email" value={f.email} onChange={set('email')} placeholder="vardas@pastas.lt" />}
        </Field>
        {!selfEntry && (
          <Field label="IBAN" error={ibanError}>
            {(id) => <Input id={id} required value={f.iban} onChange={set('iban')} className="font-mono uppercase" placeholder="LT.." />}
          </Field>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2.5 text-sm text-body">
          <input
            type="checkbox"
            checked={selfEntry}
            onChange={(e) => setSelfEntry(e.target.checked)}
            className="size-[18px] accent-brand"
          />
          Darbuotojas pats įves savo IBAN per saugią nuorodą
        </label>
        <Button type="submit" variant="outline" className="border-brand text-brand" loading={add.isPending}>
          {selfEntry ? 'Pridėti ir gauti nuorodą' : 'Pridėti'}
        </Button>
      </div>
      {add.error && (
        <p role="alert" className="text-sm text-danger-fg">
          {add.error.message}
        </p>
      )}
    </form>
  );
}

function IbanCell({ r }: { r: SplitRecipient }) {
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [iban, setIban] = useState('');
  const save = useAction((v: string) => api.patch(`/business/recipients/${r.id}`, { iban: v }), [['business']]);
  if (editing) {
    return (
      <form
        className="flex items-center gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(iban, { onSuccess: () => setEditing(false) });
        }}
      >
        <label className="sr-only" htmlFor={`iban-${r.id}`}>
          IBAN – {r.name}
        </label>
        <Input
          id={`iban-${r.id}`}
          autoFocus
          value={iban}
          onChange={(e) => setIban(e.target.value)}
          className="h-9 font-mono text-[13px] uppercase"
          placeholder="LT.."
        />
        <Button size="sm" type="submit" loading={save.isPending} disabled={!isValidIban(iban)}>
          Saugoti
        </Button>
        {save.error && (
          <span role="alert" className="text-xs text-danger-fg">
            {save.error.message}
          </span>
        )}
      </form>
    );
  }
  if (r.ibanMasked) {
    return (
      <div>
        <div className="font-mono text-[13px] text-body">{r.ibanMasked}</div>
        <div className="text-xs font-semibold text-brand-dark">Patikrinta</div>
      </div>
    );
  }
  const link = r.inviteToken ? `${window.location.origin}/iban/${r.inviteToken}` : '';
  return (
    <div className="flex flex-col items-start gap-1">
      <Badge tone="warn">Laukiama IBAN</Badge>
      <div className="flex gap-2 text-xs">
        {link && (
          <button
            type="button"
            className="inline-flex items-center gap-1 font-semibold text-brand"
            onClick={async () => {
              await navigator.clipboard.writeText(link);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
          >
            {copied ? <Check className="size-3" aria-hidden /> : <Copy className="size-3" aria-hidden />}
            {copied ? 'Nukopijuota' : 'Kopijuoti nuorodą'}
          </button>
        )}
        <button type="button" className="font-semibold text-muted" onClick={() => setEditing(true)}>
          Įvesti pačiam
        </button>
      </div>
    </div>
  );
}

export function ClientSplit() {
  const { location } = useLocationCtx();
  const q = useQuery({
    queryKey: ['business', 'split', location.id],
    queryFn: () => api.get<SplitState>(`/business/split?locationId=${location.id}`),
  });
  const [draft, setDraft] = useState<Record<string, number>>({});
  useEffect(() => {
    if (q.data) setDraft(Object.fromEntries(q.data.recipients.map((r) => [r.id, r.pct])));
  }, [q.data]);

  const saveSplit = useAction(
    (body: { mode: 'equal' | 'custom'; pcts: { id: string; pct: number }[] }) =>
      api.put('/business/split', { locationId: location.id, ...body }),
    [['business']],
  );
  const confirmSplit = useAction(() => api.post('/business/split/confirm', { locationId: location.id }), [['business']]);
  const ask = useConfirm();
  const remove = useAction((id: string) => api.del(`/business/recipients/${id}`), [['business']]);

  const data = q.data;
  const custom = data?.splitMode === 'custom';
  const sum = useMemo(() => Object.values(draft).reduce((a, b) => a + b, 0), [draft]);
  const dirty = !!data && custom && data.recipients.some((r) => draft[r.id] !== r.pct);
  // Peržiūra keičiant procentus – skaičiuojama naršyklėje ta pačia funkcija kaip serveryje.
  const live = useMemo(() => {
    if (!data || !custom || sum !== 100 || data.recipients.length === 0) return null;
    return new Map(
      splitAmount(
        data.totals.clientCents,
        data.recipients.map((r) => ({ id: r.id, pct: draft[r.id] ?? 0 })),
        'custom',
      ).map((l) => [l.id, l.cents]),
    );
  }, [data, custom, sum, draft]);

  if (q.isLoading) return <Spinner />;
  if (q.error || !data) return <ErrorBox error={q.error} onRetry={() => q.refetch()} />;

  const setMode = (mode: 'equal' | 'custom') => {
    if (mode === data.splitMode) return;
    const n = data.recipients.length;
    // Perjungiant į procentus – pradinis lygus paskirstymas, kurio suma 100.
    const pcts = data.recipients.map((r, i) => ({
      id: r.id,
      pct: mode === 'custom' && data.recipients.every((x) => x.pct === 0) ? Math.floor(100 / n) + (i < 100 % n ? 1 : 0) : r.pct,
    }));
    saveSplit.mutate({ mode, pcts });
  };
  const bump = (id: string, d: number) => setDraft((x) => ({ ...x, [id]: Math.max(0, Math.min(100, (x[id] ?? 0) + d)) }));
  const error = saveSplit.error ?? confirmSplit.error ?? remove.error;
  const canConfirm = !data.problem && !dirty && !data.confirmed;

  return (
    <>
      <PageHeader title="Pasidalijimas ir išmokos">
        <p className="mt-1.5 max-w-[640px] text-[15px] text-muted">
          Nuspręskite, kas renka tarą ir kaip dalijama jūsų dalis. Išmokas pervedame tiesiai kiekvienam gavėjui kartą per mėnesį.
        </p>
      </PageHeader>

      {data.confirmed && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-xl border border-mint-line bg-mint-soft px-[18px] py-3.5 text-sm font-semibold text-brand-dark"
        >
          <Check className="size-5" aria-hidden />
          Pasidalijimas patvirtintas {formatDateTime(data.confirmedAt)}. PriduotiTara perves išmokas po laikotarpio pabaigos.
        </div>
      )}
      {error && <ErrorBox error={error} />}

      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[3_1_600px] flex-col gap-5">
          <Card className="flex flex-wrap items-center justify-between gap-6 p-6">
            <div className="flex flex-col gap-2.5">
              <span className="text-[13px] font-semibold text-muted">Į kiek dalių dalinti?</span>
              <div className="flex items-baseline gap-3">
                <span className="tabular font-display text-4xl font-bold">{data.recipients.length}</span>
                <a href="#prideti" className="text-[13px] font-semibold">
                  + Pridėti gavėją
                </a>
              </div>
            </div>
            <div className="flex flex-col gap-2.5">
              <span id="mode-label" className="text-[13px] font-semibold text-muted">
                Kaip dalinti?
              </span>
              <div role="radiogroup" aria-labelledby="mode-label" className="flex gap-1 rounded-xl bg-[#F0F2EC] p-1">
                {(
                  [
                    ['equal', 'Lygiomis dalimis'],
                    ['custom', 'Procentais'],
                  ] as const
                ).map(([m, l]) => (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={data.splitMode === m}
                    disabled={saveSplit.isPending}
                    onClick={() => setMode(m)}
                    className={cx('h-10 rounded-[9px] px-4 text-sm', data.splitMode === m ? 'bg-white font-bold shadow-sm' : 'text-muted')}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-1 text-right">
              <span className="text-[13px] text-muted">{periodLabel(data.period)}</span>
              <span className="tabular font-display text-[30px] font-bold text-brand">{formatEur(data.totals.clientCents)}</span>
            </div>
          </Card>

          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line-soft px-6 py-[18px]">
              <h2 className="text-lg font-semibold">Gavėjai</h2>
              {custom ? (
                <span
                  className={cx(
                    'rounded-full px-2.5 py-1 text-[13px] font-semibold',
                    sum === 100 ? 'bg-mint-soft text-brand-dark' : 'bg-danger-bg text-danger-fg',
                  )}
                >
                  Iš viso {sum} %
                </span>
              ) : (
                <span className="rounded-full bg-mint-soft px-2.5 py-1 text-[13px] font-semibold text-brand-dark">Lygiomis dalimis</span>
              )}
            </div>
            {data.recipients.length === 0 && (
              <p className="px-6 py-8 text-center text-sm text-muted">
                Pridėkite bent vieną gavėją – pvz. save ar darbuotojus, kurie renka tarą.
              </p>
            )}
            {data.recipients.map((r, i) => (
              <div key={r.id} className="flex flex-wrap items-center gap-4 border-b border-line-soft px-6 py-4">
                <div className="flex min-w-0 flex-[1_1_200px] items-center gap-3">
                  <Avatar text={initials(r.name)} className="size-10" color={COLORS[i % COLORS.length]} />
                  <div className="min-w-0">
                    <div className="text-[15px] font-semibold">{r.name}</div>
                    <div className="text-[13px] text-muted">{r.role || '—'}</div>
                  </div>
                </div>
                <div className="min-w-0 flex-[1_1_200px]">
                  <IbanCell r={r} />
                </div>
                <div className="flex items-center gap-1.5">
                  {custom && (
                    <button
                      type="button"
                      aria-label={`Mažinti ${r.name} dalį`}
                      onClick={() => bump(r.id, -5)}
                      className="flex size-8 items-center justify-center rounded-lg border border-line-strong"
                    >
                      <Minus className="size-3.5" aria-hidden />
                    </button>
                  )}
                  {custom ? (
                    <label className="flex items-center gap-0.5">
                      <span className="sr-only">{r.name} dalis procentais</span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={draft[r.id] ?? 0}
                        onChange={(e) =>
                          setDraft((x) => ({ ...x, [r.id]: Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0))) }))
                        }
                        className="tabular h-8 w-14 rounded-lg border border-line-strong text-center text-[15px] font-semibold"
                      />
                      %
                    </label>
                  ) : (
                    <span className="tabular min-w-14 text-center text-[15px] font-semibold">{formatNumber(r.previewPct)} %</span>
                  )}
                  {custom && (
                    <button
                      type="button"
                      aria-label={`Didinti ${r.name} dalį`}
                      onClick={() => bump(r.id, 5)}
                      className="flex size-8 items-center justify-center rounded-lg border border-line-strong"
                    >
                      <Plus className="size-3.5" aria-hidden />
                    </button>
                  )}
                </div>
                <span className="tabular min-w-20 text-right text-base font-bold">{formatEur(live?.get(r.id) ?? r.previewCents)}</span>
                <button
                  type="button"
                  aria-label={`Pašalinti ${r.name}`}
                  onClick={async () => {
                    if (
                      await ask({
                        title: `Pašalinti ${r.name}?`,
                        body: 'Gavėjas nebegaus dalies nuo šiol. Jau atliktos išmokos lieka istorijoje.',
                        confirmLabel: 'Pašalinti',
                        tone: 'danger',
                      })
                    )
                      remove.mutate(r.id);
                  }}
                  className="flex size-9 items-center justify-center rounded-lg text-muted hover:bg-line-soft hover:text-danger-fg"
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </div>
            ))}
            {dirty && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-soft bg-warn-bg px-6 py-3 text-sm text-warn-fg">
                <span>{sum === 100 ? 'Procentai pakeisti – išsaugokite.' : `Procentų suma turi būti 100 (dabar ${sum}).`}</span>
                <div className="flex gap-2">
                  <Button size="sm" variant="ghost" onClick={() => setDraft(Object.fromEntries(data.recipients.map((r) => [r.id, r.pct])))}>
                    Atmesti
                  </Button>
                  <Button
                    size="sm"
                    disabled={sum !== 100}
                    loading={saveSplit.isPending}
                    onClick={() =>
                      saveSplit.mutate({ mode: 'custom', pcts: data.recipients.map((r) => ({ id: r.id, pct: draft[r.id] ?? 0 })) })
                    }
                  >
                    Išsaugoti
                  </Button>
                </div>
              </div>
            )}
            <AddRecipient locationId={location.id} />
          </Card>
        </div>

        <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-5">
          <section className="flex flex-col gap-2.5 rounded-2xl bg-forest p-6 text-white">
            <span className="text-[13px] text-forest-muted">Laikotarpis</span>
            <span className="font-display text-[22px] font-semibold">{periodLabel(data.period)}</span>
            <div className="my-2 h-px bg-forest-line" />
            <div className="flex justify-between text-sm">
              <span className="text-forest-muted">Priduota</span>
              <span className="tabular">{formatNumber(data.totals.units)} vnt.</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-forest-muted">Užstato vertė</span>
              <span className="tabular">{formatEur(data.totals.depositCents)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-forest-muted">Surinkėjams (50 %)</span>
              <span className="tabular">−{formatEur(data.totals.collectorCents)}</span>
            </div>
            <div className="flex justify-between text-base font-bold">
              <span>Jūsų komandai</span>
              <span className="tabular text-[#7FE0B4]">{formatEur(data.totals.clientCents)}</span>
            </div>
            <Button
              className="mt-3 h-12 bg-mint text-forest hover:bg-[#7FE0B4]"
              disabled={!canConfirm}
              loading={confirmSplit.isPending}
              onClick={() => confirmSplit.mutate()}
            >
              {data.confirmed ? 'Patvirtinta' : 'Patvirtinti pasidalijimą'}
            </Button>
            <span className="text-xs text-forest-muted">
              {data.problem
                ? `Negalima patvirtinti: ${data.problem}.`
                : dirty
                  ? 'Pirmiausia išsaugokite pakeitimus.'
                  : 'Pakeitus gavėjus ar dalis, reikės patvirtinti iš naujo. Išmoka – iki kito mėnesio 5 d.'}
            </span>
          </section>
          <Card className="flex gap-3.5 p-5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-mint-soft text-brand-dark">
              <Lock className="size-[18px]" aria-hidden />
            </span>
            <p className="text-[13px] leading-relaxed text-body">
              <strong className="text-ink">Banko duomenys saugūs.</strong> Prašome tik IBAN – ne kortelės numerio. Rodome tik paskutinius 4
              skaitmenis, o darbuotojai savo sąskaitą gali įvesti patys.
            </p>
          </Card>
          <Card className="flex flex-col gap-2 p-5">
            <h2 className="mb-1 font-display text-base font-semibold">Ankstesnės išmokos</h2>
            {data.history.length === 0 && <p className="text-[13px] text-muted">Išmokų dar nebuvo.</p>}
            {data.history.map((h) => (
              <div key={h.period} className="flex justify-between border-b border-line-soft py-1.5 text-sm last:border-b-0">
                <span>
                  {periodLabel(h.period)} · {h.count} gav.{!h.paid && ' (vykdoma)'}
                </span>
                <span className="tabular font-semibold">{formatEur(h.cents)}</span>
              </div>
            ))}
          </Card>
        </aside>
      </div>
    </>
  );
}
