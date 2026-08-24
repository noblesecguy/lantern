import { useCallback, useState } from 'react';
import {
  MIN_STARTING_BALANCE,
  buildTipXdr,
  mapTipError,
  resolveDestination,
  submitSigned,
} from '../services/tipService';
import { isUserRejection, signTransaction } from '../services/walletService';
import { spendableFrom } from '../services/horizonService';
import { parseAmount } from '../utils/amount';
import { memoFits } from '../utils/format';
import {
  tipError,
  type BalanceSummary,
  type TipError,
  type TipReceipt,
  type TipStage,
} from '../types';

export interface TipRequest {
  jar: string;
  amount: string;
  message?: string;
}

/**
 * Drives a tip from form to confirmation.
 *
 * Each stage maps to a real step — build, sign, submit — so the progress shown
 * reflects where the transaction actually is rather than a timed animation.
 */
export function useSendTip(address: string | null) {
  const [stage, setStage] = useState<TipStage>('idle');
  const [error, setError] = useState<TipError | null>(null);
  const [receipt, setReceipt] = useState<TipReceipt | null>(null);

  const fail = useCallback((next: TipError) => {
    setError(next);
    setStage('failed');
  }, []);

  const reset = useCallback(() => {
    setStage('idle');
    setError(null);
    setReceipt(null);
  }, []);

  const send = useCallback(
    async (request: TipRequest, balance: BalanceSummary | null): Promise<boolean> => {
      setError(null);
      setReceipt(null);

      if (!address) {
        fail(tipError('wallet-not-connected'));
        return false;
      }

      const jar = request.jar.trim();
      if (jar === address) {
        fail(tipError('self-tip'));
        return false;
      }

      const parsed = parseAmount(request.amount);
      if (!parsed.valid) {
        fail(tipError('invalid-amount', parsed.reason));
        return false;
      }

      const message = request.message?.trim();
      if (message && !memoFits(message)) {
        fail(tipError('memo-too-long'));
        return false;
      }

      // Checked locally so the user is not asked to sign something certain to be
      // rejected. The network still enforces this independently.
      if (balance?.funded) {
        const spendable = spendableFrom(balance.xlm, balance.subentryCount);
        if (parsed.value > spendable) {
          fail(
            tipError('insufficient-balance', `You can send up to ${balance.spendable} XLM.`),
          );
          return false;
        }
      }

      setStage('preparing');

      const destination = await resolveDestination(jar);
      if (destination === 'invalid') {
        fail(tipError('invalid-jar'));
        return false;
      }
      if (destination === 'unknown') {
        // Building on a guess risks choosing the wrong operation type.
        fail(tipError('network', 'Could not check whether this jar exists yet.'));
        return false;
      }

      const mode = destination === 'new' ? 'create' : 'payment';
      if (mode === 'create' && parsed.value < MIN_STARTING_BALANCE) {
        fail(
          tipError(
            'invalid-amount',
            `This jar is not active yet, so the first tip must be at least ${MIN_STARTING_BALANCE} XLM.`,
          ),
        );
        return false;
      }

      let unsignedXdr: string;
      try {
        unsignedXdr = await buildTipXdr({
          from: address,
          jar,
          amount: parsed.amount,
          message,
          mode,
        });
      } catch (caught) {
        fail(mapTipError(caught));
        return false;
      }

      setStage('awaiting-signature');
      let signedXdr: string;
      try {
        signedXdr = await signTransaction(unsignedXdr, address);
      } catch (caught) {
        fail(isUserRejection(caught) ? tipError('user-rejected') : mapTipError(caught));
        return false;
      }

      setStage('submitting');
      try {
        const outcome = await submitSigned(signedXdr);
        setReceipt({
          hash: outcome.hash,
          ledger: outcome.ledger,
          amount: parsed.amount,
          jar,
          message: message || null,
          activatedJar: mode === 'create',
        });
        setStage('sent');
        return true;
      } catch (caught) {
        fail(mapTipError(caught));
        return false;
      }
    },
    [address, fail],
  );

  return {
    stage,
    error,
    receipt,
    send,
    reset,
    isBusy:
      stage === 'preparing' || stage === 'awaiting-signature' || stage === 'submitting',
  };
}
