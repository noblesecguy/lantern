import { MEMO_MAX_BYTES } from '../config';

/** `GAG5VOLH…VZMO` for display, with the full value kept in a title attribute. */
export function shortenAddress(address: string, lead = 4, tail = 4): string {
  if (!address) return '';
  if (address.length <= lead + tail + 1) return address;
  return `${address.slice(0, lead)}…${address.slice(-tail)}`;
}

export function shortenHash(hash: string, lead = 8): string {
  if (!hash) return '';
  return hash.length <= lead ? hash : `${hash.slice(0, lead)}…`;
}

/** Trims Horizon's fixed 7-decimal amounts: `5.0000000` → `5`. */
export function trimAmount(amount: string | null | undefined): string {
  if (!amount) return '0';
  if (!amount.includes('.')) return amount;
  return amount.replace(/\.?0+$/, '') || '0';
}

/** Adds thousands separators while preserving the decimal part exactly. */
export function formatXlm(amount: string | number): string {
  const text = trimAmount(String(amount));
  const [whole, fraction] = text.split('.');
  const grouped = Number(whole).toLocaleString('en-US');
  return fraction ? `${grouped}.${fraction}` : grouped;
}

/** Sums decimal XLM strings without going through floating point. */
export function sumAmounts(amounts: string[]): string {
  const total = amounts.reduce((acc, amount) => {
    const [whole = '0', fraction = ''] = trimAmount(amount).split('.');
    const stroops = BigInt(whole) * 10_000_000n + BigInt(fraction.padEnd(7, '0') || '0');
    return acc + stroops;
  }, 0n);

  const whole = total / 10_000_000n;
  const fraction = (total % 10_000_000n).toString().padStart(7, '0').replace(/0+$/, '');
  return fraction ? `${whole}.${fraction}` : String(whole);
}

/** ISO timestamp → `24 Aug 2026, 14:22 UTC`. */
export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  const day = date.getUTCDate();
  const month = date.toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' });
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${day} ${month} ${date.getUTCFullYear()}, ${pad(date.getUTCHours())}:${pad(
    date.getUTCMinutes(),
  )} UTC`;
}

export function relativeTime(iso: string, now: number = Date.now()): string {
  const timestamp = new Date(iso).getTime();
  if (Number.isNaN(timestamp)) return '';
  const seconds = Math.max(0, Math.round((now - timestamp) / 1000));
  if (seconds < 60) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? 'yesterday' : `${days}d ago`;
}

/**
 * Memos are limited by *bytes*, not characters, so an emoji or accented letter
 * costs more than one. Measuring in UTF-8 is what keeps a message that looks
 * short from being rejected at submission.
 */
export function memoByteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

export function memoFits(text: string): boolean {
  return memoByteLength(text.trim()) <= MEMO_MAX_BYTES;
}
