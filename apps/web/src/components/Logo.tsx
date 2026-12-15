import { Link } from 'react-router';
import { cx } from './ui';

export function Logo({ dark = false, to = '/' }: { dark?: boolean; to?: string }) {
  return (
    <Link to={to} className="flex items-center gap-2.5 no-underline" aria-label="PriduotiTara – pradžia">
      <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden>
        <rect width="28" height="28" rx="8" fill={dark ? '#2FBF85' : '#0B7A53'} />
        <path
          d="M11 7h6l-1 3v11a2 2 0 0 1-2 2h0a2 2 0 0 1-2-2V10z"
          fill="none"
          stroke={dark ? '#0F2A22' : '#fff'}
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
      <span className={cx('font-display text-lg font-bold', dark ? 'text-white' : 'text-ink')}>PriduotiTara</span>
    </Link>
  );
}
