# BlindLedger — X thread (posted)

**Live thread:** https://x.com/ylxsw413/status/2137438325170655478
**Posted:** 2026-12-28 from [@ylxsw413](https://x.com/ylxsw413) · 12 posts · every post ≤ 280 characters (free account, no Premium)
**Tags used in the final post:** @HackQuest_ @BNBCHAIN @zama · #ZamaDeveloperProgram

> The thread was written for X's 280-character limit because the account is not upgraded: the earlier long-form
> draft was split and tightened into the 12 short posts below. Character counts are X's own counter after posting/filling.
> Optional media if re-posting: 2–3 images from `docs/hackquest/` (hero, decrypted totals/PASS, ACL refusal box).

---

## Posted thread (copy)

**1/12** (278/280)
> 🧵 A private credit fund wants to borrow on-chain. Lenders need proof it's solvent — publishing the balance sheet would leak every position and counterparty forever.
>
> BlindLedger: confidential solvency attestations on @BNBCHAIN with @zama FHEVM.
>
> 🎥 https://wangchenghaois.github.io/blindledger/video/

**2/12** (258/280)
> The problem: on a public chain, "prove your books" means "publish your books".
>
> So funds stay off-chain and lenders trust a PDF — something no smart contract can consume.
>
> BlindLedger gives lenders a verifiable on-chain signal without opening the books.

**3/12** (229/280)
> How it works:
>
> 🔐 Whitelisted custodians encrypt 3 asset buckets in the browser (Zama public key + input proof). The manager encrypts total liabilities.
>
> ⛓️ The chain stores only ciphertext handles — never plaintext amounts.

**4/12** (276/280)
> attest() does math it cannot read:
>
> • total assets & liquid assets from encrypted lines
> • solvency: assets ≥ liabilities
> • liquidity: cash + liquid securities ≥ floor × liabilities
> • concentration: no custodian > cap × assets
>
> All via FHE add / mul / ge / le / and.

**5/12** (228/280)
> publish() reveals exactly ONE bit: the overall verdict.
>
> The KMS signs it; the contract verifies the signature on-chain with FHE.checkSignatures and stores it.
>
> Then any protocol can call isCompliant(fundId) — a plain view call.

**6/12** (265/280)
> Who can decrypt what:
>
> 🔒 A custodian's lines → that custodian only (not manager, auditor or public)
> 🔒 Buckets, totals, 3 sub-checks → manager + auditor, after attest()
> 🌍 Public → name, thresholds, participants, timestamps + after publish: 1 PASS/FAIL bit

**7/12** (228/280)
> Access is enforced by Zama's on-chain ACL + KMS — not by a frontend toggle.
>
> Open the live demo (no wallet, 5 testnet burner roles) and press "Try decrypt" on a custodian line. Watch the KMS refuse.
>
> https://wangchenghaois.github.io/blindledger/

**8/12** (250/280)
> Live on BNB testnet:
>
> 📄 Verified contract: https://testnet.bscscan.com/address/0x71d391d58e4bf077f76c2e449bae1bb75324a129
> 🏦 Fund #1 Northwind Credit Fund I → PASS
> 🏦 Fund #2 Meridian Trade Finance SPV → PASS
> 🎬 Fund #4 Harbour Bridge II → PASS (recorded live)
> 🧪 Fund #3 → Setup, for you to try

**9/12** (267/280)
> A lender doesn't have to read any of it.
>
> AttestationGate, an example lender contract, reads the verdict: checkBorrow(1) → allowed, checkBorrow(4) → allowed, checkBorrow(3) → denied (no published attestation).
>
> Wallet-free Verify page: https://wangchenghaois.github.io/blindledger/#/verify/1

**10/12** (276/280)
> Honest limits:
>
> • addresses, roles & timing are public; only amounts are encrypted
> • inputs are self-reported — the contract proves arithmetic, not custody
> • ACL grants for shared handles can't be revoked
> • unaudited testnet prototype; burner keys hold no real value

**11/12** (278/280)
> In the repo:
>
> • 2 Solidity contracts: registry + AttestationGate lender example
> • 22 Hardhat tests on Zama's FHEVM stack (policy logic, ACL refusals, forged-proof rejection)
> • React + @zama-fhe/sdk app, no-wallet Demo Mode, wallet-free verifier
>
> https://github.com/wangchenghaois/blindledger

**12/12** (273/280)
> Why confidentiality matters: no custodian shows positions to the manager, no balance sheet goes public — yet lenders get a KMS-verified, composable answer on-chain.
>
> Rules public. Numbers encrypted. One verified bit.
>
> @HackQuest_ @BNBCHAIN @zama #ZamaDeveloperProgram

---

## Links in the thread

- Video (watch page): https://wangchenghaois.github.io/blindledger/video/ — MP4: https://wangchenghaois.github.io/blindledger/video/blindledger-demo.mp4
- Live demo: https://wangchenghaois.github.io/blindledger/
- Verify page: https://wangchenghaois.github.io/blindledger/#/verify/1
- Code: https://github.com/wangchenghaois/blindledger
- Contract (BscScan, verified): https://testnet.bscscan.com/address/0x71d391d58e4bf077f76c2e449bae1bb75324a129
- Evidence: https://github.com/wangchenghaois/blindledger/blob/main/docs/EVIDENCE.md
