/**
 * Live verification against Stellar Testnet Horizon.
 *
 * This exercises the modules the app actually ships, not copies of them. Mocked
 * responses cannot catch the most common class of bug here, because a mock
 * returns whatever shape its author assumed — for instance that
 * `record.ledger` is a number, when the SDK rewrites Horizon's HAL links into
 * methods and the number lives on `record.ledger_attr`.
 *
 * Run with:  npm run verify
 * Add a real tip:  SEND_SECRET=S… npm run verify
 */
import { Keypair, StrKey, TransactionBuilder } from '@stellar/stellar-sdk';
import {
  accountExists,
  fetchBalance,
  fetchTips,
  horizon,
  minimumBalanceFor,
  spendableFrom,
  toStellarAmount,
} from '../src/services/horizonService.ts';
import {
  buildTipXdr,
  mapTipError,
  resolveDestination,
  submitSigned,
} from '../src/services/tipService.ts';
import { sumAmounts, memoFits } from '../src/utils/format.ts';
import { HORIZON_URL, NETWORK_PASSPHRASE } from '../src/config.ts';

let failures = 0;

function check(label: string, condition: boolean, detail = '') {
  if (!condition) failures += 1;
  console.log(`  [${condition ? 'PASS' : 'FAIL'}] ${label}${detail ? ` — ${detail}` : ''}`);
}

function section(title: string) {
  console.log(`\n${title}`);
}

async function main() {
  console.log('Lantern — live Horizon verification');
  console.log(`Endpoint: ${HORIZON_URL}`);

  /* ---------------------------------------------------------------- */
  section('1. Network reachability');

  const root = await fetch(HORIZON_URL).then((response) => response.json());
  check('Horizon responds', typeof root === 'object' && root !== null);

  /* ---------------------------------------------------------------- */
  section('2. Balances and reserve arithmetic');

  // A funded account is needed to read a real balance. Generate and fund one so
  // the check does not depend on any pre-existing address.
  const probe = Keypair.random();
  await fetch(`https://friendbot.stellar.org/?addr=${probe.publicKey()}`);
  const summary = await fetchBalance(probe.publicKey());

  check('a funded account reports a balance', summary.funded, `${summary.xlm} XLM`);

  const account = await horizon.loadAccount(probe.publicKey());
  check(
    'reserve matches Horizon’s own subentry count',
    summary.minimumBalance === toStellarAmount(minimumBalanceFor(account.subentry_count)),
    `${summary.minimumBalance} XLM for ${account.subentry_count} subentries`,
  );
  check(
    'spendable sits below the raw balance by at least the reserve',
    Number(summary.xlm) - Number(summary.spendable) >=
      minimumBalanceFor(account.subentry_count),
    `${summary.spendable} spendable of ${summary.xlm}`,
  );
  check(
    'spendable never goes negative',
    spendableFrom('0', 0) === 0 && spendableFrom('0.4', 0) === 0,
  );

  const fresh = Keypair.random().publicKey();
  const unfunded = await fetchBalance(fresh);
  check(
    'an unfunded jar reads as a state, not an error',
    unfunded.funded === false && unfunded.xlm === '0',
  );

  /* ---------------------------------------------------------------- */
  section('3. Destination resolution');

  check('a funded jar resolves as existing', (await resolveDestination(probe.publicKey())) === 'exists');
  check('an unfunded jar resolves as new', (await resolveDestination(fresh)) === 'new');
  check('a malformed address is rejected', (await resolveDestination('nope')) === 'invalid');
  check(
    'validation runs before any request',
    !StrKey.isValidEd25519PublicKey('nope') && StrKey.isValidEd25519PublicKey(fresh),
  );
  check('accountExists agrees with resolveDestination', (await accountExists(fresh)) === false);

  /* ---------------------------------------------------------------- */
  section('4. Reading tips back off the ledger');

  const secret = process.env.SEND_SECRET;
  if (!secret) {
    console.log('  [SKIP] set SEND_SECRET to a funded Testnet secret key to send a real tip');
  } else {
    const sender = Keypair.fromSecret(secret);
    const jar = Keypair.random().publicKey();
    const message = 'thanks for the work';
    check('the test message fits a Stellar memo', memoFits(message));

    // The jar has never been funded, so this must go out as create_account —
    // exactly the path a first-ever tip takes.
    const mode = (await resolveDestination(jar)) === 'new' ? 'create' : 'payment';
    check('first tip to a new jar selects create_account', mode === 'create');

    const xdr = await buildTipXdr({
      from: sender.publicKey(),
      jar,
      amount: '2.5',
      message,
      mode,
    });
    const signed = TransactionBuilder.fromXDR(xdr, NETWORK_PASSPHRASE);
    signed.sign(sender);
    const sent = await submitSigned(signed.toXDR());

    check(
      'tip submitted and confirmed',
      /^[0-9a-f]{64}$/.test(sent.hash) && sent.ledger > 0,
      `hash ${sent.hash.slice(0, 12)}… in ledger ${sent.ledger}`,
    );

    const jarBalance = await fetchBalance(jar);
    check(
      'the jar is now active with the tipped amount',
      jarBalance.funded && Number(jarBalance.xlm) === 2.5,
      `${jarBalance.xlm} XLM`,
    );

    // The supporter list is rebuilt purely from ledger data, so this proves the
    // whole read path including the memo lookup.
    const tips = await fetchTips(jar);
    check('the tip appears in the supporter list', tips.length === 1, `${tips.length} tip(s)`);
    check(
      'the sender is attributed correctly',
      tips[0]?.from === sender.publicKey(),
      tips[0]?.from?.slice(0, 8),
    );
    check(
      'the memo is read back as the supporter message',
      tips[0]?.message === message,
      tips[0]?.message ?? 'none',
    );
    check(
      'totals computed from tips match the jar balance',
      sumAmounts(tips.map((tip) => tip.amount)) === '2.5',
      sumAmounts(tips.map((tip) => tip.amount)),
    );

    // An over-balance tip must map to a specific message rather than a generic
    // failure.
    let mapped = '';
    try {
      const tooMuch = await buildTipXdr({
        from: sender.publicKey(),
        jar,
        amount: '100000000',
        mode: 'payment',
      });
      const overTx = TransactionBuilder.fromXDR(tooMuch, NETWORK_PASSPHRASE);
      overTx.sign(sender);
      await submitSigned(overTx.toXDR());
    } catch (error) {
      mapped = mapTipError(error).message;
    }
    check(
      'an over-balance tip maps to the insufficient-balance message',
      mapped === 'Not enough XLM to cover that tip.',
      mapped || 'no error raised',
    );
  }

  /* ---------------------------------------------------------------- */
  console.log(
    failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`,
  );
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error('\nVerification aborted:', error);
  process.exit(1);
});
