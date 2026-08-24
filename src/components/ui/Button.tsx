import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Variant = 'primary' | 'outline' | 'quiet' | 'danger';
type Size = 'sm' | 'md' | 'lg';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  children: ReactNode;
}

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-ink-900 text-paper-50 hover:bg-ink-700',
  outline: 'border border-paper-400 text-ink-900 hover:border-ink-900 hover:bg-paper-200',
  quiet: 'text-ink-500 hover:text-ink-900 hover:bg-paper-200',
  danger: 'border border-rust-600/40 text-rust-700 hover:bg-rust-100',
};

const SIZES: Record<Size, string> = {
  // Every size clears a 36px touch target so the page stays usable on a phone.
  sm: 'px-3 py-2 text-xs',
  md: 'px-4 py-2.5 text-sm',
  lg: 'px-5 py-3 text-base',
};

export default function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  children,
  className = '',
  ...rest
}: Props) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`rounded-full font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
    >
      {loading ? 'Working…' : children}
    </button>
  );
}
