import { useCallback, useEffect, useState } from 'react';
import {
  connectWallet,
  disconnectWallet,
  getConnectedAddress,
  isUserRejection,
  readWalletError,
} from '../services/walletService';

/**
 * The connected wallet.
 *
 * Lantern needs a wallet only to *send* a tip — any jar can be viewed without
 * one, which is what makes a shared link work for a visitor who has never used
 * Stellar.
 */
export function useWallet() {
  const [address, setAddress] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Restore an existing session so a refresh does not read as a disconnect.
  useEffect(() => {
    let cancelled = false;
    void getConnectedAddress().then((existing) => {
      if (!cancelled && existing) setAddress(existing);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const connect = useCallback(async () => {
    setConnecting(true);
    setError(null);
    try {
      setAddress(await connectWallet());
    } catch (caught) {
      // Dismissing the wallet picker is a choice, not a failure to report.
      if (!isUserRejection(caught)) setError(readWalletError(caught).message);
    } finally {
      setConnecting(false);
    }
  }, []);

  const disconnect = useCallback(async () => {
    try {
      await disconnectWallet();
    } catch {
      // Clearing local state is what the user asked for, even if the extension
      // refuses to tear down cleanly.
    }
    setAddress(null);
    setError(null);
  }, []);

  return { address, connecting, error, connect, disconnect };
}
