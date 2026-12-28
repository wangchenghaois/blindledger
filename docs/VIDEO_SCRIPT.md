# BlindLedger — 3-minute video pitch script

- **Max length:** 3:00. Target 2:50 so edits don't push it over.
- **Resolution:** 1080p (1920×1080), Chrome at 100% zoom, hide bookmarks bar.
- **Live app:** https://wangchenghaois.github.io/blindledger/ (Demo Mode is the default — no wallet needed)
- **Recording tips:** use one browser tab, make the window big; cut out waiting times (encryption/attestation take a few
  seconds). Do a single clean run first, then narrate over it or talk live.
- **Voice:** calm, confident, plain English. Emphasise: *"Rules are public. Numbers stay encrypted. One verdict bit goes public."*

---

## Timeline (total ≈ 2:52)

### 0:00 – 0:20 · The problem
**Screen:** the live app hero (`https://wangchenghaois.github.io/blindledger/`) — "Prove you're solvent. Keep your books private."

**Narration:**
> "A private credit fund wants to borrow on-chain. The lender needs proof that it's solvent and liquid.
> If the fund publishes its balance sheet on a public chain, every position, every custodian and every
> trade size is exposed forever. Today most funds stay off-chain — and lenders are left trusting a PDF.
> We think there's a better answer: prove the rules, not the numbers."

### 0:20 – 0:38 · The solution
**Screen:** scroll a little — the role bar and the three fund cards. Hover **Fund #1 Northwind Credit Fund I — Published · PASS**.

**Narration:**
> "This is BlindLedger — confidential solvency attestations for private funds on BNB Chain, built with
> Zama's fully homomorphic encryption. Three rules are public: assets cover liabilities, liquid assets
> cover the liquidity floor, and no single custodian is over-concentrated. The numbers stay encrypted
> the whole time. Only one KMS-verified bit becomes public — pass or fail."

### 0:38 – 1:12 · Demo part 1 — reading a published fund (Fund #1)
**Screen / clicks:**
1. Stay on **Northwind Credit Fund I (#1)** as **Fund Manager**.
2. Scroll to the right column → **Encrypted totals** card → click **Decrypt totals & checks** (wait for values).
   Values appear: Total assets 14,500,000.00 · Liquid 9,500,000.00 · Liabilities 9,000,000.00; buckets 6.5M / 3.0M / 5.0M; Solvency, Liquidity, Concentration, Overall all **PASS**.
3. In **Custodian lines**, click **Try decrypt** on Custodian A's row → red box: *Refused by Zama KMS…*
4. Click role **Custodian A** → in the left panel click **Decrypt my lines** → Cash 6,000,000.00 appears for Custodian A.

**Narration:**
> "Let's open the published fund. As the manager, I press decrypt: the totals and the three checks come
> back through Zama's KMS with my permit — fourteen and a half million in assets, nine and a half million
> liquid, nine million in liabilities, all three checks pass. Now the important part: the manager still
> cannot see an individual custodian's numbers. Watch — I try to decrypt Custodian A's line and the KMS
> refuses. The access control list is enforced on-chain. Switch to Custodian A, and it can decrypt its
> own cash line — six million — and nothing else."

### 1:12 – 1:24 · Public verification
**Screen:** top nav → **Verify a fund** → shows Fund #1 with big green **PASS** seal, `isCompliant(1) → true`, `getAttestation(1) → (published: true, compliant: true, at: …)`. Then back to **Fund room**.

**Narration:**
> "Anyone — no wallet, no permit — can verify the public record. One call: `isCompliant(1)` returns true.
> The page also calls a live example lender gate — AttestationGate — which reads that verdict and says:
> loan allowed. That's the only financial fact the public learns."

### 1:24 – 2:28 · Demo part 2 — running the whole flow live (Fund #3)
**Screen / clicks (use jump cuts between roles):**
1. Click fund card **#3 Harbour Bridge Trade Finance SPV** (Setup · 0/3 submitted).
2. Role **Custodian A** → left panel: enter `3000000` under *Cash & stablecoins* → **Encrypt & submit** (cut while confirming) → "submitted".
3. Role **Custodian B** → enter `2000000` under *Liquid securities* → **Encrypt & submit**.
4. Role **Custodian C** → enter `5000000` under *Other assets* → **Encrypt & submit**.
5. Role **Fund Manager** → Step 1: enter `4000000` in *Total liabilities* → **Encrypt & submit**.
   Step 3: click **Attest: run the 3 policy checks on encrypted data** (wait → inputs freeze notice).
6. Click **Publish the verdict (one bit)** → wait → green box **PASS**, "KMS-verified on-chain".
7. (Optional if time) Role **Auditor** → click **Decrypt totals & checks** → shows PASS values.

**Narration:**
> "Now the full flow, live on BNB testnet. Custodian A encrypts three million of cash in the browser and
> submits the ciphertext. Custodian B submits two million of liquid securities. Custodian C submits five
> million of other assets. The chain sees handles, never amounts. The manager encrypts four million of
> liabilities, then presses attest. The contract adds everything up and checks all three rules on
> encrypted data — it never sees a single number. Finally, publish: only the overall bit becomes
> decryptable. The KMS signs it, the contract verifies the signature on-chain, and the verdict is PASS.
> The auditor can decrypt the totals — and still gets refused on any custodian line."

### 2:28 – 2:42 · Under the hood
**Screen:** scroll the *Your actions* panel lightly, then the **Public verdict** / **Policy checks** cards; or switch to **How it works** tab briefly.

**Narration:**
> "Under the hood: two small Solidity contracts on BNB Smart Chain testnet — the attestation registry and
> an example lender gate that consumes it — twenty-two Hardhat tests on the FHEVM cleartext stack
> covering policy logic, access-control refusals and forged-proof rejection, and a static React app using
> Zama's SDK. Every action in this video is a real testnet transaction; all of them are linked in the
> repository's evidence file."

### 2:42 – 2:55 · Close
**Screen:** back to hero; show links on screen: live app, repo (`github.com/wangchenghaois/blindledger`), contract `0x71d3…a129`.

**Narration:**
> "We're honest about the limits: participation and timing are public, and the veto is one bit about a
> public policy. But for the first time a private fund can give a lender a verifiable, composable
> solvency signal on-chain without opening its books. BlindLedger — private books, public proof.
> Try it at the link below."

---

## Copy-paste numbers cheat-sheet (Fund #3 interactive demo)

| Role | Field | Amount |
|---|---|---|
| Custodian A | Cash & stablecoins | `3000000` |
| Custodian B | Liquid securities | `2000000` |
| Custodian C | Other assets | `5000000` |
| Fund Manager | Total liabilities | `4000000` |

Expected: total assets 10,000,000 · liquid 5,000,000 · liabilities 4,000,000 → Solvency PASS · Liquidity PASS (5M ≥ 60% × 4M) · Concentration PASS (max custodian 50% ≤ 60%) → **Overall PASS**.

## Checklist before upload

- [ ] Video is ≤ 3:00 and 1080p, public on YouTube or Loom (unlisted links can break judging rules — make it public).
- [ ] Shows the live app URL and the BscScan contract link at least once.
- [ ] Clearly says **what stays encrypted and who can decrypt it**.
- [ ] Audio is intelligible; no private keys, seeds or `.env` contents appear on screen.
- [ ] Title suggestion: `BlindLedger — prove you're solvent, keep your books private (BNB Privacy Hackathon · Zama track)`
