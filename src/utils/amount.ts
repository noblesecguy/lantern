export interface ParsedAmount {
  valid: boolean;
  value: number;
  /** Normalised decimal string suitable for the SDK. */
  amount: string;
  reason?: string;
}

/**
 * Parses a user-entered XLM amount.
 *
 * Stellar carries at most 7 decimal places; anything finer is rejected here
 * rather than silently truncated on the way to the network, which would send a
 * different amount than the one displayed.
 */
export function parseAmount(input: string): ParsedAmount {
  const trimmed = input.trim().replace(/,/g, '');
  const invalid = (reason: string): ParsedAmount => ({
    valid: false,
    value: 0,
    amount: '0',
    reason,
  });

  if (trimmed.length === 0) return invalid('Enter an amount.');
  if (!/^\d*\.?\d*$/.test(trimmed) || trimmed === '.') {
    return invalid('Enter a valid number.');
  }

  const [, fraction = ''] = trimmed.split('.');
  if (fraction.length > 7) {
    return invalid('Stellar supports at most 7 decimal places.');
  }

  const value = Number(trimmed);
  if (!Number.isFinite(value) || value <= 0) {
    return invalid('Enter an amount greater than zero.');
  }

  return { valid: true, value, amount: String(value) };
}
