/* ------------------------------------------------------------------ *
 * Balances
 * ------------------------------------------------------------------ */

/**
 * An account's holdings with the reserve arithmetic already applied.
 *
 * A Stellar account cannot be spent to zero — a minimum balance stays locked.
 * Exposing `spendable` next to `xlm` is what lets the tip form explain why the
 * full balance is not available, instead of the network rejecting it later.
 */
export interface BalanceSummary {
  /** Native balance as Horizon reports it, a decimal string. */
  xlm: string;
  /** `xlm` less the locked reserve and a fee allowance, floored at zero. */
  spendable: string;
  /** Locked reserve: (2 + subentryCount) x 0.5 XLM. */
  minimumBalance: string;
  subentryCount: number;
  /** False when the account has never been funded — a state, not an error. */
  funded: boolean;
}

/* ------------------------------------------------------------------ *
 * The jar
 * ------------------------------------------------------------------ */

/** One tip received by the jar, read back from Horizon payments. */
export interface Tip {
  id: string;
  /** Who sent it. */
  from: string;
  /** Decimal XLM string. */
  amount: string;
  /** The supporter's message, taken from the transaction memo. */
  message: string | null;
  createdAt: string;
  transactionHash: string;
}

export interface JarSummary {
  address: string;
  /** True when the connected wallet is the jar owner. */
  isOwner: boolean;
  balance: BalanceSummary | null;
  tips: Tip[];
  /** Sum of received tips, as a decimal XLM string. */
  totalReceived: string;
  supporterCount: number;
}

/* ------------------------------------------------------------------ *
 * Sending a tip
 * ------------------------------------------------------------------ */

/**
 * Whether the jar already exists on the network.
 *
 * Paying an address that has never been funded fails with `op_no_destination`,
 * so the destination is resolved first and the operation chosen to match.
 */
export type DestinationState = 'exists' | 'new' | 'invalid' | 'unknown';

export type TipStage =
  | 'idle'
  | 'preparing'
  | 'awaiting-signature'
  | 'submitting'
  | 'sent'
  | 'failed';

export const TIP_STAGE_LABEL: Record<TipStage, string> = {
  idle: '',
  preparing: 'Preparing your tip…',
  'awaiting-signature': 'Waiting for wallet approval…',
  submitting: 'Sending…',
  sent: 'Tip sent',
  failed: 'Tip failed',
};

/** Ordered stages shown while a tip is in flight. */
export const TIP_PROGRESS: TipStage[] = [
  'preparing',
  'awaiting-signature',
  'submitting',
];

/**
 * Every distinct way a tip can fail. A closed set means each path gets its own
 * message instead of collapsing into a generic error.
 */
export type TipErrorKind =
  | 'wallet-not-connected'
  | 'invalid-jar'
  | 'invalid-amount'
  | 'self-tip'
  | 'insufficient-balance'
  | 'low-reserve'
  | 'no-destination'
  | 'bad-sequence'
  | 'insufficient-fee'
  | 'memo-too-long'
  | 'user-rejected'
  | 'network'
  | 'failed';

export const TIP_ERROR_MESSAGE: Record<TipErrorKind, string> = {
  'wallet-not-connected': 'Connect a wallet to leave a tip.',
  'invalid-jar': 'That jar address is not a valid Stellar account.',
  'invalid-amount': 'Enter an amount greater than zero.',
  'self-tip': 'This is your own jar — tipping it would just move fees.',
  'insufficient-balance': 'Not enough XLM to cover that tip.',
  'low-reserve': 'That would drop your account below its minimum reserve.',
  'no-destination': 'This jar has not been activated yet.',
  'bad-sequence': 'Your transaction was out of date. Try again.',
  'insufficient-fee': 'Network fee too low. Try again.',
  'memo-too-long': 'Your message is too long for a Stellar memo.',
  'user-rejected': 'You declined the transaction.',
  network: 'Could not reach the Stellar network.',
  failed: 'The transaction failed.',
};

export interface TipError {
  kind: TipErrorKind;
  message: string;
  /** Raw result codes or SDK detail, shown as secondary text. */
  detail?: string;
}

export function tipError(kind: TipErrorKind, detail?: string): TipError {
  return { kind, message: TIP_ERROR_MESSAGE[kind], detail };
}

/** Confirmation returned by a successful tip. */
export interface TipReceipt {
  hash: string;
  ledger: number;
  amount: string;
  jar: string;
  message: string | null;
  /** True when the tip also activated the jar account. */
  activatedJar: boolean;
}

/* ------------------------------------------------------------------ *
 * Read errors
 * ------------------------------------------------------------------ */

export type LoadErrorKind = 'not_found' | 'network' | 'http';

export interface LoadError {
  kind: LoadErrorKind;
  message: string;
  status?: number;
}
