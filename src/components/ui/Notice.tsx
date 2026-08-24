import type { ReactNode } from 'react';

type Tone = 'info' | 'success' | 'warning' | 'error';

const TONES: Record<Tone, string> = {
  info: 'border-paper-300 bg-paper-100 text-ink-700',
  success: 'border-moss-600/30 bg-moss-100 text-moss-700',
  warning: 'border-clay-500/30 bg-clay-100 text-clay-700',
  error: 'border-rust-600/30 bg-rust-100 text-rust-700',
};

interface Props {
  tone?: Tone;
  title?: string;
  children?: ReactNode;
  role?: 'alert' | 'status';
}

export default function Notice({ tone = 'info', title, children, role }: Props) {
  return (
    <div
      role={role ?? (tone === 'error' ? 'alert' : undefined)}
      className={`rounded-xl border px-4 py-3 text-sm ${TONES[tone]}`}
    >
      {title ? <p className="font-medium">{title}</p> : null}
      {children ? (
        <div className={`text-xs leading-relaxed ${title ? 'mt-1' : ''}`}>{children}</div>
      ) : null}
    </div>
  );
}

export function Loading({ message }: { message: string }) {
  return (
    <p role="status" aria-live="polite" className="text-sm text-ink-500 animate-soft-pulse">
      {message}
    </p>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-xl border border-dashed border-paper-400 px-4 py-8 text-center text-sm text-ink-500">
      {children}
    </p>
  );
}
