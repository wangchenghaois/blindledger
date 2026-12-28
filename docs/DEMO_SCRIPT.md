# BlindLedger — live Demo Mode walkthrough (for judges & recording)

**Open:** https://wangchenghaois.github.io/blindledger/ · Contract:
[`0x71d391d58e4bf077f76c2e449bae1bb75324a129`](https://testnet.bscscan.com/address/0x71d391d58e4bf077f76c2e449bae1bb75324a129)
· **Video version (2:43):** https://wangchenghaois.github.io/blindledger/video/

> Fund status today: **#1, #2 and #4 are published PASS** (Fund #4 was completed live on camera for the
> video), and **#3 is left in Setup** so you can run the whole flow yourself with the steps below.

Demo Mode uses five **testnet-only burner wallets** embedded in the app (Fund Manager, Custodian A/B/C,
Auditor). Every click sends a real transaction to BNB Smart Chain testnet and every decryption goes
through Zama's KMS relayer. No wallet extension or real funds are needed. The five roles live in the
role switcher at the top of the Fund room.

---

## Part A — Inspect a published fund (`#1 Northwind Credit Fund I`, PASS)

| Step | Role | Action | Expected result |
|---|---|---|---|
| 1 | Fund Manager | Open the app (Fund #1 selected by default). In **Encrypted totals**, click **Decrypt totals & checks** | After ~2–10 s: Total assets **14,500,000.00**, Liquid assets **9,500,000.00**, Total liabilities **9,000,000.00**; buckets **6,500,000.00 / 3,000,000.00 / 5,000,000.00**; Solvency, Liquidity, Concentration, Overall → **PASS** |
| 2 | Fund Manager | In **Custodian lines**, click **Try decrypt** on Custodian A (`0xDa7c…532A`) | Red box: *Refused by Zama KMS: this account is not authorized to decrypt that value…* |
| 3 | Custodian A | Switch role to **Custodian A** → in **My submitted lines** click **Decrypt my lines** | Cash & stablecoins **6,000,000.00** (liquid / other: not submitted) |
| 4 | Custodian A | In **Encrypted totals**, click **Decrypt totals & checks** | Refused by Zama KMS — a custodian cannot read aggregates |
| 5 | Auditor | Switch role to **Auditor** → **Decrypt totals & checks** | Totals and checks decrypt (auditor is on the ACL) |
| 6 | Auditor | **Try decrypt** on Custodian A's line | Refused — the auditor never sees individual lines |
| 7 | Any | Open **Verify a fund** in the top navigation | Wallet-free page: big **PASS**, `isCompliant(1) → true`, `getAttestation(1)` tuple, BscScan link |
| 8 | Any | On the Verify page, look at the **Example lender gate · AttestationGate** box | `checkBorrow(1) → (true, "ok")` — *a loan to this fund would be allowed*. Check fund #3 instead: `checkBorrow(3) → (false, "no published attestation")` — denied |

## Part B — Run the entire flow live (`#3 Harbour Bridge Trade Finance SPV`, Setup)

Select fund card **#3** (Setup · 0/3 submitted). The app shows the suggested demo numbers for each role.

| Step | Role | Action | Expected result |
|---|---|---|---|
| 1 | Custodian A | Cash & stablecoins: `3000000` → **Encrypt & submit** | Status banner confirms a real testnet tx; party list shows `submitted` |
| 2 | Custodian B | Liquid securities: `2000000` → **Encrypt & submit** | submitted |
| 3 | Custodian C | Other assets: `5000000` → **Encrypt & submit** | submitted (3/3) |
| 4 | Fund Manager | Step 1: `4000000` → **Encrypt & submit** | "submitted" badge appears; Attest button enables |
| 5 | Fund Manager | Step 3: **Attest: run the 3 policy checks on encrypted data** | Inputs freeze; panel switches to the publish flow |
| 6 | Fund Manager | **Publish the verdict (one bit)** | App sends `publish`, fetches the KMS public decryption proof, sends `finalizePublish`; green **PASS** verdict box appears; `isCompliant(3) → true` |
| 7 | Auditor | **Decrypt totals & checks** | Total assets **10,000,000.00**, liquid **5,000,000.00**, liabilities **4,000,000.00**, all checks **PASS** |
| 8 | Fund Manager | Open **On-chain evidence for this fund** in the Public record card | Every transaction for fund #3, clickable to BscScan testnet |

Optional: as Fund Manager open **Create a new fund room**, set a name + two percentages, press
**Create fund on BNB testnet**, then use **Quick add** chips for the demo custodians and **Use demo
Auditor**, and repeat the flow from scratch.

---

## FAQ for reviewers

- **"Is any of this real?"** Yes. Contract `0x71d3…a129` is verified on BscScan testnet; funds #1 and #2
  were attested and published with real FHE transactions; every tx hash is in `docs/EVIDENCE.md`.
- **"Where does decryption happen?"** Off-chain through Zama's KMS relayer. The browser signs an EIP-712
  permit (silently for burner wallets, via the wallet for injected wallets) and receives only the
  cleartexts its address is allowed to see.
- **"Who can see a custodian's numbers?"** Only that custodian. Not the manager, not the auditor, not
  the public. Try it in Part A steps 2–6.
- **"What does the public learn?"** That the fund exists, the public policy thresholds, who participates
  and when, and — only after the manager publishes — a single bit: the overall policy verdict.
- **"Can I use my own wallet?"** Yes: *Connect your own wallet instead* → MetaMask on BNB Smart Chain
  testnet (chainId 97). You need tBNB for gas (faucet: Telegram `@bnbchain_official_bot`).
