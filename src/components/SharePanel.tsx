import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import Panel from './ui/Panel';
import CopyLink from './CopyLink';

interface Props {
  shareLink: string;
  address: string;
}

/**
 * The share surface: a QR code and a copyable link.
 *
 * The QR encodes the *share link* rather than the raw address, so scanning it
 * opens the jar page — which is the thing worth sharing. The address is offered
 * separately for anyone who wants to pay from a wallet directly.
 */
export default function SharePanel({ shareLink, address }: Props) {
  const [svg, setSvg] = useState<string | null>(null);

  useEffect(() => {
    if (!shareLink) return;
    let cancelled = false;

    void QRCode.toString(shareLink, {
      type: 'svg',
      margin: 1,
      // Tuned to the paper palette rather than pure black on white.
      color: { dark: '#1c1917', light: '#fdfbf7' },
    })
      .then((markup) => {
        if (!cancelled) setSvg(markup);
      })
      .catch(() => {
        // A failed render just means no QR; the link below still works.
        if (!cancelled) setSvg(null);
      });

    return () => {
      cancelled = true;
    };
  }, [shareLink]);

  return (
    <Panel title="Share this jar">
      <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
        {svg ? (
          <div
            aria-label="QR code linking to this jar"
            role="img"
            className="w-36 shrink-0 rounded-xl border border-paper-300 bg-paper-50 p-2 [&>svg]:h-auto [&>svg]:w-full"
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        ) : (
          <div className="size-36 shrink-0 rounded-xl border border-dashed border-paper-400" />
        )}

        <div className="min-w-0 flex-1">
          <p className="text-sm text-ink-700">
            Anyone with this link can leave a tip — no account needed to look.
          </p>

          <div className="mt-3 rounded-xl border border-paper-300 bg-paper-100 px-3 py-2">
            <p className="break-key font-mono text-xs text-ink-700">{shareLink}</p>
          </div>

          <div className="mt-2 flex flex-wrap gap-2">
            <CopyLink value={shareLink} label="Copy link" />
            <CopyLink value={address} label="Copy address" />
          </div>
        </div>
      </div>
    </Panel>
  );
}
