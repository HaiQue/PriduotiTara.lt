/** API atsakymų tipai – bendras kontraktas tarp serverio ir naršyklės. Datos JSON'e yra ISO eilutės. */
import type { BusinessStatus, PickupStatus } from './types';

export interface Location {
  id: string;
  businessId: string;
  name: string;
  address: string;
  pickupNote: string;
  scheduleNote: string;
  splitMode: 'equal' | 'custom';
}

export interface AdminPickup {
  id: string;
  number: number;
  status: PickupStatus;
  bags: string;
  window: string;
  scheduledAt: string | null;
  note: string;
  createdAt: string;
  deliveredAt: string | null;
  units: number | null;
  depositCents: number | null;
  receiptNo: string | null;
  collectorId: string | null;
  collectorName: string | null;
  locationId: string;
  locationName: string;
  address: string;
  pickupNote: string;
  businessName: string;
  businessType: string;
}

export interface Collector {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  area: string;
  status: 'pending' | 'active' | 'inactive';
  online: boolean;
  ibanMasked: string | null;
  month: { n: number; units: number };
}

export interface AdminDashboard {
  period: string;
  kpis: {
    todayPickups: number;
    activeCount: number;
    deliveredToday: number;
    collectorsOnline: number;
    collectorsTotal: number;
    collectorsFree: number;
    monthUnits: number;
    monthDepositCents: number;
    readyPayoutCents: number;
    readyPayoutClients: number;
  };
  active: AdminPickup[];
  doneToday: AdminPickup[];
  actions: { newLeads: number; pendingClients: number; readyPayouts: number; pendingCollectors: number };
  collectors: {
    id: string;
    name: string;
    area: string;
    online: boolean;
    busy: boolean;
    jobNumber: number | null;
    jobStatus: PickupStatus | null;
  }[];
}

export type GroupStatus = 'paid' | 'exported' | 'ready' | 'waiting_client';

export interface ClientPayoutGroup {
  locationId: string;
  businessName: string;
  locationName: string;
  units: number;
  depositCents: number;
  pickupCount: number;
  collectorCents: number;
  clientCents: number;
  outstandingCents: number;
  confirmed: boolean;
  status: GroupStatus;
  problem: string | null;
  preview: { recipientId: string; name: string; role: string; ibanMasked: string | null; hasIban: boolean; pct: number; cents: number }[];
  payouts: {
    id: string;
    name: string;
    ibanMasked: string;
    pct: number | null;
    amountCents: number;
    status: 'pending' | 'paid';
    paidAt: string | null;
  }[];
}

export interface CollectorPayoutGroup {
  collectorId: string;
  name: string;
  ibanMasked: string | null;
  units: number;
  pickupCount: number;
  earnedCents: number;
  outstandingCents: number;
  status: GroupStatus;
  problem: string | null;
  payouts: { id: string; amountCents: number; status: 'pending' | 'paid'; paidAt: string | null }[];
}

export interface AdminPayouts {
  period: string;
  debtorConfigured: boolean;
  clients: ClientPayoutGroup[];
  collectors: CollectorPayoutGroup[];
  summary: { readyCents: number; waitingCents: number; exportedCents: number; paidCents: number };
}

export interface Lead {
  id: string;
  company: string;
  contact: string;
  phone: string;
  email: string;
  businessType: string;
  volume: string;
  address: string;
  status: 'new' | 'approved' | 'rejected';
  createdAt: string;
}

export interface AdminClient {
  id: string;
  name: string;
  type: string;
  phone: string;
  status: BusinessStatus;
  createdAt: string;
  users: { email: string; name: string }[];
  locations: { id: string; name: string; address: string; monthPickups: number; monthUnits: number }[];
}

export interface ClientOverview {
  location: Location;
  period: string;
  active: {
    id: string;
    number: number;
    status: PickupStatus;
    bags: string;
    window: string;
    scheduledAt: string | null;
    createdAt: string;
    assignedAt: string | null;
    pickedUpAt: string | null;
    collectorName: string | null;
  }[];
  month: { units: number; depositCents: number; pickupCount: number; clientCents: number };
  recipients: string[];
  recent: {
    id: string;
    number: number;
    deliveredAt: string;
    units: number;
    depositCents: number;
    collectorName: string | null;
    clientCents: number;
  }[];
}

export interface ClientPickup {
  id: string;
  number: number;
  status: PickupStatus;
  bags: string;
  createdAt: string;
  deliveredAt: string | null;
  units: number | null;
  depositCents: number | null;
  receiptNo: string | null;
  collectorName: string | null;
  clientCents: number;
}

export interface SplitRecipient {
  id: string;
  name: string;
  role: string;
  email: string | null;
  ibanMasked: string | null;
  invitePending: boolean;
  inviteToken: string | null;
  pct: number;
  previewPct: number;
  previewCents: number;
}

export interface SplitState {
  period: string;
  splitMode: 'equal' | 'custom';
  totals: { units: number; depositCents: number; pickupCount: number; collectorCents: number; clientCents: number };
  recipients: SplitRecipient[];
  problem: string | null;
  confirmed: boolean;
  confirmedAt: string | null;
  history: { period: string; cents: number; count: number; paid: boolean }[];
}
