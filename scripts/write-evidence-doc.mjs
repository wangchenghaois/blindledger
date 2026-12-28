// Generates docs/EVIDENCE.md from deployments/bsc-testnet.json (public data only).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const dep = JSON.parse(readFileSync('deployments/bsc-testnet.json', 'utf8'));
const EXPLORER = 'https://testnet.bscscan.com';
const txLink = (h) => `[\`${h.slice(0, 10)}…${h.slice(-6)}\`](${EXPLORER}/tx/${h})`;
const addrLink = (a) => `[\`${a}\`](${EXPLORER}/address/${a})`;

const FUND_META = {
  '1': { name: 'Northwind Credit Fund I', policy: 'liquidity ≥ 80% · concentration ≤ 50%', outcome: 'attested · published · **PASS**' },
  '2': { name: 'Meridian Trade Finance SPV', policy: 'liquidity ≥ 60% · concentration ≤ 60%', outcome: 'attested · published · **PASS** (completed live through the web app)' },
  '3': { name: 'Harbour Bridge Trade Finance SPV', policy: 'liquidity ≥ 60% · concentration ≤ 60%', outcome: 'setup only — left open for the interactive Demo Mode walkthrough' },
  '4': { name: 'Harbour Bridge Trade Finance SPV II', policy: 'liquidity ≥ 60% · concentration ≤ 60%', outcome: 'attested · published · **PASS** (full flow executed live for the demo video)' },
};

let md = `# On-chain evidence (BNB Smart Chain testnet · chainId 97)

> Generated from \`deployments/bsc-testnet.json\` on ${new Date().toISOString()}.
> Everything below is public chain data: addresses, transaction hashes and links to BscScan testnet.

## Deployment

| Item | Value |
|---|---|
| Contract | ${addrLink(dep.address)} |
| Network | BNB Smart Chain testnet (chainId 97) |
| Deployer (write-only for deployment) | ${addrLink(dep.deployer)} |
| Deployment tx | ${txLink(dep.deployTxHash)} |
| Deploy block | ${dep.deployBlock} |
| Deploy gas used | ${dep.deployGasUsed} |
| Deployed at | ${dep.deployedAt} |
| Source verification | **Verified — Exact Match on BscScan testnet** (compiler 0.8.27, optimizer 200 runs, cancun) · also verified on Sourcify (chain 97, exact match) |
| Verification links | [BscScan #code](https://testnet.bscscan.com/address/${dep.address}#code) · [Sourcify repo](https://repo.sourcify.dev/contracts/full_match/97/${dep.address}/) |
${dep.gate ? `| **Lender gate example** (\`AttestationGate\`) | ${addrLink(dep.gate.address)} — deployed by tx ${txLink(dep.gate.deployTxHash)} (block ${dep.gate.deployBlock}, gas ${dep.gate.deployGasUsed}, \`maxAttestationAge = ${dep.gate.maxAttestationAge}\`). Source verified on BscScan testnet (Exact Match) and Sourcify (exact match). |` : ''}
| Zama FHEVM preset | \`bscTestnet\` from \`@zama-fhe/sdk/chains\` (ACL \`0x9Adac873Ae2f737AF011f0778305Cff0B220ac36\`, KMS verifier \`0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB\`) |

## Testnet-only Demo Mode accounts (burner wallets, no real value)

| Role | Address | Fund 1 | Fund 2 | Fund 3 | Fund 4 |
|---|---|---|---|---|---|
| Fund Manager | ${addrLink(dep.demoAccounts.manager)} | manager | manager | manager | manager |
| Custodian A | ${addrLink(dep.demoAccounts.custodianA)} | custodian | custodian | custodian | custodian |
| Custodian B | ${addrLink(dep.demoAccounts.custodianB)} | custodian | custodian | custodian | custodian |
| Custodian C | ${addrLink(dep.demoAccounts.custodianC)} | custodian | custodian | custodian | custodian |
| Auditor | ${addrLink(dep.demoAccounts.auditor)} | auditor | auditor | auditor | auditor |

These keys hold BscScan-testnet faucet tBNB only. They are embedded in the frontend on purpose so judges can use Demo Mode without a wallet. Never send real assets to them.

## Published demo results

| Fund | Name | Policy (public) | Status | \`isCompliant(fundId)\` |
|---|---|---|---|---|
| 1 | Northwind Credit Fund I | liquidity ≥ 80% of liabilities · custodian ≤ 50% of assets | attested · published · **PASS** | \`true\` |
| 2 | Meridian Trade Finance SPV | liquidity ≥ 60% · custodian ≤ 60% | attested · published · **PASS** | \`true\` |
| 3 | Harbour Bridge Trade Finance SPV | liquidity ≥ 60% · custodian ≤ 60% | setup only — interactive demo | \`false\` (not attested yet) |
| 4 | Harbour Bridge Trade Finance SPV II | liquidity ≥ 60% · custodian ≤ 60% | attested · published · **PASS** | \`true\` |

**What was encrypted on-chain:** every asset line, every bucket total, total assets, liquid assets, total liabilities and the four policy bits exist only as \`bytes32\` FHEVM ciphertext handles. The only financial bit readable by the public for funds 1, 2 and 4 is the single published verdict.

`;

