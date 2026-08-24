import {
  Asset,
  BASE_FEE,
  Memo,
  NetworkError,
  Operation,
  TransactionBuilder,
  TransactionFailedError,
} from '@stellar/stellar-sdk';
import { NETWORK_PASSPHRASE } from '../config';
import { accountExists, horizon, isValidAddress } from './horizonService';
import { isUserRejection } from './walletService';
import { memoFits } from '../utils/format';
import { tipError, type DestinationState, type TipError } from '../types';

/**
 * Composing and submitting a tip.
 *
 * Kept apart from `horizonService`, which is read-only, so the code that can
 * move funds is small and reviewable on its own.
 */

/** Stellar's minimum starting balance when activating a new account. */
export const MIN_STARTING_BALANCE = 1;

/* ------------------------------------------------------------------ *
 * Destination resolution
 * ------------------------------------------------------------------ */

/**
 * Determines whether the jar already exists on the network.
 *
 * A payment to an address that has never been funded fails on-chain with
 * `op_no_destination`. Resolving first lets the caller build a `createAccount`
 * operation instead, so the first-ever tip to a fresh jar activates it.
 *
 * `exists` is injectable so the failure branch can be exercised with a plain
 * function; production callers never pass it.
 */
export async function resolveDestination(
  address: string,
  exists: (account: string) => Promise<boolean> = accountExists,
): Promise<DestinationState> {
  const trimmed = address.trim();
  if (!isValidAddress(trimmed)) return 'invalid';

  try {
    return (await exists(trimmed)) ? 'exists' : 'new';
  } catch {
    // Network trouble proves nothing about the destination, and guessing would
    // risk building the wrong operation type.
    return 'unknown';
  }
}

/* ------------------------------------------------------------------ *
 * Building
 * ------------------------------------------------------------------ */

export interface BuildOptions {
  from: string;
  jar: string;
  /** Decimal XLM string, e.g. "5". */
  amount: string;
  message?: string;
  /** `create` activates a new jar; `payment` tips an existing one. */
  mode: 'payment' | 'create';
}

/**
 * Builds an unsigned transaction envelope.
 *
 * The source account is loaded fresh each time so the sequence number is
 * current; a stale one is rejected as `tx_bad_seq`.
 */
export async function buildTipXdr(options: BuildOptions): Promise<string> {
  const account = await horizon.loadAccount(options.from);

  const operation =
    options.mode === 'create'
      ? Operation.createAccount({
          destination: options.jar,
          startingBalance: options.amount,
        })
      : Operation.payment({
          destination: options.jar,
          asset: Asset.native(),
          amount: options.amount,
        });

  const builder = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(operation)
    .setTimeout(180);

  const message = options.message?.trim();
  if (message) {
    // Guarded rather than trusted: an oversized memo is rejected by the SDK, and
    // the byte limit is easy to exceed with emoji.
    if (!memoFits(message)) throw tipError('memo-too-long');
    builder.addMemo(Memo.text(message));
  }

  return builder.build().toXDR();
}

/* ------------------------------------------------------------------ *
 * Submission
 * ------------------------------------------------------------------ */

export interface SubmitOutcome {
  hash: string;
  ledger: number;
}

export async function submitSigned(signedXdr: string): Promise<SubmitOutcome> {
  const transaction = TransactionBuilder.fromXDR(signedXdr, NETWORK_PASSPHRASE);
  const response = await horizon.submitTransaction(transaction);
  return { hash: response.hash, ledger: response.ledger };
}

/* ------------------------------------------------------------------ *
 * Error mapping
 * ------------------------------------------------------------------ */

/** Horizon result code → the error kind the UI renders. */
const CODE_MAP: Record<string, TipError['kind']> = {
  op_underfunded: 'insufficient-balance',
  tx_insufficient_balance: 'insufficient-balance',
  op_low_reserve: 'low-reserve',
  op_no_destination: 'no-destination',
  tx_bad_seq: 'bad-sequence',
  tx_insufficient_fee: 'insufficient-fee',
};

function isTipError(value: unknown): value is TipError {
  return (
    typeof value === 'object' &&
    value !== null &&
    'kind' in value &&
    'message' in value &&
    !(value instanceof Error)
  );
}

/**
 * Turns any thrown value into a specific, user-facing failure.
 *
 * Result codes are read through `TransactionFailedError.getResultCodes()` rather
 * than `extras.result_codes` directly: the SDK types `result_codes.operations`
 * as required, but Horizon omits it whenever a transaction fails a
 * transaction-level check such as `tx_bad_seq`. Reading it directly throws on
 * exactly the failures most worth reporting clearly.
 */
export function mapTipError(error: unknown): TipError {
  // Errors we raised ourselves already carry the right shape.
  if (isTipError(error)) return error;

  if (isUserRejection(error)) return tipError('user-rejected');

  if (error instanceof TransactionFailedError) {
    let codes: string[] = [];
    let detail: string | undefined;

    try {
      const resultCodes = error.getResultCodes();
      codes = [resultCodes.transaction, ...(resultCodes.operations ?? [])].filter(
        (code): code is string => typeof code === 'string' && code.length > 0,
      );
      detail = codes.join(', ');
    } catch {
      detail = error.message;
    }

    // Operation codes say more than the generic `tx_failed`, so they win.
    for (const code of codes) {
      const kind = CODE_MAP[code];
      if (kind) return tipError(kind, detail);
    }

    return tipError('failed', detail);
  }

  if (error instanceof NetworkError) {
    const status = (error.response as { status?: number } | undefined)?.status;
    return tipError('failed', status ? `Horizon responded with ${status}.` : undefined);
  }

  if (error instanceof Error) {
    // A transport failure is a plain Error with no `response`; it is not an
    // instance of NetworkError.
    return tipError('network', error.message);
  }

  return tipError('failed', String(error));
}
