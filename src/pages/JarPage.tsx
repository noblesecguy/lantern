import { useCallback, useState } from 'react';
import WalletBar from '../components/WalletBar';
import JarHeader from '../components/JarHeader';
import TipForm from '../components/TipForm';
import SupporterList from '../components/SupporterList';
import SharePanel from '../components/SharePanel';
import JarPicker from '../components/JarPicker';
import Notice from '../components/ui/Notice';
import { useWallet } from '../hooks/useWallet';
import { useJarAddress } from '../hooks/useJarAddress';
import { useJar } from '../hooks/useJar';
import { useSendTip, type TipRequest } from '../hooks/useSendTip';
import { fundWithFriendbot } from '../services/horizonService';
import { IS_MAINNET } from '../config';

export default function JarPage() {
  const wallet = useWallet();
  const jar = useJarAddress(wallet.address);
  const jarData = useJar(jar.address);
  const tip = useSendTip(wallet.address);

  const [funding, setFunding] = useState(false);
  const [fundError, setFundError] = useState<string | null>(null);

  /** A landed tip changes the balance and the supporter list, so both refresh. */
  const handleSend = useCallback(
    async (request: TipRequest) => {
      const sent = await tip.send(request, jarData.balance);
      if (sent) jarData.refresh();
    },
    [tip, jarData],
  );

  const handleFund = useCallback(async () => {
    if (!jar.address) return;
    setFunding(true);
    setFundError(null);
    try {
      await fundWithFriendbot(jar.address);
      jarData.refresh();
    } catch (error) {
      setFundError(error instanceof Error ? error.message : 'Friendbot request failed.');
    } finally {
      setFunding(false);
    }
  }, [jar.address, jarData]);

  return (
    <div className="min-h-screen">
      {IS_MAINNET ? (
        <div className="bg-rust-100 px-4 py-2 text-center text-xs text-rust-700">
          VITE_HORIZON_URL points at Mainnet. Lantern is built for Testnet, and tips here
          would move real funds.
        </div>
      ) : null}

      <header className="border-b border-paper-300">
        <div className="mx-auto max-w-4xl px-4 py-5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl text-ink-900">Lantern</h1>
              <p className="text-xs text-ink-500">
                A tip jar for creators · Stellar Testnet
              </p>
            </div>
            <WalletBar
              address={wallet.address}
              connecting={wallet.connecting}
              error={wallet.error}
              onConnect={wallet.connect}
              onDisconnect={wallet.disconnect}
            />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-5 px-4 py-6 sm:px-6 sm:py-8">
        {!jar.address ? (
          <JarPicker onOpen={jar.setJar} />
        ) : (
          <>
            <JarHeader
              address={jar.address}
              isOwner={jar.isOwner}
              balance={jarData.balance}
              totalReceived={jarData.totalReceived}
              supporterCount={jarData.supporterCount}
              loading={jarData.loading}
              error={jarData.error}
              funding={funding}
              onFund={handleFund}
              onRefresh={jarData.refresh}
            />

            {fundError ? <Notice tone="error" title={fundError} /> : null}

            <div className="grid gap-5 lg:grid-cols-2">
              <TipForm
                jar={jar.address}
                isOwner={jar.isOwner}
                connected={wallet.address !== null}
                balance={jarData.balance}
                stage={tip.stage}
                error={tip.error}
                receipt={tip.receipt}
                isBusy={tip.isBusy}
                onConnect={wallet.connect}
                onSend={handleSend}
                onReset={tip.reset}
              />
              <SharePanel shareLink={jar.shareLink} address={jar.address} />
            </div>

            <SupporterList tips={jarData.tips} loading={jarData.loading} />
          </>
        )}
      </main>

      <footer className="border-t border-paper-300 px-4 py-8 text-center text-xs text-ink-500">
        Built on the Stellar Testnet. Your key stays in your wallet — Lantern only ever asks
        it to sign.
      </footer>
    </div>
  );
}
