import { createContext, useContext, useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { LogOut } from 'lucide-react';
import { Logo } from '../components/Logo';
import { Avatar, Spinner, cx, ErrorBox } from '../components/ui';
import { useLogout, useMe } from '../lib/auth';
import { api } from '../lib/api';
import { initials } from '../lib/format';
import type { Location } from '@priduotitara/shared';

const LocationCtx = createContext<{ location: Location; locations: Location[] } | null>(null);
export const useLocationCtx = () => {
  const v = useContext(LocationCtx);
  if (!v) throw new Error('useLocationCtx be ClientLayout');
  return v;
};

const STORAGE_KEY = 'pt.location';

export function ClientLayout() {
  const { data: me } = useMe();
  const logout = useLogout();
  const q = useQuery({
    queryKey: ['business', 'locations'],
    queryFn: () => api.get<{ locations: Location[] }>('/business/locations').then((r) => r.locations),
  });
  const [selected, setSelected] = useState<string | null>(() => localStorage.getItem(STORAGE_KEY));
  useEffect(() => {
    if (selected) localStorage.setItem(STORAGE_KEY, selected);
  }, [selected]);

  const locations = q.data ?? [];
  const location = locations.find((l) => l.id === selected) ?? locations[0];
  const business = me?.name;

  const nav = [
    { to: '/klientas', label: 'Apžvalga', end: true },
    { to: '/klientas/paemimai', label: 'Paėmimai' },
    { to: '/klientas/pasidalijimas', label: 'Pasidalijimas' },
    { to: '/klientas/nustatymai', label: 'Nustatymai' },
  ];

  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex min-h-[68px] max-w-[1240px] flex-wrap items-center gap-x-6 gap-y-2 px-5 py-2 sm:px-8">
          <Logo to="/klientas" />
          {locations.length > 1 ? (
            <label className="flex items-center gap-2 text-sm">
              <span className="sr-only">Padalinys</span>
              <select
                value={location?.id}
                onChange={(e) => setSelected(e.target.value)}
                className="h-10 rounded-[10px] border border-line bg-surface-2 px-3 font-semibold"
              >
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </label>
          ) : location ? (
            <span className="flex h-10 items-center rounded-[10px] border border-line bg-surface-2 px-3 text-sm">
              <span className="font-semibold">{location.name}</span>
            </span>
          ) : null}
          <nav
            aria-label="Kliento meniu"
            className="order-last -mx-1 flex w-full gap-1 overflow-x-auto px-1 pb-1 md:order-none md:w-auto md:flex-1 md:pb-0"
          >
            {nav.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                className={({ isActive }) =>
                  cx(
                    'shrink-0 rounded-lg px-3.5 py-2.5 text-sm whitespace-nowrap no-underline',
                    isActive ? 'bg-mint-soft font-semibold text-brand-dark' : 'text-body hover:bg-line-soft',
                  )
                }
              >
                {n.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2.5 md:ml-0">
            <Avatar text={initials(business ?? '?')} />
            <span className="hidden text-sm font-semibold sm:inline">{business}</span>
            <button
              type="button"
              onClick={logout}
              aria-label="Atsijungti"
              className="rounded-lg p-2 text-muted hover:bg-line-soft hover:text-ink"
            >
              <LogOut className="size-4" aria-hidden />
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto flex max-w-[1240px] flex-col gap-6 px-5 pt-8 pb-12 sm:px-8">
        {q.isLoading ? (
          <Spinner />
        ) : q.error ? (
          <ErrorBox error={q.error} onRetry={() => q.refetch()} />
        ) : location ? (
          <LocationCtx.Provider value={{ location, locations }}>
            {me?.businessStatus === 'pending' && (
              <div role="status" className="rounded-[14px] border border-warn-line bg-warn-bg px-5 py-4 text-sm text-warn-fg">
                <strong>Paskyra laukia patvirtinimo.</strong> Susisieksime per 1 darbo dieną ir suderinsime pirmą paėmimą. Tuo metu galite
                susivesti gavėjus ir jų IBAN – užsakyti paėmimą bus galima po patvirtinimo.
              </div>
            )}
            <Outlet />
          </LocationCtx.Provider>
        ) : (
          <ErrorBox error={new Error('Jūsų paskyrai dar nepriskirtas padalinys. Susisiekite su PriduotiTara.')} />
        )}
      </main>
    </div>
  );
}
