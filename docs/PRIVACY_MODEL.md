# BlindLedger — Privacy Model

> Rules are public. Numbers stay encrypted. One KMS-verified bit goes public.
>
> This document describes exactly what is on-chain in plaintext, what is encrypted, who can decrypt what,
> and which information still leaks. Access is enforced by **Zama's on-chain ACL and KMS**, not by the
> frontend.

## 1. Roles

| Role | Who | What they do |
|---|---|---|
| **Manager** | Creates the fund; sets public policy thresholds; whitelists custodians (≤ 5); sets an auditor; submits encrypted total liabilities; triggers `attest()`; triggers `publish()`. | Sees aggregates + policy bits after attest. **Cannot** decrypt any custodian's lines. |
| **Custodian** (up to 5, ≥ 2 must submit) | Independent holder of fund assets (bank, broker, credit custodian). Submits encrypted amounts for 3 buckets. | Can decrypt **only its own submitted lines**. Cannot decrypt aggregates, checks or other custodians' lines. |
| **Auditor** | Optional address appointed by the manager before attest (e.g. accountant, lender's risk team). | Can decrypt aggregates + the 4 policy bits. **Cannot** decrypt individual custodian lines. |
| **Public / any contract** | Lenders, integrators, observers. | Can read public metadata, the published verdict bit (`isCompliant`, `getAttestation`), and — after `publish()` — request public decryption of the single overall handle. Nothing else. |

## 2. Data classification

| Data | Where it lives | Form on-chain | Who can decrypt |
|---|---|---|---|
| Fund name | `Fund.name` | plaintext `string` | everyone |
| Policy thresholds (`minLiquidityBps`, `maxConcentrationBps`) | `Fund.*` | plaintext `uint16` | everyone |
| Manager, auditor, custodian addresses | `Fund.*`, `isCustodian`, `custodianSubmitted` | plaintext `address` / `bool` | everyone |
| `createdAt`, `attestedAt`, `publishedAt`, flags | `Fund.*` | plaintext `uint64` / `bool` | everyone |
| Each custodian's per-bucket asset lines | `_lines[fundId][custodian][bucket]` | `euint64` ciphertext handle | that custodian + the contract |
| Per-custodian totals (internal sum for concentration check) | `_custodianTotals[fundId][custodian]` | `euint64` | contract only (never shared) |
| Asset-class bucket totals (cash, liquid, other) | `Fund.bucketTotals[3]` | `euint64` | manager, auditor, contract |
| Total assets, liquid assets, total liabilities | `Fund.totalAssets`, `liquidAssets`, `totalLiabilities` | `euint64` | manager, auditor, contract |
| Policy checks: solvency, liquidity, concentration, overall | `Fund.solvencyOk`, `liquidityOk`, `concentrationOk`, `overallOk` | `ebool` | manager, auditor, contract. After `publish()` the **overall** bit is also publicly decryptable; `finalizePublish()` stores it in plaintext |
| Published verdict | `Fund.published`, `Fund.compliant`, `Fund.publishedAt` | plaintext `bool` / `uint64` | everyone |
| Emitted events | `FundCreated`, `CustodianUpdated`, `AuditorUpdated`, `AssetSubmitted`, `LiabilitiesSet`, `Attested`, `PublishRequested`, `AttestationPublished` | no amounts — only ids, addresses, bucket index, handles | everyone |

**Amounts never appear in plaintext anywhere:** not in storage, events, calldata, revert messages or the
published result. The only plaintext number about the fund's finances is the final boolean verdict.

## 3. ACL grant map (what each function grants)

| Function | Caller | Handle created / touched | Persistent grants |
|---|---|---|---|
| `submitAsset` | whitelisted custodian | `amount = FHE.fromExternal(...)`; updated `bucketTotals[bucket]`; updated `_custodianTotals[custodian]` | `amount` → custodian + contract; totals → **contract only** (no reader grants until `attest`) |
| `setLiabilities` | manager | `amount = FHE.fromExternal(...)` | manager + contract |
| `attest` | manager | `totalAssets`, `liquidAssets`, each `bucketTotals[b]`, `totalLiabilities`, `solvencyOk`, `liquidityOk`, `concentrationOk`, `overallOk` | each → contract + manager + auditor (if set). **No grants on `_lines` or `_custodianTotals`.** |
| `publish` | manager | `overallOk` | `FHE.makePubliclyDecryptable(overallOk)` only. The three sub-checks stay private to manager + auditor. The contract is not allowed to revoke ACLs — nothing is un-granted. |
| `finalizePublish` | anyone | verifies `FHE.checkSignatures([overallHandle], abi.encode(compliant), proof)` | stores plaintext `compliant` |

Notes:

- `FHE.fromExternal` binds each ciphertext input to `(contract, msg.sender)`; a custodian cannot submit
  someone else's ciphertext or reuse another fund's proof.
- Only the **submitted bucket totals** are granted to the manager/auditor after `attest()`. The contract
  never calls `FHE.allow` on `_lines[...]` or `_custodianTotals[...]` for any reader.
- The auditor is frozen at `attest()`: `setAuditor` / `setCustodian` / `submitAsset` / `setLiabilities`
  revert with `"Already attested"` afterwards.

## 4. What is computed under FHE

```
totalAssets    = bucketTotals[0] + bucketTotals[1] + bucketTotals[2]
liquidAssets   = bucketTotals[0] + bucketTotals[1]
solvencyOk     = totalAssets >= totalLiabilities
liquidityOk    = liquidAssets * 10_000 >= totalLiabilities * minLiquidityBps
for each submitting custodian c:
    concentrationOk_c = custodianTotal[c] * 10_000 <= totalAssets * maxConcentrationBps
concentrationOk = AND over all submitting custodians
overallOk      = solvencyOk AND liquidityOk AND concentrationOk
```

All operands are `euint64` ciphertexts (thresholds are public plaintext constants). The contract learns
nothing: results are fresh `ebool` handles.

## 5. Publication flow (selective disclosure of one bit)

1. Manager calls `publish(fundId)`. Contract calls `FHE.makePubliclyDecryptable(Fund.overallOk)` and emits
   `PublishRequested(fundId, overallHandle)`.
2. Anyone fetches the public decryption from Zama's relayer (`decryption.decryptPublicValues([handle])`
   in `@zama-fhe/sdk`), receiving the cleartext boolean + a KMS signature (`decryptionProof`).
