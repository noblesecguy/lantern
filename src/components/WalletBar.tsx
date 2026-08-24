import Button from './ui/Button';
import CopyLink from './CopyLink';
import { shortenAddress } from '../utils/format';

interface Props {
  address: string | null;
  connecting: boolean;
  error: string | null;
  onConnect: () => void;
  onDisconnect: () => void;
}

export default function WalletBar({
  address,
  connecting,
  error,
  onConnect,
  onDisconnect,
}: Props) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {address ? (
        <>
          <span
            title={address}
            className="rounded-full border border-paper-300 bg-paper-50 px-3 py-1.5 font-mono text-xs text-ink-700"
          >
            {shortenAddress(address, 5, 5)}
          </span>
          <CopyLink value={address} label="Copy address" />
          <Button variant="quiet" size="sm" onClick={onDisconnect}>
            Disconnect
          </Button>
        </>
      ) : (
        <Button size="sm" onClick={onConnect} loading={connecting}>
          Connect wallet
        </Button>
      )}

      {error ? (
        <p role="alert" className="w-full text-right text-xs text-rust-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
