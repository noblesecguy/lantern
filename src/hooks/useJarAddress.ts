import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_JAR } from '../config';
import { isValidAddress } from '../services/horizonService';

const PARAM = 'jar';

function readFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const value = new URLSearchParams(window.location.search).get(PARAM);
  return value && isValidAddress(value) ? value.trim() : null;
}

/**
 * Which jar the page is showing.
 *
 * Resolution order: the `?jar=` parameter, then a configured default, then the
 * connected wallet. That ordering is the product — a shared link always wins, so
 * a visitor opening a creator's URL sees the creator's jar even when their own
 * wallet is connected.
 */
export function useJarAddress(connectedAddress: string | null) {
  const [fromUrl, setFromUrl] = useState<string | null>(readFromUrl);

  // Browser navigation must not strand the page on a stale jar.
  useEffect(() => {
    const onPopState = () => setFromUrl(readFromUrl());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const address =
    fromUrl ?? (DEFAULT_JAR && isValidAddress(DEFAULT_JAR) ? DEFAULT_JAR : null) ??
    connectedAddress;

  /** Points the page at a different jar without a reload. */
  const setJar = useCallback((next: string | null) => {
    const url = new URL(window.location.href);
    if (next && isValidAddress(next)) {
      url.searchParams.set(PARAM, next.trim());
    } else {
      url.searchParams.delete(PARAM);
    }
    window.history.pushState({}, '', url);
    setFromUrl(readFromUrl());
  }, []);

  const shareLink =
    typeof window !== 'undefined' && address
      ? `${window.location.origin}${window.location.pathname}?${PARAM}=${address}`
      : '';

  return {
    address,
    /** True when the jar came from a shared link rather than the connected wallet. */
    isShared: fromUrl !== null,
    isOwner: address !== null && address === connectedAddress,
    shareLink,
    setJar,
  };
}
