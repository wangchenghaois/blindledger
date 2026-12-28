# HackQuest submission copy — BlindLedger (Zama track)

Reference copy of the HackQuest submission for the BNB Privacy Hackathon (submitted 2026-12-28; video hosted,
X thread posted, form submitted with the track **Zama — Confidential Onchain Finance**).

## Fields

| Field | Value |
|---|---|
| **Project name** | BlindLedger |
| **Tagline** | Prove you're solvent. Keep your books private. |
| **Track** | Zama — Confidential Onchain Finance |
| **Codebase** | https://github.com/wangchenghaois/blindledger |
| **App website** | https://wangchenghaois.github.io/blindledger/ |
| **X post / thread** | https://x.com/ylxsw413/status/2137438325170655478 (12 short posts, ≤ 280 chars each — see `docs/X_THREAD.md`) |
| **Demo video (2:43, 1080p, English)** | https://wangchenghaois.github.io/blindledger/video/ · direct MP4: https://wangchenghaois.github.io/blindledger/video/blindledger-demo.mp4 |
| **Contract (BSC testnet, chainId 97)** | `0x71d391d58e4bf077f76c2e449bae1bb75324a129` — https://testnet.bscscan.com/address/0x71d391d58e4bf077f76c2e449bae1bb75324a129 |
| **Team** | wangchenghaois (builder) · AI coding agent as co-builder |

## One-line description

BlindLedger lets private funds prove solvency, liquidity and concentration limits to lenders on BNB Chain
using Zama's FHEVM — the rules are public, every number stays encrypted, and only one KMS-verified verdict
bit becomes public.

## Detailed description (≤ 3000 chars)

**The problem.** A private credit fund that wants to borrow on-chain must convince the lender it is
solvent, liquid and not over-concentrated. Publishing a balance sheet on a public chain leaks every
position, custodian relationship and trade size forever; keeping books off-chain forces lenders to trust
a PDF that no smart contract can consume.

**What BlindLedger does.** BlindLedger turns a fund's books into a confidential attestation on BNB Smart
Chain. The policy is public: (1) total assets ≥ total liabilities, (2) liquid assets ≥ a minimum share
of liabilities, (3) no single custodian holds more than a cap of total assets. Whitelisted custodians
encrypt their three asset buckets in the browser with Zama's FHE public key and an input proof; the
manager encrypts total liabilities. The contract — `BlindLedgerAttestation.sol` — stores only `euint64`
ciphertext handles. Its `attest()` function adds encrypted lines, derives total and liquid assets and
evaluates all three rules with `FHE.add / FHE.mul / FHE.ge / FHE.le / FHE.and`, then freezes the inputs.
`publish()` marks only the overall verdict (`ebool`) as publicly decryptable; a client fetches the
cleartext + KMS signature from Zama's relayer and `finalizePublish()` verifies it on-chain with
`FHE.checkSignatures`. Any protocol can now call `isCompliant(fundId)` or `getAttestation(fundId)`.

**What stays encrypted and who can decrypt it.**
- Each custodian's asset lines: only that custodian (not the manager, not the auditor, not the public).
- Asset-class buckets, total assets, liquid assets, total liabilities and the three sub-checks: only the
  manager and the auditor, after `attest()`.
- The public learns the fund name, policy thresholds, participant addresses, timestamps, and — only
  after publication — the single overall PASS/FAIL bit, stored in plaintext after KMS verification.
- Access is enforced by Zama's on-chain ACL and KMS, not by the frontend. Demo Mode lets reviewers press
  "Try decrypt" on a custodian line and watch the KMS refuse.

