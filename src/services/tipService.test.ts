import { describe, expect, it } from 'vitest';
import { NetworkError, TransactionFailedError } from '@stellar/stellar-sdk';
import { mapTipError, resolveDestination } from './tipService';
import { parseAmount } from '../utils/amount';
import {
  minimumBalanceFor,
  spendableFrom,
  toStellarAmount,
} from './horizonService';
import { tipError } from '../types';

const JAR = 'GAG5VOLHAUVOXJTUFTUZGF3HGFQPRB6JEVFOOVAVDGM57FSMBSZXVZMO';

/**
 * Stand-ins for the account-existence check.
 *
 * Plain functions rather than `vi.fn()` mocks: Vitest surfaces an error thrown
 * from a mock implementation as a separate unhandled failure even when the code
 * under test catches it, which would fail the network case for the wrong
 * reason. `resolveDestination` takes the checker as an argument so this stays
 * simple.
 */
const found = async () => true;
const missing = async () => false;
const unreachable = async () => {
  throw new Error('horizon unreachable');
};

/* ------------------------------------------------------------------ *
 * Amounts
 * ------------------------------------------------------------------ */

describe('parseAmount', () => {
  it('accepts whole and fractional tips', () => {
    expect(parseAmount('5')).toMatchObject({ valid: true, value: 5, amount: '5' });
    expect(parseAmount('0.5')).toMatchObject({ valid: true, value: 0.5 });
    expect(parseAmount('0.0000001').valid).toBe(true);
  });

  it('rejects more precision than Stellar carries', () => {
    // Truncating would send a different amount than the one displayed.
    const result = parseAmount('1.12345678');
    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/7 decimal places/);
  });

  it('rejects zero, negatives and nonsense', () => {
    for (const input of ['0', '-5', '', '   ', 'abc', '.', '1.2.3', '1e5']) {
      expect(parseAmount(input).valid, `input: ${JSON.stringify(input)}`).toBe(false);
    }
  });

  it('tolerates whitespace and thousands separators', () => {
    expect(parseAmount('  25  ')).toMatchObject({ valid: true, value: 25 });
    expect(parseAmount('1,000')).toMatchObject({ valid: true, value: 1000 });
  });
});

/* ------------------------------------------------------------------ *
 * Reserve arithmetic
 * ------------------------------------------------------------------ */

describe('reserve arithmetic', () => {
  it('locks the base reserve for a plain account', () => {
    expect(minimumBalanceFor(0)).toBe(1);
  });

  it('adds half an XLM per subentry', () => {
    expect(minimumBalanceFor(1)).toBe(1.5);
    expect(minimumBalanceFor(4)).toBe(3);
  });

  it('leaves the balance less the reserve and a fee allowance', () => {
    // 100 XLM, no subentries: 100 - 1 reserve - 0.01 fee buffer.
    expect(spendableFrom('100', 0)).toBeCloseTo(98.99, 7);
  });

  it('never reports a negative spendable amount', () => {
    // A freshly activated account holds exactly its reserve.
    expect(spendableFrom('1', 0)).toBe(0);
    expect(spendableFrom('0', 0)).toBe(0);
    expect(spendableFrom('0.5', 3)).toBe(0);
  });

  it('treats an unreadable balance as nothing to spend', () => {
    expect(spendableFrom('not-a-number', 0)).toBe(0);
  });

  it('formats to at most seven decimals', () => {
    expect(toStellarAmount(1)).toBe('1');
    expect(toStellarAmount(98.99)).toBe('98.99');
  });
});

/* ------------------------------------------------------------------ *
 * Destination resolution
 * ------------------------------------------------------------------ */

