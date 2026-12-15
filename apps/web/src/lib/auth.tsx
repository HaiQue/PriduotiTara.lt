import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Navigate, useLocation } from 'react-router';
import type { ReactNode } from 'react';
import type { BusinessStatus, Role } from '@priduotitara/shared';
import { api } from './api';
import { Spinner } from '../components/ui';

export interface Me {
  id: string;
  email: string;
  name: string;
  role: Role;
  businessId: string | null;
  businessStatus: BusinessStatus | null;
}

export function useMe() {
  return useQuery({
    queryKey: ['me'],
    queryFn: () => api.get<{ user: Me | null }>('/auth/me').then((r) => r.user),
    staleTime: 5 * 60_000,
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return async () => {
    await api.post('/auth/logout');
    qc.clear();
    window.location.href = '/prisijungti';
  };
}

export const homeFor = (role: Role) => (role === 'admin' ? '/admin' : '/klientas');

export function RequireRole({ role, children }: { role: Role; children: ReactNode }) {
  const { data: me, isLoading } = useMe();
  const loc = useLocation();
  if (isLoading) return <Spinner />;
  if (!me) return <Navigate to={`/prisijungti?next=${encodeURIComponent(loc.pathname)}`} replace />;
  if (me.role !== role) return <Navigate to={homeFor(me.role)} replace />;
  return <>{children}</>;
}
