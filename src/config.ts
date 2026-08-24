/**
 * Lantern runs on the Stellar Testnet only.
 *
 * Vite injects `import.meta.env` at build time; the `process.env` fallback keeps
 * these modules importable from plain Node, which is what lets the verification
 * script exercise the real service code rather than a copy of it.
 */
const env: Partial<ImportMetaEnv> =
  (import.meta as ImportMeta & { env?: ImportMetaEnv }).env ??
  (globalThis as { process?: { env?: Partial<ImportMetaEnv> } }).process?.env ??
  {};

export const HORIZON_URL =
  env.VITE_HORIZON_URL ?? 'https://horizon-testnet.stellar.org';

export const NETWORK_PASSPHRASE =
  env.VITE_NETWORK_PASSPHRASE ?? 'Test SDF Network ; September 2015';

export const FRIENDBOT_URL =
  env.VITE_FRIENDBOT_URL ?? 'https://friendbot.stellar.org';

export const DEFAULT_JAR = (env.VITE_DEFAULT_JAR ?? '').trim();

/** 1 XLM = 10,000,000 stroops. */
export const STROOPS_PER_XLM = 10_000_000;

/** Stellar text memos are capped at 28 bytes. */
export const MEMO_MAX_BYTES = 28;

/** Tip presets, in XLM. */
export const TIP_PRESETS = [1, 5, 10, 25] as const;

/**
 * Guards against pointing a Testnet-only app at Mainnet, where the tip button
 * would move real money.
 */
export const IS_MAINNET =
  HORIZON_URL.includes('horizon.stellar.org') && !HORIZON_URL.includes('testnet');

export const EXPLORER_TX = (hash: string) =>
  `https://stellar.expert/explorer/testnet/tx/${hash}`;

export const EXPLORER_ACCOUNT = (address: string) =>
  `https://stellar.expert/explorer/testnet/account/${address}`;
