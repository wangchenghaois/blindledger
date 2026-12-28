// Verifies the deployed BlindLedgerAttestation source on Sourcify (no API key required).
// Sourcify: https://sourcify.dev — supported chains include BNB Smart Chain Testnet (97).
// Usage: node scripts/verify-sourcify.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const dep = JSON.parse(readFileSync('deployments/bsc-testnet.json', 'utf8'));
const buildInfoFile = readdirSync('artifacts/build-info').find(
  (f) => f.endsWith('.json') && !f.endsWith('.output.json'),
);
if (!buildInfoFile) throw new Error('No build-info found. Run `npm run compile` first.');
const bi = JSON.parse(readFileSync(`artifacts/build-info/${buildInfoFile}`, 'utf8'));

const input = {
  language: bi.input.language,
  sources: bi.input.sources,
  settings: bi.input.settings,
};
const contractId = Object.keys(input.sources).find((s) => s.endsWith('BlindLedgerAttestation.sol'));
if (!contractId) throw new Error('BlindLedgerAttestation.sol not found in build-info sources');
const contractIdentifier = `${contractId}:BlindLedgerAttestation`;

const server = 'https://sourcify.dev/server';
const body = {
  stdJsonInput: input,
  compilerVersion: bi.solcLongVersion,
  contractIdentifier,
  creationTransactionHash: dep.deployTxHash,
};

console.log(`Submitting to Sourcify: chain 97, ${dep.address}, ${contractIdentifier}`);
const res = await fetch(`${server}/v2/verify/97/${dep.address}`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});
const text = await res.text();
console.log(`HTTP ${res.status}: ${text.slice(0, 400)}`);
if (res.status === 409) {
  console.log('Already verified on Sourcify.');
  process.exit(0);
}
if (!res.ok) process.exit(1);

const { verificationId } = JSON.parse(text);
if (!verificationId) process.exit(1);

for (let i = 0; i < 40; i += 1) {
  await new Promise((r) => setTimeout(r, 3000));
  const pollRes = await fetch(`${server}/v2/verify/${verificationId}`);
  const job = await pollRes.json();
  console.log(`poll ${i + 1}:`, JSON.stringify(job).slice(0, 400));
  if (job.isJobCompleted) {
    const contract = job.contract || {};
    const match = contract.match || null;
    const out = {
      verificationId,
      match,
      creationMatch: contract.creationMatch || null,
      runtimeMatch: contract.runtimeMatch || null,
      verifiedAt: contract.verifiedAt || new Date().toISOString(),
      etherscanSubmitted: Boolean(job.externalVerifications?.etherscan?.verificationId),
      links: {
        repo: `https://repo.sourcify.dev/contracts/${match === 'exact_match' ? 'full_match' : 'partial_match'}/97/${dep.address}/`,
        server: `${server}/v2/contract/97/${dep.address}`,
      },
    };
    dep.sourcify = out;
    writeFileSync('deployments/bsc-testnet.json', JSON.stringify(dep, null, 2), 'utf8');
    console.log('Completed:', JSON.stringify(out));
    process.exit(match ? 0 : 1);
  }
}
console.log('Timed out waiting for Sourcify job.');
process.exit(1);
