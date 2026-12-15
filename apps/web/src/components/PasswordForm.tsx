import { useState } from 'react';
import { api } from '../lib/api';
import { useAction } from '../lib/mutations';
import { Button, Card, Field, Input } from './ui';

export function PasswordForm() {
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
