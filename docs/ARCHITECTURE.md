# BlindLedger — Architecture

## 1. Overview

```
                         ┌──────────────────────────── browser (Vite + React) ───────────────────────────┐
                         │                                                                               │
  Custodian  ──encrypt──▶│  @zama-fhe/sdk  encrypt(euint64)  ── handle + input proof ──▶ viem writeContract │
  Manager    ───────────▶│                                                                               │
  Auditor    ◀─decrypt───│  @zama-fhe/sdk  decryption.decryptValues(handles)  ◀── EIP-712 permit ──▶ KMS │
  Anyone     ◀─verdict───│  @zama-fhe/sdk  decryption.decryptPublicValues([overallHandle]) → KMS proof  │
                         └───────────────────────────────────────────┬───────────────────────────────────┘
                                                                     │ BSC testnet RPC
                                                                     ▼
  ┌────────────────────────────────────── BlindLedgerAttestation.sol (ZamaMultiChainConfig) ─────────────────────────────────────┐
  │  Setup: createFund / setCustodian / setAuditor / submitAsset (FHE.fromExternal, FHE.add/sub) / setLiabilities              │
  │  Attest: FHE.add · FHE.mul · FHE.ge · FHE.le · FHE.and  →  ebool checks, aggregates; FHE.allow to manager + auditor          │
  │  Publish: FHE.makePubliclyDecryptable(overallOk) → PublishRequested(handle)                                                  │
  │  Finalize: FHE.checkSignatures([overallHandle], abi.encode(compliant), proof) → published/compliant/publishedAt            │
  └──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
                                                                     │
                                                                     ▼
                                            Zama FHEVM on BSC testnet (chainId 97)
                       ACL 0x9Adac…  ·  FHEVM executor 0x24f6…  ·  Input verifier 0xDd37…  ·  KMS verifier 0x1F7C…  ·  Relayer
```

No backend, no database, no indexer required: all application state is read from the contract.

## 2. Contract

`contracts/BlindLedgerAttestation.sol` — Solidity `0.8.27`, inherits `ZamaMultiChainConfig` (selects the
right FHEVM coprocessor addresses per chain, including BSC testnet 97 and Hardhat 31337), imports
`FHE`, `euint64`, `ebool`, `externalEuint64` from `@fhevm/solidity` 0.14.9.

### 2.1 Lifecycle

```
            createFund                 inputs collected                attest()               publish()          finalizePublish()
 (none) ───────────────▶  SETUP  ───────────────────────▶  SETUP  ───────────▶  ATTESTED  ─────────▶  PUBLISH_REQUESTED  ─────────▶  PUBLISHED
                          manager sets custodians,         custodians submit;      inputs frozen;        overallOk marked          plaintext verdict stored;
                          auditor; policy thresholds       manager sets            checks computed;      publicly decryptable;     isCompliant() readable
                                                           liabilities             ACL granted           KMS proof fetched
```

- Inputs are allowed only in `SETUP` (`require(!f.attested, "Already attested")`).
- `attest()` requires ≥ 2 submitting custodians and liabilities set.
- `publish()` requires `ATTESTED`; `finalizePublish()` requires `PUBLISH_REQUESTED` and reverts on replay.

### 2.2 State

| Variable | Type | Notes |
|---|---|---|
| `_fundCount` | `uint256` | fund ids start at 1 |
| `_funds[fundId]` | `Fund` | manager, auditor, name, thresholds, timestamps, flags, `result` plaintext, `custodians[]`, `bucketTotals[3]`, `totalAssets`, `liquidAssets`, `totalLiabilities`, 4 `ebool`s |
| `isCustodian[fundId][addr]` | `bool` | public whitelist flag |
| `custodianSubmitted[fundId][addr]` | `bool` | public flag (set on first submission) |
| `_everCustodian[fundId][addr]` | `bool` | internal — avoids duplicates in the custodian array |
| `_lines[fundId][custodian][bucket]` | `euint64` | encrypted line handles (only the custodian + contract are on the ACL) |
| `_custodianTotals[fundId][custodian]` | `euint64` | encrypted sum across buckets (contract only) |

### 2.3 External functions

| Function | Access | Effect |
|---|---|---|
| `createFund(name, minLiquidityBps, maxConcentrationBps)` | anyone | creates fund, caller = manager; thresholds validated `1..10_000`; name `1..64` bytes |
| `setCustodian(fundId, custodian, allowed)` | manager, pre-attest | add/remove; max 5 active; cannot be manager/auditor; cannot remove a custodian that already submitted |
| `setAuditor(fundId, auditor)` | manager, pre-attest | `address(0)` clears; cannot be manager or an active custodian |
| `submitAsset(fundId, bucket, externalEuint64, proof)` | whitelisted custodian, pre-attest | `FHE.fromExternal`; first submission adds to `bucketTotals[bucket]` and `_custodianTotals[custodian]`; resubmitting the same bucket **replaces** the previous amount (`FHE.sub` old, `FHE.add` new) |
| `setLiabilities(fundId, externalEuint64, proof)` | manager, pre-attest | stores/replaces `totalLiabilities` |
| `attest(fundId)` | manager, once, ≥ 2 submitters + liabilities | computes aggregates and 4 checks under FHE; grants ACL; freezes inputs |
| `publish(fundId)` | manager, once, after attest | `FHE.makePubliclyDecryptable(overallOk)`; emits `PublishRequested(fundId, handle)` |
| `finalizePublish(fundId, compliant, proof)` | anyone, once, after publish | `FHE.checkSignatures([overallOk], abi.encode(compliant), proof)`; stores plaintext verdict |
| `getFund`, `getCustodians`, `getCustodianLines`, `getBucketTotals`, `getTotals`, `getChecks`, `getAttestation`, `isCompliant`, `getFundCount`, `isCustodian`, `custodianSubmitted` | view | public reads (encrypted fields return handles) |

