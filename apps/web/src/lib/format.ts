export { formatEur, formatNumber, PICKUP_STATUS_LABELS, periodLabel } from '@priduotitara/shared';

const dt = new Intl.DateTimeFormat('lt-LT', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
const time = new Intl.DateTimeFormat('lt-LT', { hour: '2-digit', minute: '2-digit' });
const day = new Intl.DateTimeFormat('lt-LT', { weekday: 'long', month: 'long', day: 'numeric' });

export const formatDateTime = (d: string | Date | null | undefined) => (d ? dt.format(new Date(d)) : '—');
export const formatTime = (d: string | Date | null | undefined) => (d ? time.format(new Date(d)) : '—');
export const formatToday = () => {
  const s = day.format(new Date());
  return s.charAt(0).toUpperCase() + s.slice(1);
};

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

export const BAG_LABELS: Record<string, string> = { '1-3': '1–3 maišai', '4-6': '4–6 maišai', '7-10': '7–10 maišų', '10+': '10+ maišų' };
export const WINDOW_LABELS: Record<string, string> = {
  asap: 'Kuo greičiau',
  today_evening: 'Šiandien 16–18 val.',
  scheduled: 'Suplanuota',
};
