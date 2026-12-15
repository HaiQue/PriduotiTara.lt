import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Copy } from 'lucide-react';
import { api } from '../../lib/api';
import { useAction } from '../../lib/mutations';
import { formatDateTime, formatNumber } from '../../lib/format';
import type { AdminClient, Lead } from '@priduotitara/shared';
import { useConfirm } from '../../components/ConfirmDialog';
import { Badge, Button, Card, CardHeader, Empty, ErrorBox, Field, Input, PageHeader, Spinner, table } from '../../components/ui';

interface Created {
  email: string;
  tempPassword: string;
  reset?: boolean;
}

function CredentialsNotice({ created, onClose }: { created: Created; onClose: () => void }) {
  const text = `Prisijungimas: ${window.location.origin}/prisijungti\nEl. paštas: ${created.email}\nLaikinas slaptažodis: ${created.tempPassword}`;
  return (
    <div role="status" className="flex flex-col gap-3 rounded-[14px] border border-mint-line bg-mint-soft p-5">
      <strong className="text-brand-dark">
        {created.reset ? 'Naujas slaptažodis sugeneruotas.' : 'Paskyra sukurta.'} Perduokite klientui šiuos duomenis (slaptažodis rodomas
        tik vieną kartą):
      </strong>
      <pre className="overflow-x-auto rounded-lg bg-white p-3 font-mono text-[13px]">{text}</pre>
      <div className="flex gap-2">
        <Button size="sm" variant="outline" onClick={() => navigator.clipboard.writeText(text)}>
          <Copy className="size-4" aria-hidden />
          Kopijuoti
        </Button>
        <Button size="sm" variant="ghost" onClick={onClose}>
          Uždaryti
        </Button>
      </div>
    </div>
  );
}

