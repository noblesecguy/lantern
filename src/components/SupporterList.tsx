import Panel from './ui/Panel';
import { Empty, Loading } from './ui/Notice';
import { EXPLORER_TX } from '../config';
import { formatXlm, relativeTime, shortenAddress } from '../utils/format';
import type { Tip } from '../types';

interface Props {
  tips: Tip[];
  loading: boolean;
}

/**
 * Who has tipped, most recent first.
 *
 * Messages come from the transaction memo, so this list is reconstructed
 * entirely from public ledger data — nothing is stored off-chain.
 */
export default function SupporterList({ tips, loading }: Props) {
  return (
    <Panel title="Recent supporters">
      {loading && tips.length === 0 ? (
        <Loading message="Looking for tips…" />
      ) : tips.length === 0 ? (
        <Empty>No tips yet. Share the link to get the first one.</Empty>
      ) : (
        <ul className="divide-y divide-paper-200">
          {tips.map((tip) => (
            <li key={tip.id} className="py-4 first:pt-0 last:pb-0">
              <div className="flex items-baseline justify-between gap-3">
                <span
                  title={tip.from}
                  className="font-mono text-sm text-ink-900"
                >
                  {shortenAddress(tip.from, 4, 4)}
                </span>
                <span className="tabular font-display text-lg text-ink-900">
                  {formatXlm(tip.amount)} XLM
                </span>
              </div>

              {tip.message ? (
                <p className="mt-2 border-l-2 border-paper-300 pl-3 text-sm italic text-ink-700">
                  “{tip.message}”
                </p>
              ) : null}

              <div className="mt-2 flex flex-wrap items-center gap-x-3 text-xs text-ink-500">
                <span>{relativeTime(tip.createdAt)}</span>
                <a
                  href={EXPLORER_TX(tip.transactionHash)}
                  target="_blank"
                  rel="noreferrer"
                  className="underline decoration-paper-400 underline-offset-2 hover:decoration-ink-900"
                >
                  View transaction
                </a>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