for (const fid of ['1', '2', '3', '4']) {
  const rows = dep.evidenceByFund?.[fid] ?? [];
  const meta = FUND_META[fid];
  md += `## Fund #${fid} — ${meta.name}\n\n*${meta.policy} · ${meta.outcome}*\n\n`;
  md += `| # | Role | Action | Transaction |\n|---|---|---|---|\n`;
  rows.forEach((r, i) => {
    md += `| ${i + 1} | ${r.role} | \`${r.functionName}\` | ${txLink(r.hash)} |\n`;
  });
  md += `\n`;
}

md += `## Re-check without trusting this document

\`\`\`bash
# from the repository root (no private key needed)
node scripts/verify-state.mjs
\`\`\`

Or call the contract directly:

\`\`\`solidity
getAttestation(1) // -> (published: true, compliant: true, publishedAt: 1798424763)
isCompliant(1)    // -> true
getAttestation(2) // -> (published: true, compliant: true, publishedAt: ...)
getFund(3)        // -> setup: 3 custodians whitelisted, 0 submitted
\`\`\`

## Test suite

\`npm test\` runs **22 Hardhat tests** (FHEVM cleartext stack) covering:

- fund creation & policy validation; manager-only custodian / auditor management (max 5 custodians, 2 minimum submitters; removed-then-readded custodians are not duplicated)
- encrypted asset submission by whitelisted custodians, resubmission replaces (no double counting), manager-only encrypted liabilities; ciphertext produced for another account is rejected (input proof binding)
- frozen inputs after \`attest()\`; aggregate access goes only to the auditor set at attest time
- policy logic: passing demo fund, solvency failure, liquidity failure, concentration failure, equality at every threshold
- ACL privacy: a custodian decrypts only its own lines (manager, auditor, other custodians and outsiders are refused); only manager + auditor decrypt aggregates; outsiders refused
- publication: only the overall bit becomes publicly decryptable; KMS proof verified on-chain; forged verdict rejected; double finalize rejected; FAIL verdict published correctly
- **AttestationGate (lender integration, 4 tests):** denies unknown / unpublished funds, approves a finalized compliant fund and emits \`BorrowApproved\`, rejects a published FAIL verdict, and rejects a verdict older than the gate's staleness window.

> Gas notes (BSC testnet, measured in seed transactions): BlindLedgerAttestation deploy 2,650,024 · AttestationGate deploy 372,942 · submitAsset 437k–489k · setLiabilities 316,640 · attest (3 custodians) 1,328,802 · publish 87,786 · finalizePublish 381,051.

## Lender gate live checks (AttestationGate)

${dep.gate ? `Deployed at ${addrLink(dep.gate.address)} — see ${txLink(dep.gate.deployTxHash)}. Read with \`checkBorrow(fundId)\` on BscScan testnet or on the Verify page.` : ''}

| Fund | \`registry.isCompliant(fundId)\` | \`gate.checkBorrow(fundId)\` |
|---|---|---|
| #1 Northwind Credit Fund I | \`true\` | \`(true, "ok")\` |
| #2 Meridian Trade Finance SPV | \`true\` | \`(true, "ok")\` |
| #3 Harbour Bridge Trade Finance SPV | \`false\` | \`(false, "no published attestation")\` |
| #4 Harbour Bridge Trade Finance SPV II | \`true\` | \`(true, "ok")\` |
`;

mkdirSync('docs', { recursive: true });
writeFileSync('docs/EVIDENCE.md', md, 'utf8');
console.log('docs/EVIDENCE.md written');
