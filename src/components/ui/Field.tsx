import type { InputHTMLAttributes, ReactNode } from 'react';

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: ReactNode;
}

export default function Field({
  label,
  error,
  hint,
  id,
  className = '',
  ...rest
}: Props) {
  const fieldId = id ?? `field-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

  return (
    <div>
      <label htmlFor={fieldId} className="text-xs font-medium text-ink-500">
        {label}
      </label>
      <input
        {...rest}
        id={fieldId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${fieldId}-error` : undefined}
        className={`mt-1.5 w-full rounded-xl border bg-paper-100 px-3.5 py-2.5 text-sm text-ink-900 outline-none transition placeholder:text-ink-400 focus:border-ink-900 focus:bg-paper-50 disabled:opacity-50 ${
          error ? 'border-rust-600' : 'border-paper-300'
        } ${className}`}
      />
      {error ? (
        <p id={`${fieldId}-error`} className="mt-1.5 text-xs text-rust-700">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-ink-500">{hint}</p>
      ) : null}
    </div>
  );
}
