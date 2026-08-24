import { Horizon, NotFoundError, NetworkError, StrKey } from '@stellar/stellar-sdk';
import { FRIENDBOT_URL, HORIZON_URL } from '../config';
import { trimAmount } from '../utils/format';
import type { BalanceSummary, LoadError, Tip } from '../types';

/**
 * All read access to Horizon. Components never import the SDK directly, so the
 * version-specific quirks below live in one documented place.
 *
 * `Horizon.Server` is exported only from the package root in stellar-sdk v16 —
 * there is no `/horizon` subpath, and `/rpc` is Soroban-only.
 */
export const horizon = new Horizon.Server(HORIZON_URL);

export function isValidAddress(value: string): boolean {
  return StrKey.isValidEd25519PublicKey(value.trim());
}

/* ------------------------------------------------------------------ *
 * Error classification
 * ------------------------------------------------------------------ */

/**
 * The SDK produces three failure shapes and only one matches its declared type:
 *
 *  - 404 → `NotFoundError`, whose `.response` is Horizon's problem+JSON body,
 *    not the `{data,status,statusText}` wrapper the type claims.
 *  - other HTTP statuses → `NetworkError`.
 *  - transport failure → a plain `Error` with `response === undefined`, which is
 *    *not* `instanceof NetworkError`.
 *
 * Collapsing these is why explorers commonly report "not found" when the user is
 * simply offline.
 */
export function classifyError(error: unknown, fallback: string): LoadError {
  if (error instanceof NotFoundError) {
    return { kind: 'not_found', message: fallback, status: 404 };
  }
  if (error instanceof NetworkError) {
    const status = (error.response as { status?: number } | undefined)?.status;
    return { kind: 'http', message: fallback, status };
  }
  return { kind: 'network', message: fallback };
}

/* ------------------------------------------------------------------ *
 * Balances
 * ------------------------------------------------------------------ */

/** Confirmed against the live Testnet ledger header (`base_reserve_in_stroops`). */
export const BASE_RESERVE_XLM = 0.5;

/** Held back so the fee for the transaction being composed stays affordable. */
export const FEE_BUFFER_XLM = 0.01;

export function minimumBalanceFor(subentryCount: number): number {
  return (2 + subentryCount) * BASE_RESERVE_XLM;
}

/** Never negative — a freshly activated account legitimately has nothing spare. */
export function spendableFrom(xlm: string | number, subentryCount: number): number {
  const balance = typeof xlm === 'number' ? xlm : Number(xlm);
  if (Number.isNaN(balance)) return 0;
  const available = balance - minimumBalanceFor(subentryCount) - FEE_BUFFER_XLM;
  return available > 0 ? available : 0;
}

export function toStellarAmount(value: number): string {
  return value.toFixed(7).replace(/\.?0+$/, '') || '0';
}

/**
 * An account's balance with the reserve arithmetic applied.
 *
 * An unfunded account is an ordinary Testnet state rather than a failure, so it
 * resolves to `funded: false` instead of throwing.
 */
export async function fetchBalance(address: string): Promise<BalanceSummary> {
  let account;
  try {
    account = await horizon.loadAccount(address);
  } catch (error) {
    if (error instanceof NotFoundError) {
      return {
        xlm: '0',
        spendable: '0',
        minimumBalance: toStellarAmount(minimumBalanceFor(0)),
        subentryCount: 0,
        funded: false,
      };
    }
    throw error;
  }

  const native = account.balances.find((entry) => entry.asset_type === 'native');
  const xlm = native?.balance ?? '0';
  const subentryCount = account.subentry_count ?? 0;

  return {
    xlm,
    spendable: toStellarAmount(spendableFrom(xlm, subentryCount)),
    minimumBalance: toStellarAmount(minimumBalanceFor(subentryCount)),
    subentryCount,
    funded: true,
  };
}

export async function accountExists(address: string): Promise<boolean> {
  try {
    await horizon.loadAccount(address);
    return true;
  } catch (error) {
    if (error instanceof NotFoundError) return false;
    throw error;
  }
}

/* ------------------------------------------------------------------ *
 * Tips received
 * ------------------------------------------------------------------ */

/**
 * The payments endpoint returns several operation types — `payment`,
 * `create_account`, `account_merge` and the path payments — each with different
 * fields. Reading through a loose accessor avoids fighting a union that narrows
 * `type` to a single literal, and keeps an operation type Horizon adds later
 * from breaking the list.
 */
type PaymentLike = Horizon.ServerApi.OperationRecord & Record<string, unknown>;

function readString(record: PaymentLike, key: string): string | null {
  const value = record[key];
  return typeof value === 'string' && value.length > 0 ? value : null;
}

/**
 * Recent tips paid into the jar.
 *
 * Only incoming native payments count. `create_account` operations are included
 * too, because the very first tip to an unactivated jar necessarily arrives that
 * way and would otherwise vanish from the supporter list.
 *
 * `.join('transactions')` is deliberately not used: Horizon accepts it, but the
 * SDK rewrites `record.transaction` into a HAL link method regardless, so the
 * joined payload is unreachable and the memo has to be fetched separately.
 */
export async function fetchTips(address: string, limit = 20): Promise<Tip[]> {
  const page = await horizon
    .payments()
    .forAccount(address)
    .order('desc')
    .limit(limit)
    .call();

  const incoming = page.records.filter((record) => {
    const payment = record as PaymentLike;
    // Widened to `string`: the record union narrows `type` to one literal, so a
    // direct comparison against the other operation types is a compile error.
    switch (payment.type as string) {
      case 'payment':
        return (
          readString(payment, 'to') === address &&
          readString(payment, 'asset_type') === 'native'
        );
      case 'create_account':
        return readString(payment, 'account') === address;
      default:
        return false;
    }
  }) as PaymentLike[];

  // Memos live on the transaction, not the operation, so they are fetched per
  // transaction. Bounded by `limit`, and de-duplicated because one transaction
  // can carry several payments.
  const hashes = [...new Set(incoming.map((record) => record.transaction_hash))];
  const memos = new Map<string, string | null>();

  await Promise.all(
    hashes.map(async (hash) => {
      try {
        const transaction = await horizon.transactions().transaction(hash).call();
        memos.set(
          hash,
          transaction.memo_type === 'text' && transaction.memo ? transaction.memo : null,
        );
      } catch {
        // A missing memo must not cost us the tip itself.
        memos.set(hash, null);
      }
    }),
  );

  return incoming.map((record) => ({
    id: record.id,
    from:
      record.type === 'create_account'
        ? (readString(record, 'funder') ?? 'unknown')
        : (readString(record, 'from') ?? 'unknown'),
    amount: trimAmount(
      record.type === 'create_account'
        ? readString(record, 'starting_balance')
        : readString(record, 'amount'),
    ),
    message: memos.get(record.transaction_hash) ?? null,
    createdAt: record.created_at,
    transactionHash: record.transaction_hash,
  }));
}

/* ------------------------------------------------------------------ *
 * Friendbot
 * ------------------------------------------------------------------ */

/**
 * Activates a Testnet account. Friendbot exists only on test networks, which is
 * why this is safe to expose as a button.
 */
export async function fundWithFriendbot(address: string): Promise<void> {
  const response = await fetch(`${FRIENDBOT_URL}/?addr=${encodeURIComponent(address)}`);
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(
      detail.includes('op_already_exists')
        ? 'That account is already funded.'
        : `Friendbot returned ${response.status}.`,
    );
  }
}
