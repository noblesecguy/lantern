import { useState } from 'react';

interface Props {
  value: string;
  label?: string;
  className?: string;
}

/** Copies a full address, hash or share link that the UI shows abbreviated. */
export default function CopyLink({ value, label = 'Copy', className = '' }: Props) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard access can be blocked; the value stays selectable by hand.
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      title={value}
      aria-label={`${label}: ${value}`}
      className={`rounded-full px-2 py-0.5 text-xs text-ink-500 transition hover:bg-paper-200 hover:text-ink-900 ${className}`}
    >
      {copied ? 'Copied' : label}
    </button>
  );
}
