import { Link, Navigate, useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { BUSINESS_TYPES } from '@priduotitara/shared';
import { Logo } from '../components/Logo';
import { Button, Field, Input, Select } from '../components/ui';
import { api } from '../lib/api';
import { homeFor, useMe, type Me } from '../lib/auth';
import { useApiForm } from '../lib/form';

export function Register() {
  const { data: me } = useMe();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { form, set, toggle, errors, state, submit, formError } = useApiForm({
    company: '',
    businessType: BUSINESS_TYPES[0] as string,
    address: '',
    contactName: '',
    phone: '',
    email: '',
    password: '',
    acceptTerms: false,
  });
  if (me) return <Navigate to={homeFor(me.role)} replace />;

  const onSubmit = submit(async (f) => {
    const { user } = await api.post<{ user: Me }>('/auth/register', f);
    qc.setQueryData(['me'], user);
    navigate('/klientas', { replace: true });
  });

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 bg-forest px-5 py-12">
      <Logo dark />
      <form onSubmit={onSubmit} noValidate className="flex w-full max-w-[560px] flex-col gap-4 rounded-[20px] bg-white p-6 sm:p-8">
        <div>
          <h1 className="text-2xl font-bold">Registracija verslui</h1>
          <p className="mt-1 text-sm text-muted">
            Restoranams, barams, kavinėms ir biurams. Paskyrą patvirtinsime per 1 darbo dieną – tada galėsite kviesti surinkėją.
          </p>
        </div>
        <Field label="Įmonės / vietos pavadinimas" error={errors.company}>
          {(id) => <Input id={id} required value={form.company} onChange={set('company')} placeholder="pvz. Baras „Kiemas“" />}
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_2fr]">
          <Field label="Tipas" error={errors.businessType}>
            {(id) => (
              <Select id={id} value={form.businessType} onChange={set('businessType')}>
                {BUSINESS_TYPES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Paėmimo adresas" error={errors.address}>
            {(id) => (
              <Input
                id={id}
                required
                value={form.address}
                onChange={set('address')}
                placeholder="Gatvė, namas, miestas"
                autoComplete="street-address"
              />
            )}
          </Field>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Jūsų vardas" error={errors.contactName}>
            {(id) => <Input id={id} required value={form.contactName} onChange={set('contactName')} autoComplete="name" />}
          </Field>
          <Field label="Telefonas" error={errors.phone}>
            {(id) => <Input id={id} type="tel" required value={form.phone} onChange={set('phone')} placeholder="+370" autoComplete="tel" />}
          </Field>
        </div>
        <Field label="El. paštas" error={errors.email}>
          {(id) => (
            <Input
              id={id}
              type="email"
              required
              value={form.email}
              onChange={set('email')}
              placeholder="vardas@imone.lt"
              autoComplete="email"
            />
          )}
        </Field>
        <Field label="Slaptažodis" error={errors.password} hint="Bent 8 simboliai">
          {(id) => (
            <Input
              id={id}
              type="password"
              required
              minLength={8}
              value={form.password}
              onChange={set('password')}
              autoComplete="new-password"
            />
          )}
        </Field>
        <div className="flex flex-col gap-1">
          <label className="flex items-start gap-2.5 text-sm">
            <input type="checkbox" checked={form.acceptTerms} onChange={toggle('acceptTerms')} className="mt-0.5 size-4 accent-brand" />
            <span>
              Sutinku su{' '}
              <Link to="/privatumas" target="_blank">
                privatumo politika ir sąlygomis
              </Link>
            </span>
          </label>
          {errors.acceptTerms && (
            <span role="alert" className="text-xs font-medium text-danger-fg">
              {errors.acceptTerms}
            </span>
          )}
        </div>
        {formError && (
          <p role="alert" className="text-sm text-danger-fg">
            {formError}
          </p>
        )}
        <Button type="submit" size="lg" loading={state === 'sending'}>
          Sukurti paskyrą
        </Button>
        <p className="text-[13px] text-muted">
          Jau turite paskyrą? <Link to="/prisijungti">Prisijunkite</Link>.
        </p>
      </form>
    </div>
  );
}
