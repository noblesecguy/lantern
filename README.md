# Lantern

A shareable tip jar for creators, built on the **Stellar Testnet**.

A creator opens Lantern, connects a wallet, and shares their jar link. Anyone with that link
can see what the jar has collected and leave a tip in XLM, with a short message that travels
on-chain as the transaction memo. The supporter list is rebuilt entirely from public ledger
data — Lantern stores nothing off-chain.

Keys never leave the wallet. Lantern builds an unsigned transaction, hands it over for
signing, and submits the result.

---

## Screenshots

> Capture these from `npm run dev` and save them into `docs/screenshots/`.

| Shot | File | What to show |
|---|---|---|
| Wallet connected | `docs/screenshots/wallet-connected.png` | Header with the abbreviated address and Disconnect visible |
| Balance displayed | `docs/screenshots/balance.png` | Jar header showing tips received, supporters and jar balance |
| Tip in flight | `docs/screenshots/sending.png` | The staged progress bar mid-send |
| Successful transaction | `docs/screenshots/tip-sent.png` | The receipt panel with amount, transaction hash and ledger |

---

## Quick start

```bash
npm install
cp .env.example .env    # optional — the defaults are already Testnet
npm run dev
```

Open the printed URL. Connect a wallet to open your own jar, or append `?jar=G…` to view
somebody else's.

### Requirements

- Node.js 20 or newer
- The [Freighter](https://freighter.app) extension, or any wallet the kit supports —
  needed to *send* a tip. Viewing a jar needs no wallet at all.

### Funding a Testnet wallet

A brand-new Stellar account holds nothing and cannot receive payments until it is activated.
Lantern handles both sides of this:

- **Your own jar**: when the connected account is unfunded, the jar header offers a
  **Fund with Friendbot** button.
- **Someone else's jar**: the first tip to an unactivated jar is sent as a `create_account`
  operation instead of a `payment`, so tipping activates it. Stellar requires at least
  1 XLM for that, and the form says so before you try.

---

## How it works

### The jar is a URL

The jar address is read from the `?jar=` query parameter, falling back to `VITE_DEFAULT_JAR`
and then to the connected wallet. That ordering is deliberate: a shared link always wins, so
a visitor opening a creator's URL sees the creator's jar even while their own wallet is
connected.

### Balance, and why you cannot tip it all

Stellar locks a **minimum balance** on every account — `(2 + subentries) × 0.5 XLM` — which
can never be spent. The tip form shows the spendable figure and lets you click it to fill the
amount, so the reserve is explained rather than discovered when the network rejects a
transfer.

### Messages are memos

A supporter's message is written to the transaction's text memo, capped by Stellar at
**28 bytes**. The counter measures UTF-8 bytes rather than characters, because an emoji costs
four — counting characters would accept a message the network then rejects.

### Errors say what happened

| Condition | Message |
|---|---|
| `op_underfunded` | Not enough XLM to cover that tip. |
| `op_low_reserve` | That would drop your account below its minimum reserve. |
| `op_no_destination` | This jar has not been activated yet. |
| `tx_bad_seq` | Your transaction was out of date. Try again. |
| `tx_insufficient_fee` | Network fee too low. Try again. |
| Signature declined | You declined the transaction. |
| Transport failure | Could not reach the Stellar network. |

Result codes are read through `TransactionFailedError.getResultCodes()` rather than
`extras.result_codes`. The SDK types `result_codes.operations` as required, but Horizon omits
it whenever a transaction fails a transaction-level check such as `tx_bad_seq` — reading it
directly throws on exactly the failures most worth reporting clearly.

---

## Project layout

```
src/
├── components/    UI, with primitives in ui/
├── hooks/         useWallet · useJarAddress · useJar · useSendTip
├── services/      horizonService (reads) · tipService (sends) · walletService (kit)
├── utils/         format · amount
└── pages/         JarPage
```

No component imports the Stellar SDK. The code that can move funds lives in
`services/tipService.ts`, kept separate from the read-only `horizonService.ts` so it stays
small and reviewable.

`walletService.ts` is the only module touching the wallet kit. Version 2.5.0 is a static-class
rewrite and reads `localStorage` at import time, so it is loaded dynamically — that also makes
it the single place tests need to mock.

---

## Scripts

```bash
npm run dev        # development server
npm run build      # typecheck + production build
npm run lint       # ESLint
npm test           # 43 unit tests
npm run verify     # live checks against Testnet Horizon
```

---

## Testing

Unit tests cover the paths where a mistake costs money or misreports a balance: amount
parsing and its 7-decimal limit, exact decimal summing, memo byte measurement, reserve
arithmetic, destination resolution, and the full Horizon result-code mapping table.

```bash
npm test
```

### Live verification

Mocked responses cannot catch a wrong record shape, so `npm run verify` runs the shipped
service modules against the real network:

```bash
npm run verify                              # read-only checks
SEND_SECRET=S… npm run verify               # also sends a real tip
```

With a funded secret key it generates a fresh jar, tips it (activating it via
`create_account`), then reads the tip back off the ledger and asserts the sender, amount and
memo all round-trip. It finishes by attempting an over-balance tip and asserting it maps to
the right message.

Sample run:

```
4. Reading tips back off the ledger
  [PASS] first tip to a new jar selects create_account
  [PASS] tip submitted and confirmed — hash 942041a5ab63… in ledger 4307620
  [PASS] the jar is now active with the tipped amount — 2.5000000 XLM
  [PASS] the memo is read back as the supporter message — thanks for the work
  [PASS] an over-balance tip maps to the insufficient-balance message
```

---

## Environment

| Variable | Default | Purpose |
|---|---|---|
| `VITE_HORIZON_URL` | `https://horizon-testnet.stellar.org` | Horizon endpoint |
| `VITE_NETWORK_PASSPHRASE` | `Test SDF Network ; September 2015` | Network |
| `VITE_FRIENDBOT_URL` | `https://friendbot.stellar.org` | Testnet funding |
| `VITE_DEFAULT_JAR` | *(blank)* | Jar to show when no `?jar=` is present |

Pointing `VITE_HORIZON_URL` at Mainnet raises a visible banner — Lantern is built for
Testnet, where tips cost nothing real.