Events carry **no amounts**: `FundCreated`, `CustodianUpdated`, `AuditorUpdated`, `AssetSubmitted(fundId,
custodian, bucket)`, `LiabilitiesSet`, `Attested`, `PublishRequested(fundId, overallHandle)`,
`AttestationPublished(fundId, compliant, publishedAt)`.

### 2.4 FHE operations and HCU footprint

`attest()` for `n` submitting custodians (n ≤ 5):

| Op | Count |
|---|---|
| `FHE.add` | 2 (total assets) + 1 (liquid assets) + 0–n (per-custodian concentration AND chaining is `and`) |
| `FHE.mul` (ciphertext × plaintext) | 1 (liquid×10000) + 1 (liab×bps) + n (cust×10000) + n (assets×bps) → 2 + 2n |
| `FHE.ge` / `FHE.le` | 2 + n |
| `FHE.and` | n (first custodian initialises) + 2 (overall) |
| `FHE.allow` / `FHE.allowThis` | 3 bucket totals + 2 aggregates + liabilities + 4 checks → ≈ 14–20 |

For 3 custodians the real transaction used **1,328,802 gas** on BSC testnet (well inside the block gas
limit of ~98.5M). Inputs are `euint64` (cheapest width for 6-decimal amounts).

### 2.5 Numeric ranges & overflow analysis

- Amounts use 6-decimal fixed point (like USDC): `1.00 = 1_000_000`.
- `FHE.mul` wraps modulo `2^64`. Every threshold product multiplies an `euint64` by a plaintext ≤ 10,000.
  Since `2^64 / 10,000 ≈ 1.84 × 10^15` units, all comparisons are overflow-free for any asset or
  liability up to **~1.84 billion tokens** (1.84e15 units with 6 decimals). Funds reporting more than
  ~1.8e15 units would wrap; document this limit for operators (the UI accepts any amount but the contract
  does not check plaintext bounds because it cannot see the amounts).
- `totalAssets = b0 + b1 + b2` wraps only above `1.84e19` units (18.4 trillion tokens).
- `FHE.fromExternal` input proof ties the ciphertext to `(contract, msg.sender)`, so inputs cannot be
  replayed from another wallet or contract.
- Zero/uninitialised handles: uninitialised `euint64` counts as 0 in FHEVM; submitted buckets are always
  initialised before the checks are computed, and `attest()` requires at least two submitters.

### 2.6 Publication & KMS verification

```
Manager                         Contract                         Zama relayer / KMS                Anyone
  │ publish(fundId) ───────────────▶│ makePubliclyDecryptable(overallOk)
  │                                 │ emit PublishRequested(handle)
  │                                 │◀──────────── publicDecrypt([handle]) ──────────┤ (reads event / calls getChecks)
  │                                 │──────────────── {clearValue: bool, proof} ─────▶│
  │                                 │◀──────────── finalizePublish(fundId, compliant, proof) ──┤
  │                                 │ FHE.checkSignatures([handle], abi.encode(compliant), proof)
  │                                 │ store compliant, publishedAt; emit AttestationPublished
```

Frontend retries the relayer for a few seconds after `publish` lands (relayer needs to observe the
request event). `finalizePublish` is permissionless so the manager's browser, the auditor or any keeper
can finish the step.

### 2.7 Example consumer — `AttestationGate`

`contracts/AttestationGate.sol` (~70 lines) is a minimal lender-side gate deployed on BSC testnet at
`0x47574b6080e402b2a9ce1a8b57a417c4d82d73ef` (`new AttestationGate(registry, maxAttestationAge)`,
`maxAttestationAge = 0` disables the staleness check).

| Function | Behaviour |
|---|---|
| `checkBorrow(fundId) → (bool allowed, string reason)` | reads `registry.getAttestation(fundId)`: denies `"no published attestation"` if unpublished, `"attestation failed policy checks"` if the verdict is FAIL, `"attestation too old"` if `block.timestamp > publishedAt + maxAttestationAge` (when non-zero); otherwise `(true, "ok")` |
| `isEligible(fundId) → bool` | boolean convenience wrapper |
| `borrow(fundId, amount)` | example gated entry point: reverts with the reason above; emits `BorrowApproved(fundId, borrower, amount, publishedAt)` when allowed |

