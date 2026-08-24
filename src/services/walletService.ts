import { NETWORK_PASSPHRASE } from '../config';

/**
 * Wallet access, isolated behind one module.
 *
 * `@creit.tech/stellar-wallets-kit` 2.5.0 reads `localStorage` at *module load*,
 * so a static top-level import crashes anywhere without a DOM — Node scripts and
 * jsdom tests included. Every entry point below imports it dynamically, which
 * also makes this the single module tests need to mock.
 *
 * 2.5.0 is a breaking rewrite to a static class: the widely published
 * `new StellarWalletsKit({...})`, `allowAllModules()` and `openModal()` APIs no
 * longer exist.
 */

let initialised = false;

async function loadKit() {
  const [{ StellarWalletsKit }, { defaultModules }] = await Promise.all([
    import('@creit.tech/stellar-wallets-kit/sdk'),
    import('@creit.tech/stellar-wallets-kit/modules/utils'),
  ]);

  if (!initialised) {
    StellarWalletsKit.init({
      modules: defaultModules(),
      network: NETWORK_PASSPHRASE as never,
    });
    initialised = true;
  }

  return StellarWalletsKit;
}

/** Opens the wallet picker and connects in one step. */
export async function connectWallet(): Promise<string> {
  const kit = await loadKit();
  const { address } = await kit.authModal();
  return address;
}

export async function disconnectWallet(): Promise<void> {
  const kit = await loadKit();
  await kit.disconnect();
}

export async function getConnectedAddress(): Promise<string | null> {
  try {
    const kit = await loadKit();
    const { address } = await kit.getAddress();
    return address || null;
  } catch {
    return null;
  }
}

/**
 * Signs a transaction envelope. The key never leaves the wallet — Lantern hands
 * over an unsigned XDR and receives a signed one back.
 */
export async function signTransaction(xdr: string, address: string): Promise<string> {
  const kit = await loadKit();
  const { signedTxXdr } = await kit.signTransaction(xdr, {
    networkPassphrase: NETWORK_PASSPHRASE,
    address,
  });
  return signedTxXdr;
}

/**
 * Wallet errors arrive as plain objects (`{ code, message }`), not `Error`
 * instances, so `instanceof Error` is false and `.message` must be read
 * defensively.
 */
export function readWalletError(error: unknown): { code: number; message: string } {
  if (error && typeof error === 'object') {
    const candidate = error as { code?: unknown; message?: unknown };
    return {
      code: typeof candidate.code === 'number' ? candidate.code : -1,
      message:
        typeof candidate.message === 'string' && candidate.message.length > 0
          ? candidate.message
          : 'The wallet returned an unexpected error.',
    };
  }
  return { code: -1, message: String(error) };
}

/**
 * Detects the user declining the signature prompt. Rejection codes are injected
 * by each extension at runtime and differ between wallets, so matching the
 * message is the portable check.
 */
export function isUserRejection(error: unknown): boolean {
  return /declin|reject|denied|cancel|user closed/i.test(readWalletError(error).message);
}
