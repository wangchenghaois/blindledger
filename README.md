# BlindLedger — prove you're solvent. Keep your books private.

**Confidential solvency & risk-policy attestations for private funds on BNB Chain, built with Zama's FHEVM.**

Private credit funds, tokenized RWA pools and DAO treasuries need to prove three things to lenders:
their assets cover their liabilities, they hold enough liquid assets, and no single custodian is too
concentrated. Publishing a balance sheet on-chain leaks every position, counterparty and trade size.
BlindLedger proves all three rules **on encrypted data** with fully homomorphic encryption, and reveals
exactly **one KMS-verified bit** — pass or fail.

> **BNB Chain Privacy Hackathon · Zama track — Confidential Onchain Finance**

| | |
|---|---|
| **Live app (demo + public verifier)** | **https://wangchenghaois.github.io/blindledger/** |
| **Source code** | https://github.com/wangchenghaois/blindledger |
| **Contract (BNB Smart Chain testnet, chainId 97)** | [`0x71d391d58e4bf077f76c2e449bae1bb75324a129`](https://testnet.bscscan.com/address/0x71d391d58e4bf077f76c2e449bae1bb75324a129) |
| **Live demo evidence** | [docs/EVIDENCE.md](docs/EVIDENCE.md) (every transaction on BscScan testnet) |
| **Demo Mode** | Open the live app — 5 testnet burner roles, **no wallet needed** |

---

## Try it in 3 minutes (no wallet)

Open the live app. It starts in **Demo Mode** with five testnet-only burner wallets (Fund Manager,
Custodian A/B/C, Auditor). Every action is a real BNB testnet transaction; decryption goes through
Zama's KMS relayer.

1. **Verify a published fund.** Pick **Northwind Credit Fund I** (`#1`, Published · PASS).
   - As **Fund Manager** or **Auditor**, press **Decrypt totals & checks** in the *Encrypted totals* card:
     totals (14,500,000.00 assets / 9,500,000.00 liquid / 9,000,000.00 liabilities) and all policy
     checks decrypt live through Zama's KMS.
   - Press **Try decrypt** on a custodian line → *Refused by Zama KMS: this account is not authorized
     to decrypt that value.* The ACL is enforced on-chain.
   - Switch to **Custodian A** → **Decrypt my lines** works for its own cash line (6,000,000.00);
     totals and other custodians are refused.
2. **Play the full flow yourself.** Pick **Harbour Bridge Trade Finance SPV** (`#3`, Setup).
   - As **Custodian A** submit cash `3000000`; as **Custodian B** submit liquid securities `2000000`;
     as **Custodian C** submit other assets `5000000` (the app shows these demo hints).
   - As **Fund Manager** submit encrypted liabilities `4000000` → press **Attest** (three checks computed
     under FHE) → press **Publish the verdict** (publishes only the overall bit, fetches the KMS proof and
     finalises it on-chain). Expected verdict: **PASS**.
   - As **Auditor**, decrypt the totals and the three checks; try a custodian line and watch the KMS refuse.
3. **Check the public record.** Open **Verify a fund** (`#/verify/1`) — no wallet, no permit: it reads
   `getAttestation(fundId)` and `isCompliant(fundId)` straight from the chain.

You can also create your own fund room as Fund Manager in Demo Mode, or connect your own wallet
(MetaMask) on BNB Smart Chain testnet.

---

## The problem

A private credit fund wants to borrow from a DeFi lender on BNB Chain. The lender needs assurance that
the fund is solvent and liquid. Today the fund has two bad options:

- **Publish everything on-chain** → positions, custodian relationships, leverage and trade sizes become
  public forever (competitors, front-runners, counterparties).
- **Keep books off-chain** → the lender must trust a PDF, and other contracts cannot consume the result.

BlindLedger turns the fund's books into an on-chain **confidential attestation**: the rules are public,
the inputs are encrypted from mutually distrusting custodians, the arithmetic runs under FHE, and any
contract can read the final bit.

## How it works

1. **Custodians encrypt & submit.** Each whitelisted custodian encrypts three asset buckets — cash &
   stablecoins, liquid securities, other assets — in the browser using Zama's public FHE key + input
   proof. The manager encrypts total liabilities. The chain stores only `euint64` ciphertext handles.
2. **`attest()` computes under FHE.** The contract derives total assets and liquid assets and evaluates:
   - **Solvency:** `totalAssets ≥ totalLiabilities`
   - **Liquidity:** `(cash + liquid) × 10,000 ≥ totalLiabilities × minLiquidityBps`
   - **Concentration:** for every submitting custodian, `custodianTotal × 10,000 ≤ totalAssets × maxConcentrationBps`
   - `overallOk = solvencyOk ∧ liquidityOk ∧ concentrationOk`
   using `FHE.add`, `FHE.mul`, `FHE.ge`, `FHE.le`, `FHE.and`. Inputs freeze afterwards.
3. **`publish()` + `finalizePublish()` reveal exactly one bit.** `publish()` marks only `overallOk` as
   publicly decryptable. A client fetches the verdict and KMS proof from Zama's relayer;
   `finalizePublish()` verifies the signature on-chain with `FHE.checkSignatures` and stores
   `(published, compliant, publishedAt)`. Any protocol can now call `isCompliant(fundId)`.

```solidity
interface IBlindLedger {
    function isCompliant(uint256 fundId) external view returns (bool);
}
```

### Privacy model in one table

| Data | Custodian | Manager | Auditor | Public |
|---|---|---|---|---|
| Own asset lines (3 buckets) | ✓ own only | ✗ | ✗ | ✗ |
| Other custodians' lines | ✗ | ✗ | ✗ | ✗ |
| Asset-class buckets, total assets, liquid assets, total liabilities | ✗ | ✓ after attest | ✓ after attest | ✗ |
| Policy checks (solvency, liquidity, concentration) | ✗ | ✓ after attest | ✓ after attest | ✗ |
| Overall verdict (1 bit, published) | ✓ | ✓ | ✓ | ✓ after publish |
| Fund name, thresholds, participants, timestamps | ✓ | ✓ | ✓ | ✓ |

Full details, including what leaks and what we do **not** claim: [docs/PRIVACY_MODEL.md](docs/PRIVACY_MODEL.md).

---

## Deployed contracts & demo funds (BNB Smart Chain testnet, chainId 97)

- **Contract:** `0x71d391d58e4bf077f76c2e449bae1bb75324a129` — source verified on
  [BscScan testnet](https://testnet.bscscan.com/address/0x71d391d58e4bf077f76c2e449bae1bb75324a129).
- **Fund #1 — Northwind Credit Fund I:** fully seeded (3 custodians, 14 txs), attested, verdict published:
  **PASS**. Policy: liquidity ≥ 80%, concentration ≤ 50%.
- **Fund #2 — Meridian Trade Finance SPV:** completed live through the web app (encrypted submissions,
  attest, publish, finalize): **PASS**. Policy: liquidity ≥ 60%, concentration ≤ 60%.
- **Fund #3 — Harbour Bridge Trade Finance SPV:** whitelisted custodians + auditor, left in *Setup* for
  the interactive Demo Mode walkthrough.

Transaction-by-transaction evidence: [docs/EVIDENCE.md](docs/EVIDENCE.md). Re-verify without a private key:

```bash
node scripts/verify-state.mjs
```

---

## Repository layout

```
contracts/
  BlindLedgerAttestation.sol     # the FHEVM contract (attestation registry)
test/
  BlindLedgerAttestation.ts      # 15 Hardhat tests (policy logic, ACL, KMS publication)
scripts/
  generate-wallets.mjs           # fresh testnet deployer + 5 Demo Mode burner wallets
  deploy.mjs                     # deploy to BSC testnet, write deployments/bsc-testnet.json
  seed-demo.mjs                  # seed fund #1 (full flow) & fund #2 (setup) with real FHE txs
  collect-evidence.mjs           # rebuild per-fund tx evidence from contract logs
  export-frontend.mjs            # export ABI + deployment + demo accounts into web/
  verify-state.mjs               # read on-chain state (no keys needed)
  verify-sourcify.mjs            # verify the deployed source on Sourcify (also submits to BscScan; no API key)
  write-evidence-doc.mjs         # generate docs/EVIDENCE.md
web/                             # Vite + React + TypeScript app (Demo Mode + public verifier)
  src/lib/zama.ts                # Zama SDK: encrypt, user-decrypt, public-decrypt
  src/lib/wallet.tsx             # Demo Mode burner signers + injected wallet
  src/components/ActionsPanel.tsx  # role-specific write actions
  src/components/StatePanel.tsx    # encrypted state, decrypt & ACL probes, evidence
  src/components/HowItWorks.tsx    # privacy model, formulas, limits
  src/components/VerifyView.tsx    # wallet-free public verification page
docs/
  ARCHITECTURE.md  PRIVACY_MODEL.md  LIMITATIONS.md  EVIDENCE.md
  DEMO_SCRIPT.md   VIDEO_SCRIPT.md   X_THREAD.md     SUBMISSION.md
```

## Quick start (local)

Requirements: Node.js ≥ 22.23.4, npm ≥ 10.

```bash
# 1) contracts
npm install
npm run compile
npm test                      # 15 Hardhat 3 tests on the FHEVM cleartext stack

# 2) web app (dev)
cd web
npm install
npm run dev                   # http://localhost:5173  (reads the deployed BSC testnet contract)

# 3) production build
npm run build                 # static bundle in web/dist
```

### Deploying your own copy to BSC testnet

```bash
cp .env.example .env          # then edit .env (never commit it)
node scripts/generate-wallets.mjs   # generates a fresh deployer + 5 testnet-only demo wallets
#   -> fund the DEPLOYER address with tBNB:
#      official Telegram support bot @bnbchain_official_bot:
#      "I would like to get tBNB to my wallet 0x..."   (no mainnet balance required)
node scripts/deploy.mjs             # deploy BlindLedgerAttestation
node scripts/verify-sourcify.mjs    # verify source on Sourcify — exact match; Sourcify also submits it to BscScan
#   (alternative: npm run verify:bscTestnet -- <address> with ETHERSCAN_API_KEY in .env)
node scripts/seed-demo.mjs          # seed fund #1 (full flow) + fund #2 (setup)
node scripts/collect-evidence.mjs   # rebuild per-fund evidence from logs
node scripts/export-frontend.mjs    # write ABI + deployment + demo accounts into web/
node scripts/write-evidence-doc.mjs # regenerate docs/EVIDENCE.md
```

Frontend deployment: push to `main`; `.github/workflows/deploy-pages.yml` builds `web/` and publishes it
to GitHub Pages. `vite.config.ts` uses a relative base so it also works under a project sub-path.

## Test coverage (15 tests, `npm test`)

- Fund creation & policy validation; manager-only custodian / auditor management (max 5 custodians,
  ≥ 2 submitting custodians required before attest).
- Encrypted asset submissions by whitelisted custodians; resubmission replaces (no double counting);
  manager-only encrypted liabilities; frozen inputs after `attest()`.
- Policy logic: passing demo fund, solvency failure, liquidity failure, concentration failure, equality
  at every threshold.
- ACL privacy: a custodian decrypts only its own lines (manager, auditor, other custodians and outsiders
  are refused); only manager + auditor decrypt aggregates; outsiders are refused.
- Publication: only the overall bit becomes publicly decryptable; KMS proof verified on-chain; forged
  verdict rejected; double finalize rejected; FAIL verdict published correctly.

Gas measured on BSC testnet: deploy 2,650,024 · submitAsset 437k–489k · setLiabilities 316,640 ·
attest (3 custodians) 1,328,802 · publish 87,786 · finalizePublish 381,051.

## Tech stack

- **Contracts:** Solidity 0.8.27, `@fhevm/solidity` 0.14.9, `ZamaMultiChainConfig` (BSC testnet preset),
  Hardhat 3 + `@fhevm/hardhat-plugin-v3`.
- **Web:** Vite + React 19 + TypeScript, viem, `@zama-fhe/sdk` 3.10 (`bscTestnet` preset, web relayer),
  `@fontsource` (Fraunces + Inter). No backend, no database.
- **Hosting:** GitHub Pages (static), GitHub Actions CI.

## Honest limitations (short list — full list in [docs/LIMITATIONS.md](docs/LIMITATIONS.md))

- Addresses, timing and which step ran are public; only amounts are encrypted.
- Inputs are self-reported by custodians; the contract proves arithmetic over what was submitted, not
  real-world custody.
- ACL grants cannot be revoked for handles already shared; the auditor is frozen at attest time.
- Publishing a verdict is a fact about the policy: a PASS under a strict rule itself reveals something.
- Trust assumptions: Zama's relayer/KMS and the FHEVM protocol. This is an **unaudited testnet prototype**
  built for the hackathon.
- Demo Mode burner private keys are intentionally embedded in the public bundle. They hold testnet tBNB
  only — never send real assets to them.

## Hackathon submission map (Zama track)

| Requirement | Where |
|---|---|
| Functioning BSC testnet deployment + live web demo | contract `0x71d3…a129`, app link above, funds #1–#3 |
| Smart contract + frontend code + docs | this repository, `contracts/`, `web/`, `docs/` |
| 3-minute video pitch | [docs/VIDEO_SCRIPT.md](docs/VIDEO_SCRIPT.md) (recording script) |
| X thread / article introducing the project | [docs/X_THREAD.md](docs/X_THREAD.md) |
| Explains what stays encrypted and who can decrypt it | [docs/PRIVACY_MODEL.md](docs/PRIVACY_MODEL.md), in-app *How it works* |
| Evidence / reproduction | [docs/EVIDENCE.md](docs/EVIDENCE.md), `npm test`, `scripts/verify-state.mjs` |

## Team & disclosure

Built for the **BNB Chain Privacy Hackathon** (Zama — Confidential Onchain Finance track) by
**wangchenghaois** with an AI coding agent as co-builder. Contract, tests, scripts and frontend were
written and deployed during the hackathon. Demo Mode wallets are testnet-only; no real funds are involved.

## License

MIT — see [LICENSE](LICENSE).
