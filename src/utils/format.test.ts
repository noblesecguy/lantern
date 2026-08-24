import { describe, expect, it } from 'vitest';
import {
  formatXlm,
  memoByteLength,
  memoFits,
  relativeTime,
  shortenAddress,
  shortenHash,
  sumAmounts,
  trimAmount,
} from './format';

const ADDRESS = 'GAG5VOLHAUVOXJTUFTUZGF3HGFQPRB6JEVFOOVAVDGM57FSMBSZXVZMO';

describe('trimAmount', () => {
  it("strips Horizon's fixed seven decimals", () => {
    expect(trimAmount('5.0000000')).toBe('5');
    expect(trimAmount('1.5000000')).toBe('1.5');
    expect(trimAmount('0.0000001')).toBe('0.0000001');
  });

  it('handles absent values', () => {
    expect(trimAmount(null)).toBe('0');
    expect(trimAmount(undefined)).toBe('0');
    expect(trimAmount('')).toBe('0');
  });
});

describe('formatXlm', () => {
  it('groups thousands but leaves the fraction untouched', () => {
    expect(formatXlm('1234567.5000000')).toBe('1,234,567.5');
    expect(formatXlm('999')).toBe('999');
  });
});

describe('sumAmounts', () => {
  it('adds decimal strings exactly', () => {
    expect(sumAmounts(['1.5', '2.25', '0.25'])).toBe('4');
  });

  it('sums an empty list to zero', () => {
    expect(sumAmounts([])).toBe('0');
  });

  it('avoids the floating point error a naive sum would produce', () => {
    // 0.1 + 0.2 === 0.30000000000000004 in float arithmetic.
    expect(sumAmounts(['0.1', '0.2'])).toBe('0.3');
  });

  it('stays exact across many small tips', () => {
    expect(sumAmounts(Array.from({ length: 10 }, () => '0.1'))).toBe('1');
  });

  it('handles amounts beyond what a float holds precisely', () => {
    expect(sumAmounts(['9007199254740993', '1'])).toBe('9007199254740994');
  });
});

describe('shortenAddress', () => {
  it('abbreviates around an ellipsis', () => {
    expect(shortenAddress(ADDRESS, 4, 4)).toBe('GAG5…VZMO');
  });

  it('leaves short values alone', () => {
    expect(shortenAddress('GABC', 4, 4)).toBe('GABC');
    expect(shortenAddress('')).toBe('');
  });
});

describe('shortenHash', () => {
  it('keeps a readable prefix', () => {
    expect(shortenHash('a'.repeat(64), 8)).toBe('aaaaaaaa…');
  });
});

describe('memo length', () => {
  it('measures bytes rather than characters', () => {
    // A four-character string that costs sixteen bytes in UTF-8 — counting
    // characters would wrongly accept a memo the network rejects.
    expect(memoByteLength('🎉🎉🎉🎉')).toBe(16);
    expect(memoByteLength('abcd')).toBe(4);
  });

  it('accepts a memo at the 28-byte limit and rejects one past it', () => {
    expect(memoFits('a'.repeat(28))).toBe(true);
    expect(memoFits('a'.repeat(29))).toBe(false);
    // Seven emoji are 28 bytes; eight are 32.
    expect(memoFits('🎉'.repeat(7))).toBe(true);
    expect(memoFits('🎉'.repeat(8))).toBe(false);
  });

  it('ignores surrounding whitespace when measuring', () => {
    expect(memoFits(`  ${'a'.repeat(28)}  `)).toBe(true);
  });
});

describe('relativeTime', () => {
  const now = new Date('2026-08-24T12:00:00Z').getTime();

  it('scales the unit with elapsed time', () => {
    expect(relativeTime('2026-08-24T11:59:30Z', now)).toBe('just now');
    expect(relativeTime('2026-08-24T11:30:00Z', now)).toBe('30m ago');
    expect(relativeTime('2026-08-24T06:00:00Z', now)).toBe('6h ago');
    expect(relativeTime('2026-08-23T12:00:00Z', now)).toBe('yesterday');
    expect(relativeTime('2026-08-21T12:00:00Z', now)).toBe('3d ago');
  });

  it('returns empty for an unparseable timestamp', () => {
    expect(relativeTime('not-a-date', now)).toBe('');
  });
});
