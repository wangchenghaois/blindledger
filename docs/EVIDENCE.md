# On-chain evidence (BNB Smart Chain testnet · chainId 97)

> Generated from `deployments/bsc-testnet.json` on 2026-12-28T06:14:50.885Z.
> Everything below is public chain data: addresses, transaction hashes and links to BscScan testnet.

## Deployment

| Item | Value |
|---|---|
| Contract | [`0x71d391d58e4bf077f76c2e449bae1bb75324a129`](https://testnet.bscscan.com/address/0x71d391d58e4bf077f76c2e449bae1bb75324a129) |
| Network | BNB Smart Chain testnet (chainId 97) |
| Deployer (write-only for deployment) | [`0x485Df288E746a65BA8c73dB9464E0Afc61cef0b6`](https://testnet.bscscan.com/address/0x485Df288E746a65BA8c73dB9464E0Afc61cef0b6) |
| Deployment tx | [`0xe5b0c7f3…5da26d`](https://testnet.bscscan.com/tx/0xe5b0c7f3b8a7da142d21b0d05489bd5851730045dbf985958165c5bfeb5da26d) |
| Deploy block | 151029201 |
| Deploy gas used | 2650024 |
| Deployed at | 2026-12-28T02:20:47.051Z |
| Source verification | **Verified — Exact Match on BscScan testnet** (compiler 0.8.27, optimizer 200 runs, cancun) · also verified on Sourcify (chain 97, exact match) |
| Verification links | [BscScan #code](https://testnet.bscscan.com/address/0x71d391d58e4bf077f76c2e449bae1bb75324a129#code) · [Sourcify repo](https://repo.sourcify.dev/contracts/full_match/97/0x71d391d58e4bf077f76c2e449bae1bb75324a129/) |
| **Lender gate example** (`AttestationGate`) | [`0x47574b6080e402b2a9ce1a8b57a417c4d82d73ef`](https://testnet.bscscan.com/address/0x47574b6080e402b2a9ce1a8b57a417c4d82d73ef) — deployed by tx [`0xfb7e690f…e0e03b`](https://testnet.bscscan.com/tx/0xfb7e690f7303d494002d2ca53597c7919c63730895d6068d214a2a7da6e0e03b) (block 151037539, gas 372942, `maxAttestationAge = 0`). Source verified on BscScan testnet (Exact Match) and Sourcify (exact match). |
| Zama FHEVM preset | `bscTestnet` from `@zama-fhe/sdk/chains` (ACL `0x9Adac873Ae2f737AF011f0778305Cff0B220ac36`, KMS verifier `0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB`) |

## Testnet-only Demo Mode accounts (burner wallets, no real value)

| Role | Address | Fund 1 | Fund 2 | Fund 3 | Fund 4 |
|---|---|---|---|---|---|
| Fund Manager | [`0xa94bB36a978A0b027Cd069101E404A7358c6f73C`](https://testnet.bscscan.com/address/0xa94bB36a978A0b027Cd069101E404A7358c6f73C) | manager | manager | manager | manager |
| Custodian A | [`0xDa7c48EE3DC657634C6bd7F8f68170BFBaBc532A`](https://testnet.bscscan.com/address/0xDa7c48EE3DC657634C6bd7F8f68170BFBaBc532A) | custodian | custodian | custodian | custodian |
| Custodian B | [`0x5f9A577b26B8698EA0F9054B71405eDE7b1372cD`](https://testnet.bscscan.com/address/0x5f9A577b26B8698EA0F9054B71405eDE7b1372cD) | custodian | custodian | custodian | custodian |
| Custodian C | [`0x7d7E952c66B0130797282f69Ad8a3aAAf27f8D12`](https://testnet.bscscan.com/address/0x7d7E952c66B0130797282f69Ad8a3aAAf27f8D12) | custodian | custodian | custodian | custodian |
| Auditor | [`0x1a36658b792237f7fBcab61dd4DB122cEc0395Da`](https://testnet.bscscan.com/address/0x1a36658b792237f7fBcab61dd4DB122cEc0395Da) | auditor | auditor | auditor | auditor |

These keys hold BscScan-testnet faucet tBNB only. They are embedded in the frontend on purpose so judges can use Demo Mode without a wallet. Never send real assets to them.

## Published demo results

| Fund | Name | Policy (public) | Status | `isCompliant(fundId)` |
|---|---|---|---|---|
| 1 | Northwind Credit Fund I | liquidity ≥ 80% of liabilities · custodian ≤ 50% of assets | attested · published · **PASS** | `true` |
| 2 | Meridian Trade Finance SPV | liquidity ≥ 60% · custodian ≤ 60% | attested · published · **PASS** | `true` |
| 3 | Harbour Bridge Trade Finance SPV | liquidity ≥ 60% · custodian ≤ 60% | setup only — interactive demo | `false` (not attested yet) |
| 4 | Harbour Bridge Trade Finance SPV II | liquidity ≥ 60% · custodian ≤ 60% | attested · published · **PASS** | `true` |

**What was encrypted on-chain:** every asset line, every bucket total, total assets, liquid assets, total liabilities and the four policy bits exist only as `bytes32` FHEVM ciphertext handles. The only financial bit readable by the public for funds 1, 2 and 4 is the single published verdict.

## Fund #1 — Northwind Credit Fund I

*liquidity ≥ 80% · concentration ≤ 50% · attested · published · **PASS***

| # | Role | Action | Transaction |
|---|---|---|---|
| 1 | manager | `createFund` | [`0x3b3c8199…9b8309`](https://testnet.bscscan.com/tx/0x3b3c819923aeeb55546a5dbe90bf1756d2e65213f16a17aca63f5171ec9b8309) |
| 2 | manager | `setCustodian` | [`0x43eff8c9…49bda0`](https://testnet.bscscan.com/tx/0x43eff8c9fc10107b07886300be71c19658486e4c8b3dad922be6d8c49549bda0) |
| 3 | manager | `setCustodian` | [`0x93d0546f…c347e9`](https://testnet.bscscan.com/tx/0x93d0546f2b3c3a0e25b8acc0afc5bda21b5aa62fd6e30e02de1ba71ddec347e9) |
| 4 | manager | `setCustodian` | [`0x3aa84d3f…88dcb4`](https://testnet.bscscan.com/tx/0x3aa84d3f9dbfb99413a0388ccd4426e643bd73914354cd9845e9f25eb788dcb4) |
| 5 | manager | `setAuditor` | [`0x90e30d0e…048e03`](https://testnet.bscscan.com/tx/0x90e30d0e0ef0f1fa7c470925a91382264891294b47b9d3b8f96c944e14048e03) |
| 6 | custodianA | `submitAsset` | [`0x4c1d5e02…595425`](https://testnet.bscscan.com/tx/0x4c1d5e0272744f082b911ed49dce4b73804fba570e712c7c00bc5e56a6595425) |
| 7 | custodianB | `submitAsset` | [`0xa491c008…05ff46`](https://testnet.bscscan.com/tx/0xa491c008da6a91904f69d214917c16fc480062c4d68a371fbbb720c10205ff46) |
| 8 | custodianB | `submitAsset` | [`0x8fb2dd6e…0bb4a8`](https://testnet.bscscan.com/tx/0x8fb2dd6edb0c127aa55a25703345cfe4d5e411d9754f943d80aa1772760bb4a8) |
| 9 | custodianC | `submitAsset` | [`0xc59a5f57…ac0d3a`](https://testnet.bscscan.com/tx/0xc59a5f575d085111fc770c890afa08f1166a713c54405babd958801486ac0d3a) |
| 10 | custodianC | `submitAsset` | [`0x3440f79c…8cfdd7`](https://testnet.bscscan.com/tx/0x3440f79cd00dd1f7c1406cae59684de709200c7ce48eaa641502f05ed18cfdd7) |
| 11 | manager | `setLiabilities` | [`0x0875c7d0…3e7470`](https://testnet.bscscan.com/tx/0x0875c7d0bb9e3b7ec271ab6a577fbdd818d4afa517ad6655dcf13508753e7470) |
| 12 | manager | `attest` | [`0x07069994…083c0f`](https://testnet.bscscan.com/tx/0x070699942cfa6cdcfc1eebcb78fb5737c8bc1b2db8fa3f655beb5faeb0083c0f) |
| 13 | manager | `publish` | [`0x69e2ca00…22c131`](https://testnet.bscscan.com/tx/0x69e2ca001a696f9288256c42510fa078ba2fdc9e7fce31e1e78c0a02be22c131) |
| 14 | auditor | `finalizePublish` | [`0x91f12114…5658ff`](https://testnet.bscscan.com/tx/0x91f1211466d8e0415822966146bcd6d18b5e593f43dc1bdd3537955d495658ff) |

## Fund #2 — Meridian Trade Finance SPV

*liquidity ≥ 60% · concentration ≤ 60% · attested · published · **PASS** (completed live through the web app)*

| # | Role | Action | Transaction |
|---|---|---|---|
| 1 | manager | `createFund` | [`0x9d62bbdc…ac8836`](https://testnet.bscscan.com/tx/0x9d62bbdcbc665123ac67537d1ea70cc5b1df3ea3073b9f89c52e836005ac8836) |
| 2 | manager | `setCustodian` | [`0x4b0a8531…f983c5`](https://testnet.bscscan.com/tx/0x4b0a8531e5bebe5002f0ac831384ed33040e721c6b907a5be4db000bb7f983c5) |
| 3 | manager | `setCustodian` | [`0x72134006…c56c91`](https://testnet.bscscan.com/tx/0x72134006f31c90d4ee30c4e1850dfa16cd28b7d57bab1bdc12a7fed8ecc56c91) |
| 4 | manager | `setCustodian` | [`0xcdb24b09…3687be`](https://testnet.bscscan.com/tx/0xcdb24b09f80bebf7f1d1962578c2ba7a06f591725ce63a5c02daf9b6b13687be) |
| 5 | manager | `setAuditor` | [`0x8251b181…0b8ba7`](https://testnet.bscscan.com/tx/0x8251b1812e6ad1d46e6f2e81aba6d925325c4aaae8c4818cff4d91f2570b8ba7) |
| 6 | custodianA | `submitAsset` | [`0x2be89c2c…88a037`](https://testnet.bscscan.com/tx/0x2be89c2c0e7577c5f01e876fee3611d822aa9ba80dce1d6225085fe4c188a037) |
| 7 | custodianB | `submitAsset` | [`0x7c29247a…4a2d50`](https://testnet.bscscan.com/tx/0x7c29247a3daf698d0f84882a315df74b65457180fefb5752d5b86a08564a2d50) |
| 8 | custodianC | `submitAsset` | [`0x5105e9c3…5f4515`](https://testnet.bscscan.com/tx/0x5105e9c3fda8025f589a040d900e5971e3b9a503ed2af9f261fb04d7375f4515) |
| 9 | manager | `setLiabilities` | [`0xe9ca1d77…84c5d6`](https://testnet.bscscan.com/tx/0xe9ca1d7721fe6843a4c46628db54f14bdb41bad06668deac7d0ac9f72684c5d6) |
| 10 | manager | `attest` | [`0x26b6949a…08e899`](https://testnet.bscscan.com/tx/0x26b6949a7a371bb344aba164d020f1aa46155a97eb56bfdf912f88444808e899) |
| 11 | manager | `publish` | [`0x63daa507…4bf785`](https://testnet.bscscan.com/tx/0x63daa50737578c628cded12749f241e9a77959764676cf4448ed15a2274bf785) |
| 12 | manager | `finalizePublish` | [`0x77e5cf4f…a6849a`](https://testnet.bscscan.com/tx/0x77e5cf4fc66017aef16ce21d3152f0be922d5625820243de36e57d4380a6849a) |

## Fund #3 — Harbour Bridge Trade Finance SPV

*liquidity ≥ 60% · concentration ≤ 60% · setup only — left open for the interactive Demo Mode walkthrough*

| # | Role | Action | Transaction |
|---|---|---|---|
| 1 | manager | `createFund` | [`0x0728e4f5…440ebd`](https://testnet.bscscan.com/tx/0x0728e4f5f206fc4a2d6edde2c6c735d532791426aad40359db72fb1bdf440ebd) |
| 2 | manager | `setCustodian` | [`0x8c354f11…ef05a0`](https://testnet.bscscan.com/tx/0x8c354f11ca42de424221828f2a8787b76fcfacaf26a1988d9be8c29cc3ef05a0) |
| 3 | manager | `setCustodian` | [`0x8daca657…78dbbb`](https://testnet.bscscan.com/tx/0x8daca657a36093f10e53ae4dc4cd61f789504720dc3473f5f6debc507b78dbbb) |
| 4 | manager | `setCustodian` | [`0x82af9abe…0aba09`](https://testnet.bscscan.com/tx/0x82af9abeaf9ab518e6e9dd8669cc1e2c6039e4746d0fdf0fdd43604cf50aba09) |
| 5 | manager | `setAuditor` | [`0x200a2024…530a28`](https://testnet.bscscan.com/tx/0x200a2024a7586e8843fdf86ec662a349478ce037a7a545083ddbdb0b32530a28) |

## Fund #4 — Harbour Bridge Trade Finance SPV II

*liquidity ≥ 60% · concentration ≤ 60% · attested · published · **PASS** (full flow executed live for the demo video)*

| # | Role | Action | Transaction |
|---|---|---|---|
| 1 | manager | `createFund` | [`0x6697d0ad…f1275a`](https://testnet.bscscan.com/tx/0x6697d0adb80c72432349832d572ebd2a30bb6164634b93cec53113d3cef1275a) |
| 2 | manager | `setCustodian` | [`0xe14807b5…e1bf2a`](https://testnet.bscscan.com/tx/0xe14807b5d0389bf4d338d65a2f0b2a605bd71fc125b694246b36d04b1ae1bf2a) |
| 3 | manager | `setCustodian` | [`0xa803514d…e87dff`](https://testnet.bscscan.com/tx/0xa803514deacb2eae4c9ca9ddf145847990bb27b3c31e41f95b8e934584e87dff) |
| 4 | manager | `setCustodian` | [`0x238154cb…5539ed`](https://testnet.bscscan.com/tx/0x238154cb1a4edab0b730d6a480c5981ec9046ca45bca2b59c775a052de5539ed) |
| 5 | manager | `setAuditor` | [`0xbf089cb9…b92bd1`](https://testnet.bscscan.com/tx/0xbf089cb9007386248fc4e802f7a6e76e4e8d8e4db1ead4e2038723fd20b92bd1) |
| 6 | custodianA | `submitAsset` | [`0x256452f0…743e9f`](https://testnet.bscscan.com/tx/0x256452f05364e7ef5a3d42d5fe570b4056814ccb48033f9bf0f3041765743e9f) |
| 7 | custodianB | `submitAsset` | [`0x3287be5c…a62990`](https://testnet.bscscan.com/tx/0x3287be5ceaa93015c2441b5a3af22f4e4bf5f62e8a3f61b0ddf20cd408a62990) |
| 8 | custodianC | `submitAsset` | [`0x5b1cce31…693b30`](https://testnet.bscscan.com/tx/0x5b1cce31aa971f37b2d73d6357135d4b75ba7f2ff6e8b3e6ece53209a1693b30) |
| 9 | manager | `setLiabilities` | [`0x8f293c09…9b00aa`](https://testnet.bscscan.com/tx/0x8f293c098f0dcbe18b5e795df794b6d24c32a88678699f139b3e5d71959b00aa) |
| 10 | manager | `attest` | [`0x0e03567e…046fb9`](https://testnet.bscscan.com/tx/0x0e03567e460953bd1bf8f30a1c55dedf551c427b4fb0f8e1d7e08ad63c046fb9) |
| 11 | manager | `publish` | [`0x6ba864af…73d05a`](https://testnet.bscscan.com/tx/0x6ba864af52bcdeca106d31643eca77af4a2f081109dbdfcf7a8353801473d05a) |
| 12 | manager | `finalizePublish` | [`0x16920dab…dd5ad5`](https://testnet.bscscan.com/tx/0x16920dabe7f4b590878fb8a1f73dc1b6d162a530b6b2b661790487f04bdd5ad5) |

## Re-check without trusting this document

```bash
# from the repository root (no private key needed)
node scripts/verify-state.mjs
```

Or call the contract directly:

```solidity
getAttestation(1) // -> (published: true, compliant: true, publishedAt: 1798424763)
isCompliant(1)    // -> true
getAttestation(2) // -> (published: true, compliant: true, publishedAt: ...)
getFund(3)        // -> setup: 3 custodians whitelisted, 0 submitted
```

## Test suite

`npm test` runs **22 Hardhat tests** (FHEVM cleartext stack) covering:

- fund creation & policy validation; manager-only custodian / auditor management (max 5 custodians, 2 minimum submitters; removed-then-readded custodians are not duplicated)
- encrypted asset submission by whitelisted custodians, resubmission replaces (no double counting), manager-only encrypted liabilities; ciphertext produced for another account is rejected (input proof binding)
- frozen inputs after `attest()`; aggregate access goes only to the auditor set at attest time
- policy logic: passing demo fund, solvency failure, liquidity failure, concentration failure, equality at every threshold
- ACL privacy: a custodian decrypts only its own lines (manager, auditor, other custodians and outsiders are refused); only manager + auditor decrypt aggregates; outsiders refused
- publication: only the overall bit becomes publicly decryptable; KMS proof verified on-chain; forged verdict rejected; double finalize rejected; FAIL verdict published correctly
- **AttestationGate (lender integration, 4 tests):** denies unknown / unpublished funds, approves a finalized compliant fund and emits `BorrowApproved`, rejects a published FAIL verdict, and rejects a verdict older than the gate's staleness window.

> Gas notes (BSC testnet, measured in seed transactions): BlindLedgerAttestation deploy 2,650,024 · AttestationGate deploy 372,942 · submitAsset 437k–489k · setLiabilities 316,640 · attest (3 custodians) 1,328,802 · publish 87,786 · finalizePublish 381,051.

## Lender gate live checks (AttestationGate)

Deployed at [`0x47574b6080e402b2a9ce1a8b57a417c4d82d73ef`](https://testnet.bscscan.com/address/0x47574b6080e402b2a9ce1a8b57a417c4d82d73ef) — see [`0xfb7e690f…e0e03b`](https://testnet.bscscan.com/tx/0xfb7e690f7303d494002d2ca53597c7919c63730895d6068d214a2a7da6e0e03b). Read with `checkBorrow(fundId)` on BscScan testnet or on the Verify page.

| Fund | `registry.isCompliant(fundId)` | `gate.checkBorrow(fundId)` |
|---|---|---|
| #1 Northwind Credit Fund I | `true` | `(true, "ok")` |
| #2 Meridian Trade Finance SPV | `true` | `(true, "ok")` |
| #3 Harbour Bridge Trade Finance SPV | `false` | `(false, "no published attestation")` |
| #4 Harbour Bridge Trade Finance SPV II | `true` | `(true, "ok")` |
