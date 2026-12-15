import { forwardRef, useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react';
import { Loader2 } from 'lucide-react';
import type { PickupStatus } from '@priduotitara/shared';
import { PICKUP_STATUS_LABELS } from '../lib/format';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

type Variant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'light' | 'danger';
const variants: Record<Variant, string> = {
  primary: 'bg-brand text-white hover:bg-brand-dark',
  secondary: 'bg-forest text-white hover:bg-forest-2',
  outline: 'border border-line-strong bg-white text-ink hover:bg-surface-2',
  ghost: 'text-muted hover:bg-line-soft hover:text-ink',
  light: 'bg-white text-forest hover:bg-mint-soft',
  danger: 'border border-danger-bg bg-white text-danger-fg hover:bg-danger-bg',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading, className, children, disabled, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-[10px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60',
        size === 'sm' && 'h-9 px-3 text-[13px]',
        size === 'md' && 'h-11 px-[18px] text-sm',
        size === 'lg' && 'h-12 px-6 text-[15px]',
        variants[variant],
        className,
      )}
      {...rest}
    >
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
});

export function Card({
  className,
  children,
  as: Tag = 'section',
  ...rest
}: { className?: string; children: ReactNode; as?: 'section' | 'div' | 'aside' } & Record<string, unknown>) {
  return (
    <Tag className={cx('rounded-[14px] border border-line bg-white', className)} {...rest}>
      {children}
    </Tag>
  );
}

export function CardHeader({ title, action, className }: { title: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cx('flex flex-wrap items-center justify-between gap-3 px-5 py-[18px]', className)}>
      <h2 className="text-lg font-semibold">{title}</h2>
      {action}
    </div>
  );
}

type Tone = 'success' | 'warn' | 'info' | 'neutral' | 'danger';
const tones: Record<Tone, string> = {
  success: 'bg-mint-soft text-brand-dark',
  warn: 'bg-warn-bg text-warn-fg',
  info: 'bg-info-bg text-info-fg',
  neutral: 'bg-line-soft text-body',
  danger: 'bg-danger-bg text-danger-fg',
};

export function Badge({ tone = 'neutral', className, children }: { tone?: Tone; className?: string; children: ReactNode }) {
  return (
    <span className={cx('inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold', tones[tone], className)}>
      {children}
    </span>
  );
}

const statusTone: Record<PickupStatus, Tone> = {
  pending: 'warn',
  assigned: 'info',
  en_route: 'info',
  picked_up: 'info',
  delivered: 'success',
  cancelled: 'neutral',
};
export function StatusBadge({ status }: { status: PickupStatus }) {
  return <Badge tone={statusTone[status]}>{PICKUP_STATUS_LABELS[status]}</Badge>;
}

export function Field({
  label,
  error,
  hint,
  children,
  id,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: (id: string) => ReactNode;
  id?: string;
}) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={fid} className="text-[13px] font-semibold">
        {label}
      </label>
      {children(fid)}
      {hint && !error && <span className="text-xs text-muted">{hint}</span>}
      {error && (
        <span role="alert" className="text-xs font-medium text-danger-fg">
          {error}
        </span>
      )}
    </div>
  );
}

const inputCls =
  'h-11 w-full rounded-[10px] border border-line-strong bg-white px-3 text-sm text-ink placeholder:text-muted/70 focus:border-brand focus:outline-none';
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...rest }, ref) {
  return <input ref={ref} className={cx(inputCls, className)} {...rest} />;
});
export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cx(inputCls, className)} {...rest}>
      {children}
    </select>
  );
}

export function Spinner({ label = 'Kraunama…' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-2 py-16 text-sm text-muted">
      <Loader2 className="size-5 animate-spin" aria-hidden /> {label}
    </div>
  );
}

export function ErrorBox({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const msg = error instanceof Error ? error.message : 'Įvyko klaida';
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger-bg bg-white p-4 text-sm text-danger-fg"
    >
      <span>{msg}</span>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          Bandyti dar kartą
        </Button>
      )}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="px-5 py-10 text-center text-sm text-muted">{children}</div>;
}

export function Avatar({ text, className, color = 'bg-forest-text' }: { text: string; className?: string; color?: string }) {
  return (
    <span
      aria-hidden
      className={cx('flex size-9 shrink-0 items-center justify-center rounded-full text-[13px] font-bold text-ink', color, className)}
    >
      {text}
    </span>
  );
}

export function Stat({
  label,
  value,
  sub,
  tone = 'plain',
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  tone?: 'plain' | 'warn' | 'success';
}) {
  return (
    <div
      className={cx(
        'flex flex-col gap-2 rounded-[14px] border p-5',
        tone === 'plain' && 'border-line bg-white',
        tone === 'warn' && 'border-warn-line bg-[#fff8e8]',
        tone === 'success' && 'border-mint-line bg-mint-soft',
      )}
    >
      <span
        className={cx(
          'text-[13px] font-medium',
          tone === 'warn' ? 'font-semibold text-warn-fg' : tone === 'success' ? 'font-semibold text-brand-dark' : 'text-muted',
        )}
      >
        {label}
      </span>
      <span className={cx('tabular font-display text-[30px] leading-tight font-bold', tone === 'success' && 'text-brand-dark')}>
        {value}
      </span>
      {sub && <span className={cx('text-[13px]', tone === 'warn' ? 'text-warn-fg' : 'text-muted')}>{sub}</span>}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  actions,
  children,
}: {
  eyebrow?: ReactNode;
  title: string;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="mb-1 text-sm text-muted">{eyebrow}</p>}
        <h1 className="text-[32px] leading-tight font-bold tracking-tight">{title}</h1>
        {children}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
    </header>
  );
}

/** Lentelės stiliai, atitinkantys dizainą. */
export const table = {
  wrap: 'overflow-x-auto',
  table: 'w-full border-separate border-spacing-0 text-sm',
  th: 'border-b border-line bg-surface-2 px-4 py-2.5 text-left text-xs font-semibold text-muted',
  td: 'border-b border-line-soft px-4 py-3.5 align-middle',
};
