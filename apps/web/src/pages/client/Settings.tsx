import { useState, type FormEvent } from 'react';
import { api } from '../../lib/api';
import { useAction } from '../../lib/mutations';
import { Button, Card, Field, Input, PageHeader } from '../../components/ui';
import { useLocationCtx } from '../../layouts/ClientLayout';

function LocationForm() {
  const { location } = useLocationCtx();
  const [f, setF] = useState({ address: location.address, pickupNote: location.pickupNote, scheduleNote: location.scheduleNote });
  const [saved, setSaved] = useState(false);
  const save = useAction((b: typeof f) => api.patch(`/business/locations/${location.id}`, b), [['business']]);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => {
    setSaved(false);
    setF((x) => ({ ...x, [k]: e.target.value }));
  };
  function submit(e: FormEvent) {
    e.preventDefault();
    save.mutate(f, { onSuccess: () => setSaved(true) });
  }
  return (
    <Card as="div" className="p-6">
      <form onSubmit={submit} className="flex max-w-[640px] flex-col gap-4">
        <h2 className="text-lg font-semibold">Padalinys: {location.name}</h2>
        <Field label="Adresas" hint="Tikslus adresas, kuriuo atvyksta surinkėjas">
          {(id) => <Input id={id} value={f.address} onChange={set('address')} autoComplete="street-address" />}
        </Field>
        <Field label="Paėmimo vieta" hint="pvz. kiemo įėjimas, prie konteinerių">
          {(id) => <Input id={id} value={f.pickupNote} onChange={set('pickupNote')} maxLength={300} />}
        </Field>
        <Field label="Reguliarus grafikas" hint="pvz. pirmadieniais ir ketvirtadieniais 10:00">
          {(id) => <Input id={id} value={f.scheduleNote} onChange={set('scheduleNote')} maxLength={200} />}
        </Field>
        {save.error && (
          <p role="alert" className="text-sm text-danger-fg">
            {save.error.message}
          </p>
        )}
        <div className="flex items-center gap-3">
          <Button type="submit" loading={save.isPending}>
            Išsaugoti
          </Button>
          {saved && (
            <span role="status" className="text-sm text-brand-dark">
              Išsaugota
            </span>
          )}
        </div>
      </form>
    </Card>
  );
}

function PasswordForm() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [ok, setOk] = useState(false);
  const save = useAction(() => api.post('/auth/password', { current, next }), []);
  return (
    <Card as="div" className="p-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(undefined, {
            onSuccess: () => {
              setOk(true);
              setCurrent('');
              setNext('');
            },
          });
        }}
        className="flex max-w-[640px] flex-col gap-4"
      >
        <h2 className="text-lg font-semibold">Slaptažodis</h2>
        <Field label="Dabartinis slaptažodis">
          {(id) => (
            <Input
              id={id}
              type="password"
              autoComplete="current-password"
              required
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
            />
          )}
        </Field>
        <Field label="Naujas slaptažodis" hint="Bent 8 simboliai">
          {(id) => (
            <Input
              id={id}
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              value={next}
              onChange={(e) => setNext(e.target.value)}
            />
          )}
        </Field>
        {save.error && (
          <p role="alert" className="text-sm text-danger-fg">
            {save.error.message}
          </p>
        )}
        <div className="flex items-center gap-3">
          <Button type="submit" loading={save.isPending}>
            Pakeisti
          </Button>
          {ok && (
            <span role="status" className="text-sm text-brand-dark">
              Slaptažodis pakeistas
            </span>
          )}
        </div>
      </form>
    </Card>
  );
}

export function ClientSettings() {
  const { location } = useLocationCtx();
  return (
    <>
      <PageHeader title="Nustatymai" />
      <LocationForm key={location.id} />
      <PasswordForm />
    </>
  );
}
