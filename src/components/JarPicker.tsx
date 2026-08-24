import { useState } from 'react';
import Panel from './ui/Panel';
import Field from './ui/Field';
import Button from './ui/Button';
import { isValidAddress } from '../services/horizonService';

interface Props {
  onOpen: (address: string) => void;
}

/**
 * The landing state when there is no jar to show — no `?jar=` parameter, no
 * configured default, and no connected wallet.
 */
export default function JarPicker({ onOpen }: Props) {
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | undefined>();

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = value.trim();
    if (!isValidAddress(trimmed)) {
      setError('That is not a valid Stellar account address.');
      return;
    }
    setError(undefined);
    onOpen(trimmed);
  }

  return (
    <Panel>
      <h2 className="font-display text-2xl text-ink-900">Open a tip jar</h2>
      <p className="mt-2 text-sm text-ink-700">
        Paste any Stellar Testnet address to view its jar, or connect your wallet to open
        your own.
      </p>

      <form onSubmit={submit} className="mt-5 space-y-4">
        <Field
          label="Jar address"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="G…"
          spellCheck={false}
          error={error}
          className="font-mono text-xs"
        />
        <Button type="submit">Open jar</Button>
      </form>
    </Panel>
  );
}
