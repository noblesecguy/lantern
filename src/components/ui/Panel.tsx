import type { ReactNode } from 'react';

interface Props {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}

/**
 * A hairline-bordered card on paper.
 *
 * Deliberately flat — no shadow, no fill — so the page reads like a printed
 * sheet rather than a stack of floating widgets.
 */
export default function Panel({ title, action, children, className = '' }: Props) {
  return (
    <section
      className={`rounded-2xl border border-paper-300 bg-paper-50 p-5 sm:p-6 ${className}`}
    >
      {title || action ? (
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
          {title ? (
            <h2 className="font-display text-lg text-ink-900">{title}</h2>
          ) : (
            <span />
          )}
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}
