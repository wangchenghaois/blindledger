# HackQuest project page — copy sheet (BlindLedger)

The HackQuest **project profile** fields (separate from the final submission form).

| Field | Value |
|---|---|
| Project name | `BlindLedger` |
| Tagline | `Prove you're solvent. Keep your books private.` |
| 项目赛道 (≤ 4) | **DeFi · RWA · Infra** (optionally `DAO`) |
| 技术标签 (≤ 8) | Built-in: `React`, `Web3`, `Solidity`, `Node` — add custom: `Hardhat`, `Viem`, `Zama FHEVM`, `TypeScript` |
| MVP 链接 | `https://wangchenghaois.github.io/blindledger/` |
| 项目链接 | `https://github.com/wangchenghaois/blindledger` |
| 推特链接 | `https://x.com/ylxsw413/status/2137438325170655478` (posted 2026-12-28; 12-post thread, see `docs/X_THREAD.md`) |
| 钱包 | Connect `0x47193859ec1a551543f5D70B4D7Cd693731e9aaD` (BSC / BSC testnet). Never paste seed phrases or private keys anywhere. |
| 图片 (4 × 1280×720) | `docs/hackquest/01-cover-1280x720.png`, `02-decrypted-state-1280x720.png`, `03-acl-refusal-1280x720.png`, `04-verify-gate-1280x720.png` (alt: `05-interactive-demo-1280x720.png`) |
| 视频 · Demo / 路演 | **https://wangchenghaois.github.io/blindledger/video/** (2:43 · 1080p · English narration — shows the live app: decrypt, KMS refusal, verify page, then Fund #4 end-to-end) · direct MP4: `https://wangchenghaois.github.io/blindledger/video/blindledger-demo.mp4` — if the form wants a file upload, upload `blindledger-demo.mp4` from `web/public/video/`. |
| 当前参与的黑客松 | `BNB Privacy Hackathon` |
| 融资状态 | `Bootstrapped — not raising.` (or the "未融资 / Bootstrapped" option) |
| 生态已部署 | `BNB Chain` (BNB Smart Chain) · **测试网** |
| 合约地址与部署链接 | `0x71d391d58e4bf077f76c2e449bae1bb75324a129` · `https://testnet.bscscan.com/address/0x71d391d58e4bf077f76c2e449bae1bb75324a129` |
| 第二个合约（如可填多条） | `0x47574b6080e402b2a9ce1a8b57a417c4d82d73ef` · `https://testnet.bscscan.com/address/0x47574b6080e402b2a9ce1a8b57a417c4d82d73ef` |

## 描述 (paste as-is)

BlindLedger lets private funds prove solvency, liquidity and concentration limits to lenders on BNB Chain — without publishing a single position. Built with Zama's FHEVM (fully homomorphic encryption) for the BNB Privacy Hackathon.

The problem: a private credit fund that wants to borrow on-chain must prove it is solvent and liquid. Publishing a balance sheet leaks every position, counterparty and trade size; keeping books off-chain forces lenders to trust a PDF that no contract can consume.

How it works: whitelisted custodians encrypt three asset buckets in the browser (Zama public key + input proof); the manager encrypts total liabilities. attest() aggregates the ciphertexts and evaluates three public policy rules under FHE — solvency (assets ≥ liabilities), liquidity (cash + liquid ≥ floor × liabilities) and concentration (no custodian > cap × assets) — using FHE.add / mul / ge / le / and. publish() makes exactly ONE bit, the overall verdict, publicly decryptable; the KMS signs it and finalizePublish() verifies the signature on-chain with FHE.checkSignatures. Any protocol can then call isCompliant(fundId). A working example, AttestationGate, gates a borrow() call on that verdict (with an optional staleness window).

What stays encrypted and who can decrypt it: each custodian's asset lines are readable only by that custodian; bucket totals, total assets/liabilities and the three sub-checks only by the manager and auditor after attest(); the public sees only the fund's rules, participants, timestamps and, after publication, one PASS/FAIL bit. Access is enforced by Zama's on-chain ACL + KMS, not by the frontend.

Live on BNB Smart Chain testnet: verified contract 0x71d391d58e4bf077f76c2e449bae1bb75324a129 (BscScan Exact Match), example lender gate 0x47574b6080e402b2a9ce1a8b57a417c4d82d73ef, four demo funds (three published PASS, one left in Setup for you to play), 22 passing Hardhat tests, a static React app with a no-wallet Demo Mode and a wallet-free verifier, and a 2:43 demo video (https://wangchenghaois.github.io/blindledger/video/). Unaudited prototype — limits are documented in docs/LIMITATIONS.md.

## 本次黑客松进展 (paste as-is)

Built and deployed during the hackathon:

- Designed and implemented BlindLedgerAttestation.sol (Solidity 0.8.27 + @fhevm/solidity 0.14.9, ZamaMultiChainConfig): multi-custodian encrypted inputs, three FHE policy checks, selective one-bit publication, on-chain KMS signature verification, no admin keys or proxy.
- Wrote 22 Hardhat 3 tests on the FHEVM cleartext stack — policy logic, threshold edges, ACL refusals, input-proof binding, forged-verdict rejection, auditor rotation, lender gate allow/deny/stale.
- Deployed to BNB Smart Chain testnet; source verified Exact Match on BscScan and Sourcify; seeded demo funds #1–#3 (funds #1 and #2 published PASS; fund #3 left in Setup for reviewers) and completed fund #4 "Harbour Bridge Trade Finance SPV II" live on camera for the demo video (12 real transactions, PASS). Every transaction hash is listed in docs/EVIDENCE.md.
- Implemented and deployed AttestationGate.sol, an example lender consumer (checkBorrow / borrow), verified on BscScan.
- Built the Vite + React + TypeScript frontend with @zama-fhe/sdk 3.10: no-wallet Demo Mode (5 testnet burner roles), role-specific action panels, browser-side encrypted submissions, KMS user decryption, ACL refusal probes, wallet-free public verifier with a live gate check, and on-chain evidence list.
- Recorded a 2:43 English-narrated demo video (1080p) on the live GitHub Pages app: published-fund decrypt, on-chain ACL refusals, public verifier + live lender gate, then the full Fund #4 flow with real testnet transactions and KMS public decryption. Hosted at https://wangchenghaois.github.io/blindledger/video/.
- Wrote documentation: README, privacy model, architecture (+ SVG diagram), limitations/threat model, evidence, demo script, video script, X thread and submission copy. CI (22 tests + web build) and GitHub Pages deploy run on every push.
