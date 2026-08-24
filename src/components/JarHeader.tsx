import Panel from './ui/Panel';
import Notice, { Loading } from './ui/Notice';
import CopyLink from './CopyLink';
import Button from './ui/Button';
import { EXPLORER_ACCOUNT } from '../config';
import { formatXlm, shortenAddress } from '../utils/format';
import type { BalanceSummary, LoadError } from '../types';

interface Props {
  address: string;
  isOwner: boolean;
  balance: BalanceSummary | null;
  totalReceived: string;
  supporterCount: number;
  loading: boolean;
  error: LoadError | null;
  funding: boolean;
  onFund: () => void;
  onRefresh: () => void;
}

function Figure({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <p className="tabular font-display text-2xl text-ink-900 sm:text-3xl">{value}</p>
      <p className="mt-0.5 text-xs text-ink-500">{label}</p>
    </div>
  );
}

/**
 * The jar's identity and what it has collected.
 *
 * The owner sees the same figures a visitor does — there is nothing private
 * here, since a Stellar balance is public anyway. What changes is the framing
 * ("your jar" versus whose jar it is) and the activation prompt.
 */
export default function JarHeader({
  address,
  isOwner,
  balance,
  totalReceived,
  supporterCount,
  loading,
  error,
  funding,
  onFund,
  onRefresh,
}: Props) {
  return (
    <Panel
      action={
        <Button variant="quiet" size="sm" onClick={onRefresh}>
          Refresh
        </Button>
      }
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs uppercase tracking-[0.14em] text-ink-500">
            {isOwner ? 'Your jar' : 'Tip jar'}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <a
              href={EXPLORER_ACCOUNT(address)}
              target="_blank"
              rel="noreferrer"
              title={address}
              className="break-key font-mono text-sm text-ink-900 underline decoration-paper-400 underline-offset-4 hover:decoration-ink-900"
            >
              {shortenAddress(address, 8, 8)}
            </a>
            <CopyLink value={address} label="Copy" />
          </div>
        </div>
      </div>

      <div className="mt-6">
        {loading && !balance ? (
          <Loading message="Reading the jar…" />
        ) : error ? (
          <Notice tone="error" title={error.message}>
            {error.kind === 'network'
              ? 'The Horizon endpoint could not be reached.'
              : null}
          </Notice>
        ) : balance && !balance.funded ? (
          <Notice tone="warning" title="This jar is not active yet.">
            {isOwner ? (
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <span>
                  Stellar accounts need a minimum balance before they can hold funds.
                </span>
                <Button size="sm" onClick={onFund} loading={funding}>
                  Fund with Friendbot
                </Button>
              </div>
            ) : (
              <span>
                The first tip will activate it, and must be at least 1 XLM.
              </span>
            )}
          </Notice>
        ) : (
          <dl className="grid grid-cols-2 gap-6 sm:grid-cols-3">
            <Figure value={`${formatXlm(totalReceived)} XLM`} label="Tips received" />
            <Figure value={String(supporterCount)} label={supporterCount === 1 ? 'Supporter' : 'Supporters'} />
            {balance ? (
              <Figure value={`${formatXlm(balance.xlm)} XLM`} label="Jar balance" />
            ) : null}
          </dl>
        )}
      </div>
    </Panel>
  );
}
