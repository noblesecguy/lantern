import { useCallback, useEffect, useRef, useState } from 'react';
import { classifyError, fetchBalance, fetchTips } from '../services/horizonService';
import { sumAmounts } from '../utils/format';
import type { BalanceSummary, LoadError, Tip } from '../types';

/**
 * Everything about the jar being viewed: its balance and the tips it received.
 *
 * Balance and tips load together because the page shows them as one story — how
 * much has come in, and who sent it.
 */
export function useJar(address: string | null) {
  const [balance, setBalance] = useState<BalanceSummary | null>(null);
  const [tips, setTips] = useState<Tip[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<LoadError | null>(null);

  /** Guards against a slow response for a previous jar overwriting a newer one. */
  const requestId = useRef(0);

  const load = useCallback(async (jar: string, id: number) => {
    setLoading(true);
    setError(null);
    try {
      const summary = await fetchBalance(jar);
      if (requestId.current !== id) return;
      setBalance(summary);

      // An unactivated jar has no payment history to fetch.
      const received = summary.funded ? await fetchTips(jar) : [];
      if (requestId.current !== id) return;
      setTips(received);
    } catch (caught) {
      if (requestId.current !== id) return;
      setBalance(null);
      setTips([]);
      setError(classifyError(caught, 'Could not load this jar.'));
    } finally {
      if (requestId.current === id) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = ++requestId.current;
    if (!address) {
      setBalance(null);
      setTips([]);
      setError(null);
      setLoading(false);
      return;
    }
    void load(address, id);
  }, [address, load]);

  const refresh = useCallback(() => {
    if (!address) return;
    void load(address, ++requestId.current);
  }, [address, load]);

  const totalReceived = sumAmounts(tips.map((tip) => tip.amount));
  const supporterCount = new Set(tips.map((tip) => tip.from)).size;

  return { balance, tips, totalReceived, supporterCount, loading, error, refresh };
}