function LeadRow({ lead, onCreated }: { lead: Lead; onCreated: (c: Created) => void }) {
  const [open, setOpen] = useState(false);
  const [locationName, setLocationName] = useState('');
  const [address, setAddress] = useState(lead.address);
  const approve = useAction(
    (b: { locationName: string; address: string }) => api.post<Created>(`/admin/leads/${lead.id}/approve`, b),
    [['admin']],
  );
  const ask = useConfirm();
  const reject = useAction(() => api.post(`/admin/leads/${lead.id}/reject`), [['admin']]);
  async function submit(e: FormEvent) {
    e.preventDefault();
    // mutateAsync – rezultatas perduodamas tėviniam komponentui net jei ši eilutė persikrauna.
    const c = await approve.mutateAsync({ locationName, address }).catch(() => null);
    if (!c) return;
    setOpen(false);
    onCreated(c);
  }
  return (
    <div className="flex flex-col gap-3 border-b border-line-soft px-5 py-4 last:border-b-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="font-semibold">
            {lead.company}{' '}
            <span className="text-sm font-normal text-muted">
              · {lead.businessType} · {lead.volume}
            </span>
          </div>
          <div className="text-[13px] text-muted">
            {lead.contact} · <a href={`mailto:${lead.email}`}>{lead.email}</a>
            {lead.phone && (
              <>
                {' '}
                · <a href={`tel:${lead.phone}`}>{lead.phone}</a>
              </>
            )}{' '}
            · {formatDateTime(lead.createdAt)}
          </div>
        </div>
        {lead.status === 'new' ? (
          <div className="flex gap-2">
            <Button size="sm" onClick={() => setOpen((v) => !v)}>
              Sukurti paskyrą
            </Button>
            <Button
              size="sm"
              variant="ghost"
              loading={reject.isPending}
              onClick={async () => {
                if (
                  await ask({
                    title: 'Atmesti paraišką?',
                    body: `${lead.company} (${lead.email})`,
                    confirmLabel: 'Atmesti',
                    tone: 'danger',
                  })
                )
                  reject.mutate();
              }}
            >
              Atmesti
            </Button>
          </div>
        ) : (
          <Badge tone={lead.status === 'approved' ? 'success' : 'neutral'}>{lead.status === 'approved' ? 'Patvirtinta' : 'Atmesta'}</Badge>
        )}
      </div>
      {open && (
        <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
          <div className="min-w-[180px] flex-1">
            <Field label="Padalinio pavadinimas">
              {(id) => (
                <Input
                  id={id}
                  required
                  value={locationName}
                  onChange={(e) => setLocationName(e.target.value)}
                  placeholder="pvz. Pilies g."
                />
              )}
            </Field>
          </div>
          <div className="min-w-[220px] flex-[2]">
            <Field label="Paėmimo adresas">
              {(id) => <Input id={id} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Gatvė, namas, miestas" />}
            </Field>
          </div>
          <Button type="submit" loading={approve.isPending}>
            Patvirtinti
          </Button>
        </form>
      )}
      {(approve.error || reject.error) && (
        <p role="alert" className="text-sm text-danger-fg">
          {(approve.error ?? reject.error)!.message}
        </p>
      )}
    </div>
  );
}

function ClientActions({ client, onReset }: { client: AdminClient; onReset: (c: Created) => void }) {
  const ask = useConfirm();
  const activate = useAction(() => api.post(`/admin/clients/${client.id}/activate`), [['admin']]);
  const reset = useAction(() => api.post<Created>(`/admin/clients/${client.id}/reset-password`), [['admin']]);
  return (
    <div className="flex flex-col items-start gap-1.5">
      {client.status === 'pending' && (
        <Button size="sm" loading={activate.isPending} onClick={() => activate.mutate()}>
          Patvirtinti
        </Button>
      )}
      <Button
        size="sm"
        variant="ghost"
        loading={reset.isPending}
        onClick={async () => {
          const ok = await ask({
            title: 'Sugeneruoti naują slaptažodį?',
            body: `${client.name}: senas slaptažodis nebegalios, visi įrenginiai bus atjungti.`,
            confirmLabel: 'Sugeneruoti',
          });
          if (!ok) return;
          const c = await reset.mutateAsync().catch(() => null);
          if (c) onReset({ ...c, reset: true });
        }}
      >
        Naujas slaptažodis
      </Button>
      {(activate.error || reset.error) && (
        <p role="alert" className="text-xs text-danger-fg">
          {(activate.error ?? reset.error)!.message}
        </p>
      )}
    </div>
  );
}

export function AdminClientsPage() {
  const [created, setCreated] = useState<Created | null>(null);
  const leads = useQuery({ queryKey: ['admin', 'leads'], queryFn: () => api.get<{ leads: Lead[] }>('/admin/leads').then((r) => r.leads) });
  const clients = useQuery({
    queryKey: ['admin', 'clients'],
    queryFn: () => api.get<{ clients: AdminClient[] }>('/admin/clients').then((r) => r.clients),
  });
  const newLeads = leads.data?.filter((l) => l.status === 'new') ?? [];
  const oldLeads = leads.data?.filter((l) => l.status !== 'new').slice(0, 10) ?? [];
  const pendingCount = clients.data?.filter((c) => c.status === 'pending').length ?? 0;

  return (
    <>
      <PageHeader title="Klientai" />
      {created && <CredentialsNotice created={created} onClose={() => setCreated(null)} />}
      <Card>
        <CardHeader title={`Naujos paraiškos (${newLeads.length})`} />
        {leads.isLoading ? (
          <Spinner />
        ) : leads.error ? (
          <div className="p-4">
            <ErrorBox error={leads.error} />
          </div>
        ) : newLeads.length === 0 ? (
          <Empty>Naujų paraiškų nėra</Empty>
        ) : (
          <div className="border-t border-line-soft">
            {newLeads.map((l) => (
              <LeadRow key={l.id} lead={l} onCreated={setCreated} />
            ))}
          </div>
        )}
      </Card>
      <Card className="overflow-hidden">
        <CardHeader
          title="Klientai"
          action={pendingCount > 0 ? <Badge tone="warn">{pendingCount} laukia patvirtinimo</Badge> : undefined}
        />
        {clients.isLoading ? (
          <Spinner />
        ) : clients.error ? (
          <div className="p-4">
            <ErrorBox error={clients.error} />
          </div>
        ) : clients.data!.length === 0 ? (
          <Empty>Klientų dar nėra</Empty>
        ) : (
          <div className={table.wrap}>
            <table className={`${table.table} min-w-[860px]`}>
              <thead>
                <tr>
                  <th scope="col" className={table.th} style={{ width: '24%' }}>
                    Verslas
                  </th>
                  <th scope="col" className={table.th} style={{ width: '28%' }}>
                    Padaliniai
                  </th>
                  <th scope="col" className={table.th} style={{ width: '16%' }}>
                    Šį mėnesį
                  </th>
                  <th scope="col" className={table.th} style={{ width: '18%' }}>
                    Kontaktai
                  </th>
                  <th scope="col" className={table.th} style={{ width: '14%' }}>
                    <span className="sr-only">Veiksmai</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {clients.data!.map((c) => (
                  <tr key={c.id}>
                    <th scope="row" className={`${table.td} text-left`}>
                      <div className="font-semibold">{c.name}</div>
                      <div className="text-xs font-normal text-muted">{c.type}</div>
                      {c.status === 'pending' && (
                        <Badge tone="warn" className="mt-1">
                          Laukia patvirtinimo · {formatDateTime(c.createdAt)}
                        </Badge>
                      )}
                    </th>
                    <td className={table.td}>
                      {c.locations.map((l) => (
                        <div key={l.id}>
                          <span className="font-medium">{l.name}</span> <span className="text-xs text-muted">{l.address}</span>
                        </div>
                      ))}
                    </td>
                    <td className={`${table.td} tabular`}>
                      {c.locations.reduce((s, l) => s + l.monthPickups, 0)} paėm. ·{' '}
                      {formatNumber(c.locations.reduce((s, l) => s + l.monthUnits, 0))} vnt.
                    </td>
                    <td className={`${table.td} text-[13px]`}>
                      {c.users.map((u) => (
                        <div key={u.email}>
                          {u.name} · <a href={`mailto:${u.email}`}>{u.email}</a>
                        </div>
                      ))}
                      {c.phone && <a href={`tel:${c.phone}`}>{c.phone}</a>}
                    </td>
                    <td className={table.td}>
                      <ClientActions client={c} onReset={setCreated} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {oldLeads.length > 0 && (
        <Card>
          <CardHeader title="Apdorotos paraiškos" />
          <div className="border-t border-line-soft">
            {oldLeads.map((l) => (
              <LeadRow key={l.id} lead={l} onCreated={setCreated} />
            ))}
          </div>
        </Card>
      )}
    </>
  );
}