The gate holds no funds and is not a full lending pool — it exists to make the composability claim
concrete and testable. Live results on BSC testnet: `checkBorrow(1) → (true, "ok")`,
`checkBorrow(2) → (true, "ok")`, `checkBorrow(3) → (false, "no published attestation")`. The Verify page
(`web/src/lib/gate.ts`) calls `checkBorrow` for the looked-up fund and shows the result.

## 3. Frontend

- **Stack:** Vite + React 19 + TypeScript, viem, `@zama-fhe/sdk` 3.10 with the built-in `bscTestnet`
  preset (`web()` relayer transport, FHE reads pinned to the public BSC testnet RPC).
- **No backend.** Reads go straight to the contract via `publicClient.readContract`; writes go through
  the active `WalletClient`.
- **Wallets:** `web/src/lib/wallet.tsx` exposes a `WalletContext` with two modes:
  - **Demo Mode** (default): five testnet-only burner wallets from `web/src/demo/accounts.ts`
    (auto-generated by `scripts/export-frontend.mjs`); switching role rebuilds the viem wallet client and
    the Zama SDK instance. Decryption permits are signed locally by the burner key, with no popups.
  - **Injected wallet:** `window.ethereum` (MetaMask etc.), with automatic BSC testnet switch/add and
    `accountsChanged` / `chainChanged` handling.
- **Zama SDK wrapper** (`web/src/lib/zama.ts`): `encryptUint64`, `decryptUserValues`,
  `decryptPublicValues`, `useZamaSdk` (creates/disposes one `ZamaSDK` per signer).
- **UI composition** (`web/src/App.tsx`):
  - hash routing: `#/room` (default), `#/verify[/:fundId]`, `#/how`;
  - polling every 12 s + immediate refresh after every transaction;
  - `ActionsPanel` — role-specific write flows (manager: liabilities, custodians, auditor, attest,
    publish/finalize, create fund; custodian: three encrypted buckets + own-lines decrypt; auditor:
    guidance);
  - `StatePanel` — public verdict, policy checks, encrypted totals (decrypt button), custodian-line ACL
    probes, public record + per-fund evidence transactions;
  - `VerifyView` — wallet-free public lookup reading `getFund`, `getAttestation`, `isCompliant`, plus a live
    `AttestationGate.checkBorrow(fundId)` preview (allowed / denied + reason);
  - `HowItWorks` — formulas, access matrix, lender snippet, honest limits.
- **Styling:** hand-written CSS (`web/src/index.css`), Fraunces + Inter bundled via `@fontsource`.
- **Hosting:** static build with relative base (`vite.config.ts` `base: './'`) deployed to GitHub Pages
  by `.github/workflows/deploy-pages.yml`.

## 4. Scripts & CI/CD

| Script | Purpose |
|---|---|
| `scripts/generate-wallets.mjs` | creates deployer + 5 demo wallets; writes `.env` and `deployments/local-accounts.json` (both git-ignored) |
| `scripts/deploy.mjs` | deploys the contract with viem; writes `deployments/bsc-testnet.json` |
| `scripts/verify-sourcify.mjs` | verifies the deployed source on Sourcify v2 (exact match) — Sourcify also submits it to BscScan/Etherscan, giving BscScan "Source Code Verified" without an API key |
| `scripts/deploy-gate.mjs` | deploys `AttestationGate(registry, 0)` for the lender example |
| `scripts/seed-demo.mjs` | tops up demo burner wallets, seeds Fund #1 (full flow incl. public decrypt + finalize) and Fund #2 (setup) |
| `scripts/collect-evidence.mjs` | reads contract logs from a wide-range RPC (PublicNode), groups transactions per fund, resolves senders → `evidenceByFund` |
| `scripts/export-frontend.mjs` | regenerates `web/src/contracts/abi.ts`, `web/src/contracts/deployment.ts`, `web/src/demo/accounts.ts` |
| `scripts/verify-state.mjs` | key-free read of Fund #1/#2/#3 state and demo balances |
| `scripts/write-evidence-doc.mjs` | writes `docs/EVIDENCE.md` |

CI (`.github/workflows/ci.yml`): contracts job (`npm ci`, `npm run compile`, `npm test` — 22 tests) and
web job (`npm ci`, `npm run build`) on GitHub-hosted runners. `.github/workflows/deploy-pages.yml`
publishes `web/dist` to GitHub Pages on every push to `main` that touches `web/`.

## 5. Version notes

- Contract library: `@fhevm/solidity` `^0.14.9` (`next` dist-tag at build time; template default) and
  `@fhevm/hardhat-plugin-v3` `^0.14.1` for local cleartext testing.
- Frontend SDK: `@zama-fhe/sdk` / `@zama-fhe/react-sdk` `3.10.0` (`latest`), which ships the
  `bscTestnet` preset with the live FHEVM addresses, relayer and key verification chain.
- BSC testnet: chainId 97, RPC `https://bsc-testnet-dataseed.bnbchain.org` (wide `eth_getLogs` needs a
  provider such as PublicNode; the app itself never calls `getLogs`).