**What is live.** Contract verified on BscScan testnet. Fund #1 "Northwind Credit Fund I" is attested
and published PASS with 3 custodians (14 transactions, all linked in `docs/EVIDENCE.md`). Fund #2
"Meridian Trade Finance SPV" completed the full flow live through the web app (PASS). Fund #3 "Harbour
Bridge Trade Finance SPV" is left in Setup for the interactive walkthrough. Fund #4 "Harbour Bridge
Trade Finance SPV II" was completed live on camera for the 2:43 demo video (12 transactions: three
encrypted custodian submissions, encrypted liabilities, attest under FHE, publish, KMS proof finalized
on-chain → PASS). The static Vite + React app
provides Demo Mode (five testnet-only burner wallets, no wallet extension needed), role-specific panels,
live user decryption through Zama's SDK, ACL refusal demos, wallet-free public verification, and an
on-chain evidence list. 22 Hardhat 3 tests cover policy logic, threshold edges, ACL refusals,
input-proof binding, KMS-verified publication and an `AttestationGate` lender-integration example
(deployed at `0x47574b6080e402b2a9ce1a8b57a417c4d82d73ef`); CI runs on every push.

**Honest limits.** Participation and timing are public. Inputs are self-reported by custodians (the
contract proves arithmetic, not real-world custody). ACL grants cannot be revoked for handles already
shared, so the auditor is frozen at attest time. Passing a strict public policy reveals something even
without numbers. Unaudited testnet prototype; no real funds involved.

## What is the new / notable idea?

- A distinct, non-crowded RWA/credit-infrastructure use case on the Zama track: **confidential fund
  solvency & policy attestation** — not payroll, not a sealed auction, not a mixer.
- **Multi-custodian encrypted inputs** (mutually distrusting custodians) aggregated homomorphically;
  even the fund manager never sees an individual custodian's lines.
- **One-bit selective disclosure**: only the overall verdict is published, KMS-verified on-chain; the
  three sub-checks and all totals stay private.
- **Composable**: `isCompliant(fundId)` is a plain `view` call any BNB Chain lending protocol can consume.

## How it uses the Zama Protocol

| Step | Zama feature |
|---|---|
| Encrypted submissions | `FHE.fromExternal(externalEuint64, inputProof)`, `@zama-fhe/sdk` `encrypt` (browser, WASM) |
| Encrypted aggregation & checks | `FHE.add`, `FHE.mul`, `FHE.ge`, `FHE.le`, `FHE.and` over `euint64`/`ebool` |
| Access control | `FHE.allowThis`, `FHE.allow` per handle; `FHE.isInitialized` |
| Selective disclosure | `FHE.makePubliclyDecryptable(overallOk)` + `FHE.checkSignatures` on-chain |
| User decryption | `@zama-fhe/sdk` `decryption.decryptValues` (EIP-712 permit via Zama relayer/KMS) |
| Network | Zama Protocol on BNB Smart Chain testnet (`bscTestnet` preset: ACL, KMS verifier, relayer) |

## Links for judges

- X thread: https://x.com/ylxsw413/status/2137438325170655478
- Demo video (2:43): https://wangchenghaois.github.io/blindledger/video/ (MP4: https://wangchenghaois.github.io/blindledger/video/blindledger-demo.mp4)
- Live app: https://wangchenghaois.github.io/blindledger/
- Verify page: https://wangchenghaois.github.io/blindledger/#/verify/1 (try Fund #1 and Fund #4)
- Repository: https://github.com/wangchenghaois/blindledger
- Contract: https://testnet.bscscan.com/address/0x71d391d58e4bf077f76c2e449bae1bb75324a129
- Evidence (every tx): https://github.com/wangchenghaois/blindledger/blob/main/docs/EVIDENCE.md
- Privacy model: https://github.com/wangchenghaois/blindledger/blob/main/docs/PRIVACY_MODEL.md
- Architecture: https://github.com/wangchenghaois/blindledger/blob/main/docs/ARCHITECTURE.md
- Demo walkthrough: https://github.com/wangchenghaois/blindledger/blob/main/docs/DEMO_SCRIPT.md
- Video script & shot list: https://github.com/wangchenghaois/blindledger/blob/main/docs/VIDEO_SCRIPT.md
- Limits & threat model: https://github.com/wangchenghaois/blindledger/blob/main/docs/LIMITATIONS.md
