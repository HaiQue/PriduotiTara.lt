import { useEffect, useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { isValidIban } from '@priduotitara/shared';
import { api } from '../../lib/api';
import { useAction } from '../../lib/mutations';
import { formatNumber, initials } from '../../lib/format';
import type { Collector } from '@priduotitara/shared';
import { Avatar, Badge, Button, Card, CardHeader, Empty, ErrorBox, Field, Input, PageHeader, Spinner, table } from '../../components/ui';

function AddCollector({ onDone }: { onDone: () => void }) {
  const [f, setF] = useState({ name: '', phone: '', email: '', iban: '', area: '' });
  const [ibanError, setIbanError] = useState('');
  const add = useAction((body: typeof f) => api.post('/admin/collectors', { ...body, status: 'active' }), [['admin']]);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  function submit(e: FormEvent) {
    e.preventDefault();
    if (f.iban && !isValidIban(f.iban)) return setIbanError('Neteisingas IBAN');
    setIbanError('');
    add.mutate(f, {
      onSuccess: () => {
        setF({ name: '', phone: '', email: '', iban: '', area: '' });
        onDone();
      },
    });
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-4 border-t border-line-soft bg-surface-2 p-5">
      <h3 className="font-sans text-[15px] font-semibold">Naujas surinkėjas</h3>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3">
        <Field label="Vardas, pavardės raidė">
          {(id) => <Input id={id} required value={f.name} onChange={set('name')} placeholder="pvz. Tomas K." />}
        </Field>
        <Field label="Telefonas">{(id) => <Input id={id} type="tel" value={f.phone} onChange={set('phone')} placeholder="+370" />}</Field>
        <Field label="El. paštas">{(id) => <Input id={id} type="email" value={f.email} onChange={set('email')} />}</Field>
        <Field label="IBAN" error={ibanError}>
          {(id) => <Input id={id} value={f.iban} onChange={set('iban')} className="font-mono uppercase" />}
        </Field>
        <Field label="Rajonas">{(id) => <Input id={id} value={f.area} onChange={set('area')} placeholder="pvz. Senamiestis" />}</Field>
      </div>
      {add.error && (
        <p role="alert" className="text-sm text-danger-fg">
          {add.error.message}
        </p>
      )}
      <div>
        <Button type="submit" loading={add.isPending}>
          Pridėti
        </Button>
      </div>
    </form>
  );
}

function Row({ c }: { c: Collector }) {
  const patch = useAction((body: Partial<Collector>) => api.patch(`/admin/collectors/${c.id}`, body), [['admin']]);
  // Optimistinė būsena – varnelė persijungia iš karto, nesėkmės atveju grįžta atgal.
  const [online, setOnline] = useState(c.online);
  useEffect(() => setOnline(c.online), [c.online]);
  return (
    <tr>
      <th scope="row" className={`${table.td} text-left`}>
        <div className="flex items-center gap-3">
          <Avatar text={initials(c.name)} />
          <div>
            <div className="font-semibold">{c.name}</div>
            <div className="text-xs font-normal text-muted">{[c.phone, c.email].filter(Boolean).join(' · ') || '—'}</div>
          </div>
        </div>
      </th>
      <td className={table.td}>{c.area || '—'}</td>
      <td className={`${table.td} font-mono text-[13px]`}>{c.ibanMasked ?? <Badge tone="warn">Trūksta IBAN</Badge>}</td>
      <td className={`${table.td} tabular`}>
        {c.month.n} · {formatNumber(c.month.units)} vnt.
      </td>
      <td className={table.td}>
        {c.status === 'active' ? (
          <Badge tone="success">Aktyvus</Badge>
        ) : c.status === 'pending' ? (
          <Badge tone="warn">Laukia patikros</Badge>
        ) : (
          <Badge>Neaktyvus</Badge>
        )}
      </td>
      <td className={table.td}>
        <div className="flex flex-wrap items-center gap-1.5">
          {c.status === 'pending' && (
            <Button size="sm" loading={patch.isPending} onClick={() => patch.mutate({ status: 'active' })}>
              Patvirtinti
            </Button>
          )}
          {c.status === 'active' && (
            <>
              <label className="flex items-center gap-1.5 text-[13px]">
                <input
                  type="checkbox"
                  checked={online}
                  onChange={(e) => {
                    const v = e.target.checked;
                    setOnline(v);
                    patch.mutate({ online: v }, { onError: () => setOnline(!v) });
                  }}
                  className="size-4 accent-brand"
                />
                Prisijungęs
              </label>
              <Button size="sm" variant="ghost" onClick={() => patch.mutate({ status: 'inactive', online: false })}>
                Deaktyvuoti
              </Button>
            </>
          )}
          {c.status === 'inactive' && (
            <Button size="sm" variant="outline" onClick={() => patch.mutate({ status: 'active' })}>
              Aktyvuoti
            </Button>
          )}
        </div>
        {patch.error && (
          <span role="alert" className="text-xs text-danger-fg">
            {patch.error.message}
          </span>
        )}
      </td>
    </tr>
  );
}

export function AdminCollectorsPage() {
  const [adding, setAdding] = useState(false);
  const q = useQuery({
    queryKey: ['admin', 'collectors'],
    queryFn: () => api.get<{ collectors: Collector[] }>('/admin/collectors').then((r) => r.collectors),
  });
  return (
    <>
      <PageHeader
        title="Surinkėjai"
        actions={<Button onClick={() => setAdding((v) => !v)}>{adding ? 'Uždaryti' : 'Pridėti surinkėją'}</Button>}
      >
        <p className="mt-1.5 text-[15px] text-muted">Kol surinkėjai neturi savo programėlės, būseną „Prisijungęs“ žymite patys.</p>
      </PageHeader>
      <Card className="overflow-hidden">
        <CardHeader title="Visi surinkėjai" />
        {q.isLoading ? (
          <Spinner />
        ) : q.error ? (
          <div className="p-4">
            <ErrorBox error={q.error} />
          </div>
        ) : q.data!.length === 0 ? (
          <Empty>Surinkėjų dar nėra</Empty>
        ) : (
          <div className={table.wrap}>
            <table className={`${table.table} min-w-[860px]`}>
              <thead>
                <tr>
                  <th scope="col" className={table.th} style={{ width: '26%' }}>
                    Surinkėjas
                  </th>
                  <th scope="col" className={table.th} style={{ width: '12%' }}>
                    Rajonas
                  </th>
                  <th scope="col" className={table.th} style={{ width: '20%' }}>
                    IBAN
                  </th>
                  <th scope="col" className={table.th} style={{ width: '12%' }}>
                    Šį mėn.
                  </th>
                  <th scope="col" className={table.th} style={{ width: '12%' }}>
                    Būsena
                  </th>
                  <th scope="col" className={table.th} style={{ width: '18%' }}>
                    Veiksmai
                  </th>
                </tr>
              </thead>
              <tbody>
                {q.data!.map((c) => (
                  <Row key={c.id} c={c} />
                ))}
              </tbody>
            </table>
          </div>
        )}
        {adding && <AddCollector onDone={() => setAdding(false)} />}
      </Card>
    </>
  );
}
