import { NavLink, Outlet } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { LayoutGrid, ListOrdered, Building2, Users, CreditCard, Settings, LogOut } from 'lucide-react';
import { Logo } from '../components/Logo';
import { Avatar, cx } from '../components/ui';
import { useLogout, useMe } from '../lib/auth';
import { api } from '../lib/api';
import { initials } from '../lib/format';
import type { AdminDashboard } from '@priduotitara/shared';

export function AdminLayout() {
  const { data: me } = useMe();
  const logout = useLogout();
  // Ženkliukai meniu – tie patys duomenys kaip skydelyje (kešuojami).
  const { data } = useQuery({
    queryKey: ['admin', 'dashboard'],
    queryFn: () => api.get<AdminDashboard>('/admin/dashboard'),
    refetchInterval: 30_000,
  });

  const items = [
    { to: '/admin', label: 'Skydelis', icon: LayoutGrid, end: true },
    { to: '/admin/uzsakymai', label: 'Užsakymai', icon: ListOrdered, badge: data?.kpis.activeCount, badgeTone: 'mint' },
    {
      to: '/admin/klientai',
      label: 'Klientai',
      icon: Building2,
      badge: data ? data.actions.newLeads + data.actions.pendingClients : undefined,
      badgeTone: 'amber',
    },
    { to: '/admin/surinkejai', label: 'Surinkėjai', icon: Users, badge: data?.actions.pendingCollectors, badgeTone: 'amber' },
    { to: '/admin/ismokos', label: 'Išmokos', icon: CreditCard, badge: data?.actions.readyPayouts, badgeTone: 'amber' },
    { to: '/admin/nustatymai', label: 'Nustatymai', icon: Settings },
  ];

  return (
    <div className="flex min-h-screen flex-wrap">
      <nav
        aria-label="Pagrindinis meniu"
        className="flex max-w-full flex-[1_1_240px] flex-col gap-1 bg-forest px-4 py-6 text-forest-text lg:sticky lg:top-0 lg:h-screen lg:max-w-[260px]"
      >
        <div className="px-2 pb-6">
          <Logo dark to="/admin" />
        </div>
        {items.map(({ to, label, icon: Icon, end, badge, badgeTone }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cx(
                'flex items-center gap-3 rounded-[10px] p-3 text-sm no-underline transition-colors',
                isActive ? 'bg-forest-2 font-semibold text-white' : 'text-forest-text hover:bg-forest-2/60',
              )
            }
          >
            <Icon className="size-[18px]" aria-hidden />
            {label}
            {!!badge && (
              <span
                className={cx(
                  'ml-auto rounded-full px-2 py-0.5 text-xs font-bold',
                  badgeTone === 'mint' ? 'bg-mint text-forest' : 'bg-[#F2B84B] text-[#3A2600]',
                )}
              >
                {badge}
              </span>
            )}
          </NavLink>
        ))}
        <div className="mt-auto flex items-center gap-2.5 border-t border-forest-line px-3 pt-4">
          <Avatar text={initials(me?.name ?? '?')} color="bg-mint" />
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-semibold text-white">{me?.name}</span>
            <span className="text-xs text-forest-muted">Administratorius</span>
          </div>
          <button
            type="button"
            onClick={logout}
            aria-label="Atsijungti"
            className="rounded-lg p-2 text-forest-muted hover:bg-forest-2 hover:text-white"
          >
            <LogOut className="size-4" aria-hidden />
          </button>
        </div>
      </nav>
      <main className="flex min-w-0 flex-[999_1_560px] flex-col gap-6 px-5 pt-8 pb-12 sm:px-10">
        <Outlet />
      </main>
    </div>
  );
}
