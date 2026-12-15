import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/space-grotesk/500.css';
import '@fontsource/space-grotesk/600.css';
import '@fontsource/space-grotesk/700.css';
import './index.css';
import { ApiError } from './lib/api';
import { ConfirmProvider } from './components/ConfirmDialog';
import { RequireRole } from './lib/auth';
import { Landing } from './pages/Landing';
import { Login } from './pages/Login';
import { Invite } from './pages/Invite';
import { Register } from './pages/Register';
import { Privacy } from './pages/Privacy';
import { NotFound } from './pages/NotFound';
import { AdminLayout } from './layouts/AdminLayout';
import { ClientLayout } from './layouts/ClientLayout';
import { AdminDashboardPage } from './pages/admin/Dashboard';
import { AdminPickupsPage } from './pages/admin/Pickups';
import { AdminCollectorsPage } from './pages/admin/Collectors';
import { AdminClientsPage } from './pages/admin/Clients';
import { AdminPayoutsPage } from './pages/admin/Payouts';
import { AdminSettingsPage } from './pages/admin/Settings';
import { ClientHome } from './pages/client/Home';
import { ClientPickups } from './pages/client/Pickups';
import { ClientSplit } from './pages/client/Split';
import { ClientSettings } from './pages/client/Settings';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (n, err) => !(err instanceof ApiError && err.status < 500) && n < 2,
      refetchOnWindowFocus: true,
    },
  },
});

// Pasibaigus sesijai – į prisijungimą.
queryClient.getQueryCache().subscribe((e) => {
  const err = e.query.state.error;
  if (err instanceof ApiError && err.status === 401 && e.query.queryKey[0] !== 'me') {
    queryClient.setQueryData(['me'], null);
  }
});

const router = createBrowserRouter([
  { path: '/', element: <Landing /> },
  { path: '/prisijungti', element: <Login /> },
  { path: '/registracija', element: <Register /> },
  { path: '/privatumas', element: <Privacy /> },
  { path: '/iban/:token', element: <Invite /> },
  {
    path: '/admin',
    element: (
      <RequireRole role="admin">
        <AdminLayout />
      </RequireRole>
    ),
    children: [
      { index: true, element: <AdminDashboardPage /> },
      { path: 'uzsakymai', element: <AdminPickupsPage /> },
      { path: 'klientai', element: <AdminClientsPage /> },
      { path: 'surinkejai', element: <AdminCollectorsPage /> },
      { path: 'ismokos', element: <AdminPayoutsPage /> },
      { path: 'nustatymai', element: <AdminSettingsPage /> },
    ],
  },
  {
    path: '/klientas',
    element: (
      <RequireRole role="business">
        <ClientLayout />
      </RequireRole>
    ),
    children: [
      { index: true, element: <ClientHome /> },
      { path: 'paemimai', element: <ClientPickups /> },
      { path: 'pasidalijimas', element: <ClientSplit /> },
      { path: 'nustatymai', element: <ClientSettings /> },
    ],
  },
  { path: '*', element: <NotFound /> },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ConfirmProvider>
        <RouterProvider router={router} />
      </ConfirmProvider>
    </QueryClientProvider>
  </StrictMode>,
);
