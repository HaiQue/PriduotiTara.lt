import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { Logo } from '../components/Logo';
import { Button, Field, Input } from '../components/ui';
import { api } from '../lib/api';
import { homeFor, useMe, type Me } from '../lib/auth';

export function Login() {
  const { data: me } = useMe();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const next = params.get('next');
  const target = (role: Me['role']) => (next && next.startsWith(homeFor(role)) ? next : homeFor(role));
  if (me) return <Navigate to={target(me.role)} replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const { user } = await api.post<{ user: Me }>('/auth/login', { email, password });
      qc.setQueryData(['me'], user);
      navigate(target(user.role), { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Klaida');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 bg-forest px-5 py-12">
      <Logo dark />
      <form onSubmit={submit} className="flex w-full max-w-[400px] flex-col gap-4 rounded-[20px] bg-white p-8">
        <h1 className="text-2xl font-bold">Prisijungimas</h1>
        <Field label="El. paštas">
          {(id) => <Input id={id} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />}
        </Field>
        <Field label="Slaptažodis">
          {(id) => (
            <Input
              id={id}
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          )}
        </Field>
        {error && (
          <p role="alert" className="text-sm text-danger-fg">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" loading={loading}>
          Prisijungti
        </Button>
        <p className="text-[13px] text-muted">
          Paskyros dar neturite? <Link to="/registracija">Užsiregistruokite</Link>.
        </p>
        <p className="text-[13px] text-muted">
          Pamiršote slaptažodį? Parašykite <a href="mailto:info@priduotitara.lt">info@priduotitara.lt</a> – atsiųsime naują.
        </p>
      </form>
    </div>
  );
}
