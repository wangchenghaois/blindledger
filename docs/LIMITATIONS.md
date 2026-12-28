# BlindLedger — Limitations, Threat Model & Roadmap

BlindLedger is a **testnet prototype** built for the BNB Privacy Hackathon (Zama track). It has not been
independently audited. This page lists what it does not protect against and where a production system
would need to go further.

## 1. Privacy limitations

1. **Metadata is public.** Addresses, roles, block timestamps, submission order, which bucket was
   submitted and whether a verdict was published are all visible on-chain. Only amounts are encrypted.
2. **Thresholds are public policy.** A passing verdict under a strict threshold (e.g. liquidity ≥ 100% of
   liabilities) tells observers something about the fund even without seeing numbers. Lenders should
   interpret a PASS together with the public policy parameters.
3. **Aggregate disclosure.** Manager and auditor decrypt totals, buckets and the three sub-checks. A
   custodian who knows its own numbers can subtract them from aggregates; with only two submitting
   custodians, each can infer the other's total (not its bucket split). Use at least 3 custodians for
   better separation.
4. **No revocation of ACL grants.** Zama ACL permissions are persistent for a given handle. Once an
   auditor has decrypted a handle, switching auditors cannot un-share that handle. `setAuditor` is
   therefore frozen at attest time; create a fresh fund room for a new reporting period or counterparty.
5. **One attestation per fund.** The contract stores a single attestation per fund; there is no
   multi-period history, no rolling updates and no "re-attest". A new period requires a new fund.
6. **Sub-check bits stay private on purpose.** After publication the public learns only the overall
   verdict. The manager and auditor can still decrypt the three sub-checks, because they were on the
   attest-time ACL.
7. **Relayer & KMS visibility.** User decryptions and public-decryption requests go through Zama's
   relayer. The relayer sees which handles are requested, by which address and when (it cannot decrypt
   without an authorised permit/signature). Self-hosted relayers are future work.
8. **Cross-fund correlation.** Public fund names, manager/auditor addresses and timing allow linking
   fund rooms that reuse the same wallets. There is no anonymity set.

## 2. Correctness & input limitations

1. **Inputs are self-reported.** Custodians can submit arbitrary numbers. The contract proves arithmetic
   over what was submitted, not that it reflects real-world custody. Legal agreements, audits and
   reputational stake are still required. Events make submissions attributable to addresses.
2. **Threshold overflow bound.** Products such as `liquidAssets × 10_000` are computed modulo `2^64`.
   They are overflow-free for amounts up to ~`1.84 × 10^15` units (≈ 1.84 billion tokens at 6 decimals).
   The contract cannot check plaintext ranges (it never sees the amounts); the frontend does not cap
   inputs. A production version should constrain amounts (e.g. `FHE.le(amount, MAX)` + `FHE.select`).
3. **Rounding / decimals.** Amounts are integer micro-units (6 decimals); no negative values, no FX or
   price conversion. Buckets are hard-coded (cash & stablecoins, liquid securities, other assets).
4. **Roles are immutable.** Manager cannot be transferred; auditor and custodians are frozen at attest.
   Loss of the manager key before attest means the fund cannot be attested; `finalizePublish` is
   permissionless so a lost manager key after `publish()` does not block finalisation.
5. **No slashing or fraud proofs.** A fund that cannot or will not attest simply stays unattested; lenders
   rely on `isCompliant` being false by default.
6. **Gas & HCU bounds.** Up to 5 custodians. Gas on BSC testnet: attest with 3 custodians ≈ 1.33M gas.
   Larger set sizes are capped by `MAX_CUSTODIANS = 5`.
7. **No on-chain secondary checks.** There is no check that a custodian submitted all three buckets, no
   minimum amounts, no cross-fund or cross-period consistency, no sanctions/asset-quality checks.

## 3. Platform & trust assumptions

1. **Zama FHEVM.** Ciphertext execution, ACL and KMS verification rely on Zama's contracts on BSC testnet
   and the correctness of the FHEVM cleartext/FHE stack. The published bit depends on the KMS signature
   verified via `FHE.checkSignatures`.
2. **Relayer liveness.** `publish()` can succeed while the relayer is temporarily unavailable — the
   verdict is finalised whenever a client can fetch the proof (`finalizePublish` is permissionless).
3. **Testnet only.** The contract is deployed on BNB Smart Chain **testnet**. No mainnet deployment, no
   real funds. Zama's mainnet on BNB Chain is planned for 2027.
4. **No audit.** The contracts are small (~330 lines core + ~70 lines example gate) and covered by 22
   Hardhat tests (18 core + 4 AttestationGate integration), but have not been independently audited. Do
   not use with real value.
5. **AttestationGate is an example, not a lending pool.** It demonstrates the consumption pattern
   (`getAttestation` → allow/deny, optional staleness window) and holds no funds; it is not a credit
   assessment of the fund itself.

## 4. Frontend / Demo Mode caveats

1. **Demo Mode burner keys are public by design.** The five testnet wallets in
   `web/src/demo/accounts.ts` are embedded in the bundle so judges can try every role without a wallet.
   They hold faucet tBNB only. Anyone can spend it; that is acceptable for a testnet demo.
2. **Decryption permits are cached by the SDK** in browser storage; using "Use demo" resets the UI but not
   the SDK's permit cache. Permits are scoped to the burner/connected address.
3. **Polling instead of indexing.** The app refreshes fund state every 12 s and after each transaction;
   it does not run an indexer. Historical evidence is read from bundled data (`docs/EVIDENCE.md`).
4. **`eth_getLogs` limits.** The default public BSC testnet RPC rejects wide log ranges; evidence
   collection uses PublicNode (`scripts/collect-evidence.mjs`). The app itself never calls `getLogs`.
5. **Browser support.** Requires a modern browser with WebAssembly + Web Workers (for `@fhevm/sdk`
   encryption in a worker and TFHE WASM). First decryption/encryption can take a few seconds while keys
   are fetched and cached.
6. **Injected-wallet testing.** Demo Mode was exercised end-to-end on BSC testnet; the injected-wallet
   path (MetaMask) implements the same calls using the same wallet client but was not the primary tested
   path.

## 5. What we deliberately did not build

- No token, no fundraising, no yield, no investment product.
- No on-chain identity/KYC or anonymity set.
- No upgradeable proxy or admin pause (the contract is immutable — a security feature, but changes require
  a new deployment and a new fund room).
- No ZK proofs: the design relies on Zama's FHE + KMS model, which is the point of the track.

## 6. Next milestones toward production

1. Independent security review (FHEVM-specific pitfalls: handle type confusion, ACL mistakes, input
   proof binding, public-decryption replay).
2. Amount range guards (`FHE.le` + `FHE.select`) and multi-period attestations with per-period auditor
   disclosure (new handles per period; avoid revoking impossible grants).
3. Factory/registry pattern for many funds + an indexer/subgraph + a keeper that finalises public
   verdicts automatically.
4. Optional lender-side policy templates (e.g. per-loan thresholds) and a consumer example contract
   (`AttestationGate`) showing gating of a lending pool.
5. Zama mainnet on BNB Chain (planned 2027) + mainnet contract verification and monitoring.

See also: [PRIVACY_MODEL.md](PRIVACY_MODEL.md) · [ARCHITECTURE.md](ARCHITECTURE.md) ·
[EVIDENCE.md](EVIDENCE.md)
