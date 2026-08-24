import { useState } from 'react';
import Panel from './ui/Panel';
import Field from './ui/Field';
import Button from './ui/Button';
import Notice from './ui/Notice';
import CopyLink from './CopyLink';
import { EXPLORER_TX, MEMO_MAX_BYTES, TIP_PRESETS } from '../config';
import { formatXlm, memoByteLength, shortenHash } from '../utils/format';
import {
  TIP_PROGRESS,
  TIP_STAGE_LABEL,
  type BalanceSummary,
  type TipError,
  type TipReceipt,
  type TipStage,
} from '../types';

interface Props {
  jar: string;
  isOwner: boolean;
  connected: boolean;
  balance: BalanceSummary | null;
  stage: TipStage;
  error: TipError | null;
  receipt: TipReceipt | null;
  isBusy: boolean;
  onConnect: () => void;
  onSend: (request: { jar: string; amount: string; message?: string }) => void;
  onReset: () => void;
}

export default function TipForm({
  jar,
  isOwner,
  connected,
  balance,
  stage,
  error,
  receipt,
  isBusy,
  onConnect,
  onSend,
  onReset,
}: Props) {
  const [amount, setAmount] = useState('');
  const [message, setMessage] = useState('');

  const memoUsed = memoByteLength(message);
  const memoOver = memoUsed > MEMO_MAX_BYTES;
  const activeIndex = TIP_PROGRESS.indexOf(stage);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    onSend({ jar, amount, message });
  }

  /* --------------------------------------------------------------- */
  /* Sent                                                             */
  /* --------------------------------------------------------------- */
  if (stage === 'sent' && receipt) {
    return (
      <Panel title="Thank you">
        <div className="animate-rise">
          <p className="font-display text-3xl text-ink-900">
            {formatXlm(receipt.amount)} XLM
          </p>
          <p className="mt-1 text-sm text-ink-500">
            {receipt.activatedJar
              ? 'Your tip activated this jar.'
              : 'Your tip is on its way.'}
          </p>

          {receipt.message ? (
            <p className="mt-4 border-l-2 border-paper-400 pl-3 text-sm italic text-ink-700">
              “{receipt.message}”
            </p>
          ) : null}

          <dl className="mt-5 space-y-3 border-t border-paper-300 pt-4 text-sm">
            <div>
              <dt className="text-xs text-ink-500">Transaction</dt>
              <dd className="mt-1 flex flex-wrap items-center gap-2">
                <a
                  href={EXPLORER_TX(receipt.hash)}
                  target="_blank"
                  rel="noreferrer"
                  className="break-key font-mono text-xs text-ink-900 underline decoration-paper-400 underline-offset-4 hover:decoration-ink-900"
                >
                  {shortenHash(receipt.hash, 20)}
                </a>
                <CopyLink value={receipt.hash} />
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-500">Ledger</dt>
              <dd className="tabular mt-1 font-mono text-xs text-ink-700">
                {receipt.ledger.toLocaleString('en-US')}
              </dd>
            </div>
          </dl>

          <Button
            variant="outline"
            size="sm"
            className="mt-5"
            onClick={() => {
              setAmount('');
              setMessage('');
              onReset();
            }}
          >
            Leave another
          </Button>
        </div>
      </Panel>
    );
  }

  /* --------------------------------------------------------------- */
  /* Form                                                             */
  /* --------------------------------------------------------------- */
  return (
    <Panel title="Leave a tip">
      {isOwner ? (
        <Notice tone="info" title="This is your own jar.">
          Share the link so other people can tip it — you cannot tip yourself.
        </Notice>
      ) : !connected ? (
        <div>
          <p className="text-sm text-ink-700">
            Connect a Stellar wallet to leave a tip. Your key stays in the wallet — Lantern
            only asks it to sign.
          </p>
          <Button className="mt-4" onClick={onConnect}>
            Connect wallet
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-5">
          <div>
            <span className="text-xs font-medium text-ink-500">Amount</span>
            <div className="mt-2 flex flex-wrap gap-2">
              {TIP_PRESETS.map((preset) => {
                const selected = amount === String(preset);
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAmount(String(preset))}
                    disabled={isBusy}
                    aria-pressed={selected}
                    className={`tabular rounded-full border px-4 py-2 text-sm transition disabled:opacity-50 ${
                      selected
                        ? 'border-ink-900 bg-ink-900 text-paper-50'
                        : 'border-paper-300 bg-paper-100 text-ink-700 hover:border-ink-900'
                    }`}
                  >
                    {preset} XLM
                  </button>
                );
              })}
            </div>
          </div>

          <Field
            label="Or enter an amount"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            placeholder="0.00"
            inputMode="decimal"
            disabled={isBusy}
            className="tabular font-mono"
            hint={
              balance?.funded ? (
                <span>
                  You can send up to{' '}
                  <button
                    type="button"
                    onClick={() => setAmount(balance.spendable)}
                    className="underline decoration-paper-400 underline-offset-2 hover:decoration-ink-900"
                  >
                    {formatXlm(balance.spendable)} XLM
                  </button>{' '}
                  — the rest is Stellar's locked minimum balance.
                </span>
              ) : undefined
            }
          />

          <Field
            label="Message (optional)"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="Nice work!"
            disabled={isBusy}
            error={memoOver ? 'Too long for a Stellar memo.' : undefined}
            hint={`${memoUsed}/${MEMO_MAX_BYTES} bytes — stored on-chain as the transaction memo.`}
          />

          <Button type="submit" size="lg" className="w-full" disabled={isBusy || memoOver}>
            {isBusy ? 'Sending…' : 'Send tip'}
          </Button>

          {activeIndex >= 0 ? (
            <div role="status" aria-live="polite">
              <p className="text-sm text-ink-700 animate-soft-pulse">
                {TIP_STAGE_LABEL[stage]}
              </p>
              <ol className="mt-2 flex gap-1.5">
                {TIP_PROGRESS.map((step, index) => (
                  <li
                    key={step}
                    aria-label={TIP_STAGE_LABEL[step]}
                    className={`h-1 flex-1 rounded-full ${
                      index <= activeIndex ? 'bg-ink-900' : 'bg-paper-300'
                    }`}
                  />
                ))}
              </ol>
            </div>
          ) : null}

          {stage === 'failed' && error ? (
            <Notice tone="error" title={error.message}>
              {error.detail}
            </Notice>
          ) : null}
        </form>
      )}
    </Panel>
  );
}
