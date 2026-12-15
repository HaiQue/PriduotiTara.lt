export const ROLES = ['admin', 'business', 'collector'] as const;
export type Role = (typeof ROLES)[number];

export const PICKUP_STATUSES = ['pending', 'assigned', 'en_route', 'picked_up', 'delivered', 'cancelled'] as const;
export type PickupStatus = (typeof PICKUP_STATUSES)[number];

export const PICKUP_STATUS_LABELS: Record<PickupStatus, string> = {
  pending: 'Ieškoma surinkėjo',
  assigned: 'Surinkėjas priskirtas',
  en_route: 'Surinkėjas pakeliui',
  picked_up: 'Vežama į taromatą',
  delivered: 'Priduota',
  cancelled: 'Atšaukta',
};

export const ACTIVE_PICKUP_STATUSES: PickupStatus[] = ['pending', 'assigned', 'en_route', 'picked_up'];

export const BAG_OPTIONS = ['1-3', '4-6', '7-10', '10+'] as const;
export type BagOption = (typeof BAG_OPTIONS)[number];

export const WINDOW_OPTIONS = ['asap', 'today_evening', 'scheduled'] as const;
export type PickupWindow = (typeof WINDOW_OPTIONS)[number];

export const BUSINESS_TYPES = ['Restoranas', 'Baras', 'Kavinė', 'Biuras', 'Viešbutis', 'Kita'] as const;
export const VOLUME_OPTIONS = ['Iki 5 maišų', '5–15 maišų', 'Daugiau nei 15', 'Nežinau'] as const;

export type PayoutStatus = 'pending' | 'paid';

/** Laikotarpis – kalendorinis mėnuo formatu YYYY-MM. */
export function periodOf(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

const MONTHS = [
  'sausis',
  'vasaris',
  'kovas',
  'balandis',
  'gegužė',
  'birželis',
  'liepa',
  'rugpjūtis',
  'rugsėjis',
  'spalis',
  'lapkritis',
  'gruodis',
];
export function periodLabel(period: string): string {
  const [y, m] = period.split('-').map(Number);
  return `${y} m. ${MONTHS[(m ?? 1) - 1]}`;
}

export const BUSINESS_STATUSES = ['pending', 'active'] as const;
export type BusinessStatus = (typeof BUSINESS_STATUSES)[number];