describe('resolveDestination', () => {
  it('reports an activated jar as existing', async () => {
    expect(await resolveDestination(JAR, found)).toBe('exists');
  });

  it('reports an unactivated jar as new', async () => {
    // This is what selects createAccount over payment.
    expect(await resolveDestination(JAR, missing)).toBe('new');
  });

  it('rejects a malformed address without touching the network', async () => {
    // The checker throws if reached, so these passing proves validation
    // short-circuits before any request.
    expect(await resolveDestination('not-an-address', unreachable)).toBe('invalid');
    expect(await resolveDestination('GAAAAAAAAAAAAAAAAAAAAAAA', unreachable)).toBe(
      'invalid',
    );
  });

  it('reports unknown when Horizon cannot be reached', async () => {
    // Guessing here would risk building the wrong operation type.
    expect(await resolveDestination(JAR, unreachable)).toBe('unknown');
  });

  it('trims surrounding whitespace', async () => {
    expect(await resolveDestination(`  ${JAR}  `, found)).toBe('exists');
  });
});

/* ------------------------------------------------------------------ *
 * Error mapping
 * ------------------------------------------------------------------ */

/**
 * Builds a `TransactionFailedError` shaped the way the SDK reads it.
 *
 * `getResultCodes()` resolves `this.response.data.extras`, so the body must be
 * nested under `data`. Omitting `operations` reproduces a transaction-level
 * failure, which is how Horizon really answers `tx_bad_seq`.
 */
function failure(transaction: string, operations?: string[]) {
  return new TransactionFailedError('Transaction failed', {
    data: {
      type: 'https://stellar.org/horizon-errors/transaction_failed',
      title: 'Transaction Failed',
      status: 400,
      extras: {
        result_codes: operations ? { transaction, operations } : { transaction },
        envelope_xdr: '',
        result_xdr: '',
      },
    },
  } as never);
}

describe('mapTipError', () => {
  it('maps an underfunded tip to insufficient balance', () => {
    const error = mapTipError(failure('tx_failed', ['op_underfunded']));
    expect(error.kind).toBe('insufficient-balance');
    expect(error.message).toBe('Not enough XLM to cover that tip.');
  });

  it('maps a reserve violation', () => {
    expect(mapTipError(failure('tx_failed', ['op_low_reserve'])).kind).toBe('low-reserve');
  });

  it('maps a jar that was never activated', () => {
    expect(mapTipError(failure('tx_failed', ['op_no_destination'])).kind).toBe(
      'no-destination',
    );
  });

  it('maps a stale sequence number', () => {
    // Horizon omits `operations` entirely here. The SDK types it as required, so
    // reading extras directly throws — this is the case getResultCodes() exists
    // to normalise.
    const error = mapTipError(failure('tx_bad_seq'));
    expect(error.kind).toBe('bad-sequence');
  });

  it('maps an insufficient fee', () => {
    expect(mapTipError(failure('tx_insufficient_fee')).kind).toBe('insufficient-fee');
  });

  it('prefers the operation code over the generic transaction code', () => {
    expect(mapTipError(failure('tx_failed', ['op_underfunded'])).kind).toBe(
      'insufficient-balance',
    );
  });

  it('falls back to a generic failure for an unrecognised code', () => {
    const error = mapTipError(failure('tx_failed', ['op_something_new']));
    expect(error.kind).toBe('failed');
    expect(error.detail).toContain('op_something_new');
  });

  it('recognises a declined signature', () => {
    // Wallet errors are plain objects, not Error instances.
    expect(mapTipError({ code: 1, message: 'User declined the request' }).kind).toBe(
      'user-rejected',
    );
  });

  it('maps a transport failure to a network error', () => {
    expect(mapTipError(new Error('fetch failed')).kind).toBe('network');
  });

  it('reports an HTTP status for other Horizon errors', () => {
    const error = mapTipError(new NetworkError('Server Error', { status: 503 } as never));
    expect(error.kind).toBe('failed');
    expect(error.detail).toContain('503');
  });

  it('passes through an error it raised itself', () => {
    // A memo that is too long is caught while building, not by the network, and
    // must keep its specific message rather than being flattened to "failed".
    const raised = tipError('memo-too-long');
    expect(mapTipError(raised)).toEqual(raised);
  });

  it('handles a non-Error, non-wallet thrown value', () => {
    expect(mapTipError('something odd').kind).toBe('failed');
  });
});
