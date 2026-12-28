# BlindLedger — demo video (2:43, 1080p)

**Watch:** https://wangchenghaois.github.io/blindledger/video/ · **Direct MP4:** https://wangchenghaois.github.io/blindledger/video/blindledger-demo.mp4

- **Runtime:** 2:42.8 (limit is 3:00) · **Format:** 1920×1080, 30 fps, H.264 High / yuv420p / BT.709 + AAC 48 kHz stereo
- **Captured on:** the live GitHub Pages app (`https://wangchenghaois.github.io/blindledger/`) in Demo Mode — every click, encryption, transaction, KMS decrypt and KMS refusal in the video is real (BNB Smart Chain testnet, chainId 97)
- **Voice:** English neural narration (`en-US-AndrewNeural`), fully scripted (text below)
- **Slides:** title, "How it works" and end card are HTML slides in the project's brand (Fraunces + Inter), recorded as part of the same video
- **No private keys, seed phrases or `.env` contents appear on screen.** Only the public testnet-only Demo Mode burner accounts are used.

---

## Scene timeline

| # | Time | Scene | What is on screen |
|---|---|---|---|
| 0 | 0:00 – 0:11 | Title | BlindLedger logo, "Prove you're solvent. Keep your books private.", subtitle |
| 1 | 0:11 – 0:32 | The problem | Live app hero and a slow scroll: role bar, the four fund cards, Fund #1 "Published · PASS" |
| 2 | 0:32 – 1:10 | Reading a published fund (Fund #1) | Manager presses **Decrypt totals & checks** → totals, buckets and the three checks come back through Zama's KMS (14.5M assets / 9.5M liquid / 9.0M liabilities, all PASS). Manager presses **Try decrypt** on Custodian A's line → red box: **Refused by Zama KMS**. Switch to **Custodian A** → **Decrypt my lines** shows Cash & stablecoins 6,000,000.00 (own line only); pressing **Decrypt totals & checks** as Custodian A is refused |
| 3 | 1:10 – 1:29 | Public verification | Wallet-free **Verify a fund** page for Fund #1: big **PASS** seal, `isCompliant(1) → true`, `getAttestation(1) → (published: true, compliant: true, …)`, and the live lender gate box: AttestationGate `checkBorrow(1) → (true, "ok")` — "A loan to this fund would be allowed" |
| 4 | 1:29 – 2:10 | Full flow live (Fund #4) | Fresh fund room **Harbour Bridge Trade Finance SPV II** (Setup). Custodian A types 3000000 cash → **Encrypt & submit**; Custodian B types 2000000 liquid securities; Custodian C types 5000000 other assets; Fund Manager types 4000000 total liabilities → **Attest: run the 3 policy checks on encrypted data** → **Publish the verdict (one bit)** → KMS proof fetched and verified on-chain → **PASS**. Switch to **Auditor** → **Decrypt totals & checks** → 10,000,000.00 assets / 5,000,000.00 liquid / 4,000,000.00 liabilities, all three checks PASS (the long transaction waits are time-lapsed) |
| 5 | 2:10 – 2:32 | Under the hood | "BlindLedger — how it works" slide with a slow zoom: encrypted inputs → `attest()` under FHE → one verified bit; encrypted vs public summary |
| 6 | 2:32 – 2:43 | Close | "Private books, public proof." End card with live app, verify page, source code and contract addresses |

---

## Narration (as recorded)

**0:00 – 0:11 · Title**
> "BlindLedger. Prove you're solvent. Keep your books private. Confidential solvency attestations for
> private funds on BNB Chain, built with Zama's fully homomorphic encryption."

**0:11 – 0:32 · The problem**
> "A private fund wants to borrow on-chain. The lender needs proof that it's solvent and liquid. Publish
> the balance sheet, and every position, counterparty and trade size leaks forever. Keep it off-chain,
> and no smart contract can use it. BlindLedger proves the rules on encrypted data, and reveals exactly
> one bit: pass, or fail."

**0:32 – 1:10 · Reading a published fund (Fund #1)**
> "Here's a published fund on BNB testnet. As the manager, I press decrypt: the totals and all three
> policy checks come back through Zama's KMS with my permit. Fourteen and a half million in assets, nine
> and a half million liquid, nine million in liabilities. Solvency, liquidity, concentration: all pass.
> But the manager still cannot see an individual custodian's numbers. Watch: I try to decrypt Custodian
> A's line, and the KMS refuses. Switch to Custodian A, and its own cash line decrypts: six million. The
> aggregates are refused. The auditor can read totals, never the lines."

**1:10 – 1:29 · Public verification**
> "Anyone can verify the public record. No wallet, no permit. One call: isCompliant of fund one returns
> true. The same page calls a live example lender gate, AttestationGate, which reads that verdict and
> says: a loan to this fund would be allowed. That's the only financial fact the public learns."

**1:29 – 2:10 · Full flow live (Fund #4)**
> "Now the whole flow, live. Here's a fresh fund room. Custodian A encrypts three million of cash in the
> browser, and submits the ciphertext. Custodian B submits two million of liquid securities. Custodian C
> submits five million of other assets. The chain sees handles, never amounts. The manager encrypts four
> million of liabilities, then presses attest. The contract adds everything up, and checks all three
> rules on encrypted data. Finally, publish: only the overall bit becomes decryptable. The KMS signs it,
> the contract verifies the signature on chain, and the verdict is: pass. The auditor can now decrypt
> the totals and the checks — never a custodian line."

**2:10 – 2:32 · Under the hood**
> "Under the hood: two small Solidity contracts on BNB Smart Chain testnet, twenty-two Hardhat tests on
> Zama's FHEVM stack covering policy logic, access-control refusals, and forged-proof rejection, and a
> static React app using Zama's SDK. Every action in this video is a real testnet transaction, linked in
> the repository's evidence file."

**2:32 – 2:43 · Close**
> "Participation and timing stay public. Amounts never do. BlindLedger: private books, public proof. Try
> the live demo, and read the code at the links below."

---

## Numbers cheat-sheet

**Fund #1 — Northwind Credit Fund I** (published PASS, read in scene 2)

| Item | Value |
|---|---|
| Total assets | 14,500,000.00 |
| Liquid assets (cash + liquid securities) | 9,500,000.00 |
| Total liabilities | 9,000,000.00 |
| Buckets | Cash 6,500,000.00 · Liquid securities 3,000,000.00 · Other 5,000,000.00 |
| Policy | Liquidity ≥ 80% of liabilities · Concentration ≤ 50% of total assets |
| Checks | Solvency PASS · Liquidity PASS · Concentration PASS · Overall PASS |
| Custodian A's own line | Cash & stablecoins 6,000,000.00 (own line only) |

**Fund #4 — Harbour Bridge Trade Finance SPV II** (flow recorded live in scene 4; 12 transactions, all in
[`docs/EVIDENCE.md`](EVIDENCE.md#fund-4--harbour-bridge-trade-finance-spv-ii))

| Role | Input | Amount |
|---|---|---|
| Custodian A | Cash & stablecoins | `3000000` |
| Custodian B | Liquid securities | `2000000` |
| Custodian C | Other assets | `5000000` |
| Fund Manager | Total liabilities | `4000000` |

Expected & on-chain result: total assets 10,000,000.00 · liquid assets 5,000,000.00 · liabilities
4,000,000.00 → Solvency PASS (10M ≥ 4M) · Liquidity PASS (5M ≥ 60% × 4M = 2.4M) · Concentration PASS
(max custodian 5M = 50% ≤ 60%) → **Overall PASS** · `isCompliant(4) → true` ·
`AttestationGate.checkBorrow(4) → (true, "ok")`.

**Fund #3 — Harbour Bridge Trade Finance SPV** stays in *Setup* so reviewers can play the same flow
themselves in Demo Mode (numbers above work there too).

---

## Why the video looks the way it does

- Recorded with headless Chrome + Playwright (`Page.startScreencast` JPEG frames with timestamps) against the
  live site; a soft cursor and click ripple are injected for visibility.
- Long testnet confirmation waits in scene 4 (up to ~30 s per transaction on BSC testnet that day) are
  time-lapsed with a piecewise-linear time warp; every click, keystroke and confirmation is kept.
- Narration is synthesized once per scene, padded to each scene's length and muxed; scenes are joined with
  a short fade in/out.
- Zama's SDK stamps user-decrypt permits with the local clock; the app retries once with a 15 s tolerance
  when a device clock runs ahead of the relayer (`web/src/lib/zama.ts`), so decryption works on real machines too.

## Submission checklist

- [x] Video is ≤ 3:00 (2:43) and 1080p (1920×1080).
- [x] Shows the live app URL (`wangchenghaois.github.io/blindledger`) and the contract (`0x71d3…a129`, gate `0x4757…73ef`) on the end card.
- [x] Clearly says **what stays encrypted and who can decrypt it** (scene 2 + the how-it-works slide).
- [x] Audio is intelligible; no private keys, seeds or `.env` contents appear on screen.
- [x] Hosted publicly: https://wangchenghaois.github.io/blindledger/video/
- [ ] User still to do: paste the link into HackQuest, and post the X thread from `docs/X_THREAD.md`.