3. Anyone calls `finalizePublish(fundId, compliant, decryptionProof)`. The contract rebuilds
   `handles = [overallHandle]` and calls
   `FHE.checkSignatures(handles, abi.encode(compliant), decryptionProof)`; a forged value or proof
   reverts. On success it stores `compliant`, `published = true`, `publishedAt` and emits
   `AttestationPublished`.
4. `isCompliant(fundId)` returns `published && compliant`; `getAttestation(fundId)` returns
   `(published, compliant, publishedAt)` — plain, public, composable.

`finalizePublish` is replay-protected by `!published`, and the contract always re-derives the handle
list from storage so a proof for other handles cannot be substituted.

## 6. What still leaks (and how we reduce it)

| Leak | Explanation | Mitigation / honesty |
|---|---|---|
| **Participation graph** | Manager, auditor and custodian addresses are public; events reveal who submitted and when. | Inherent to an on-chain attestation. Funds can use dedicated addresses per custodian. |
| **Timing & activity** | Observers see when lines were submitted, when the attestation ran and when the verdict was published. | None claimed; amounts stay hidden regardless. |
| **Thresholds are public** | The liquidity and concentration percentages are public policy parameters. | By design: lenders must know the rule they rely on. A PASS under a very strict rule (e.g. 100% liquidity) reveals something about the fund, even without numbers. |
| **Single-custodian inference** | If only one custodian submitted, an aggregate would equal that custodian's line. | `MIN_SUBMITTED_CUSTODIANS = 2`: `attest()` reverts until at least two distinct custodians have submitted. With 2 custodians, the manager/auditor learns the **sum**, not the split. |
| **Sum disclosure among few parties** | The manager/auditor sees totals; a custodian who knows its own numbers can subtract and infer the other custodians' aggregate. | Inherent to aggregate disclosure. Choose auditors you trust; use ≥ 3 custodians for stronger separation. |
| **Input self-reporting** | The contract proves arithmetic over submitted ciphertexts, not that the numbers reflect real-world custody. | Legal agreements + auditor due diligence. The contract makes misreporting attributable (submissions are tied to addresses and timestamps); it does not detect it. |
| **Collusion** | Manager + auditor + a custodian can pool what they see; a manager colluding with all custodians sees everything those custodians submit. | Standard threshold-trust caveat; per-custodian lines never leave the custodian, so one honest custodian's numbers stay hidden from the manager. |
| **Auditor cannot be un-disclosed** | Zama ACL grants are not revocable: once an auditor decrypts a handle, changing the auditor later cannot "un-share" that handle. | The auditor is frozen at attestation. Use one fund per reporting period / counterparty for fresh disclosure choices (no multi-period history is stored). |
| **Repeated attestations & patterns** | This prototype stores one attestation per fund. Reusing the same fund id after publishing is not supported (inputs freeze). | Create a new fund room per period; be aware that recurring PASS/FAIL bits and fixed thresholds are themselves observable patterns. |
| **Relayer / KMS metadata** | Decryption and public-decryption requests go through Zama's relayer; the relayer sees who requests which handles and when (it does not learn plaintext unless authorised). | Standard Zama trust model. Self-hosted relayers are future work. |
| **Demo Mode burner keys** | The five demo wallets' private keys are embedded in the public bundle so anyone can try the app without a wallet. | They hold testnet tBNB only and have no role in any real deployment. Real users connect their own wallet. |

## 7. Trust assumptions

- **Zama Protocol (FHEVM):** ciphertext execution integrity (FHEVM executor, ACL, KMS verifier contracts
  on BSC testnet: ACL `0x9Adac…ac36`, KMS verifier `0x1F7C…cdcB`, input verifier `0xDd37…c424`).
- **Zama relayer + KMS:** correct decryption results and KMS signatures; liveness for user/public
  decryption. Confirmed by on-chain `FHE.checkSignatures` for the published bit.
- **Input verifier:** each encrypted input comes with a zero-knowledge input proof bound to the contract
  and sender.
- **No admin keys, no upgradeability:** the contract has no owner, proxy or pause switch. Deployed code is
  final.

## 8. What BlindLedger does NOT claim

- It is **not anonymous**: addresses and timing are public.
- It is **not a substitute for an audit opinion** or legal/regulatory compliance advice.
- It does **not verify real-world custody**; inputs are self-reported by custodians.
- It does **not hide pass/fail**: publishing is an explicit, irreversible decision by the manager.
- It has **not been independently audited**; it is a testnet prototype built for the BNB Privacy Hackathon.
