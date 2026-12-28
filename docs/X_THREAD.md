# BlindLedger — X thread (ready to post)

**Before posting**
- The 2:43 demo video is live at **https://wangchenghaois.github.io/blindledger/video/** (MP4: `https://wangchenghaois.github.io/blindledger/video/blindledger-demo.mp4`) — it is already linked in tweet 1/8. Attaching the MP4 to tweet 1 is optional (X may compress a 35 MB file).
- Tag **@zama @BNBCHAIN @HackQuest_** and use **#ZamaDeveloperProgram**. Add 2–3 screenshots: the hero, the decrypted
  totals/PASS cards, and the ACL refusal box (ready-made 1280×720 images are in `docs/hackquest/`).
- Keep all links exactly as below so judges land on the right pages.

---

**1/8** 🧵
A private credit fund wants to borrow on-chain. Its lender needs proof it's solvent. Publishing the balance sheet
leaks every position, counterparty and trade size forever.

Meet **BlindLedger** — confidential solvency attestations for private funds on @BNBCHAIN, built with @zama FHEVM.

Rules are public. Numbers stay encrypted. One verified bit goes public.

🎥 2:43 demo video: https://wangchenghaois.github.io/blindledger/video/
🔗 Live demo (no wallet needed): https://wangchenghaois.github.io/blindledger/

**2/8**
The problem: on a public chain, "prove your books" means "publish your books".

So funds stay off-chain and lenders trust a PDF. Other contracts can't consume a PDF.

BlindLedger gives lenders a verifiable on-chain signal without opening the books.

**3/8**
How it works:

1️⃣ Whitelisted custodians encrypt 3 asset buckets in the browser (Zama public key + input proof). The manager
encrypts total liabilities. The chain stores only `euint64` ciphertext handles.

2️⃣ `attest()` does math it cannot read: encrypted totals, then three policy checks via FHE — solvency
(assets ≥ liabilities), liquidity (cash + liquid ≥ floor × liabilities), concentration (no custodian >
cap × assets).

3️⃣ `publish()` reveals exactly ONE bit: the overall verdict. The KMS signs it; the contract verifies the
signature on-chain (`FHE.checkSignatures`) and stores it. Any protocol can now call `isCompliant(fundId)`.

**4/8**
What stays encrypted — and who can decrypt it:

🔒 Each custodian's asset lines → only that custodian (not the manager, not the auditor, not the public)
🔒 Buckets, total assets, liquid assets, total liabilities, 3 sub-checks → manager + auditor only
🌍 Public → fund name, policy thresholds, participants, timestamps, and after publish: PASS/FAIL

Access is enforced by Zama's on-chain ACL and KMS — not a frontend toggle. Try the "Try decrypt" buttons and
watch the KMS refuse.

**5/8**
Live on BNB Smart Chain testnet — all of this is real:

📄 Contract (verified, Exact Match on BscScan): https://testnet.bscscan.com/address/0x71d391d58e4bf077f76c2e449bae1bb75324a129
🏦 Fund #1 "Northwind Credit Fund I" → attested, published: **PASS** (`isCompliant(1) → true`)
🏦 Fund #2 "Meridian Trade Finance SPV" → full flow completed live through the web app: **PASS**
🎬 Fund #4 "Harbour Bridge Trade Finance SPV II" → the whole flow executed live on camera for the demo video: **PASS** (`isCompliant(4) → true`)
🧪 Fund #3 → left in Setup so you can run the whole flow yourself in Demo Mode
🔌 `AttestationGate` (lender example, `0x4757…73ef`): `checkBorrow(1) → allowed`, `checkBorrow(4) → allowed`, `checkBorrow(3) → denied — no published attestation`

Every tx hash: https://github.com/wangchenghaois/blindledger/blob/main/docs/EVIDENCE.md

**6/8**
What's in the repo:
• 2 Solidity contracts: BlindLedgerAttestation (Solidity 0.8.27 + @fhevm/solidity 0.14.9 on Zama's `bscTestnet` config) + AttestationGate (lender integration example)
• 22 Hardhat 3 tests on the FHEVM stack — policy logic, threshold edges, ACL refusals, input-proof binding, forged-verdict rejection, lender gate allow/deny/stale
• Static React app (Vite + viem + @zama-fhe/sdk) — Demo Mode, role panels, live decrypts, wallet-free public verifier with live gate check
• Deploy / seed / evidence scripts, CI + GitHub Pages workflow

https://github.com/wangchenghaois/blindledger

**7/8**
What we're honest about:

• Addresses, roles and timing are public — only amounts are encrypted.
• Inputs are self-reported; the contract proves arithmetic over submissions, not real-world custody.
• ACL grants can't be revoked for handles already shared; the auditor is frozen at attest time.
• Publishing a bit is a fact about a public policy; strict thresholds themselves reveal something.
• Unaudited testnet prototype. Demo burner keys are testnet-only, no real value.

**8/8**
Why confidentiality is the product: no custodian hands its positions to the manager, no balance sheet goes
public, and the lender still gets a KMS-verified, composable answer on-chain.

Rules public. Numbers encrypted. One verified bit.

Try it → https://wangchenghaois.github.io/blindledger/
Verify → https://wangchenghaois.github.io/blindledger/#/verify/1
Code → https://github.com/wangchenghaois/blindledger

Built for the BNB Privacy Hackathon · @zama track · #ZamaDeveloperProgram @BNBCHAIN @HackQuest_
