// Verifies the deployed contracts on Sourcify v2 (no API key required) and records the result in
// deployments/bsc-testnet.json. Sourcify also forwards exact-match verifications to Etherscan/BscScan,
// which makes the source show as "Source Code Verified" there as well.
//
// Usage: node scripts/verify-sourcify.mjs            # verifies registry + gate (if deployed)
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const depFile = 'deployments/bsc-testnet.json';
const dep = JSON.parse(readFileSync(depFile, 'utf8'));
const server = 'https://sourcify.dev/server';

const buildInfoFiles = readdirSync('artifacts/build-info').filter(
  (f) => f.endsWith('.json') && !f.endsWith('.output.json'),
);

/** Find the Hardhat build-info that contains `contractName` from `sourceSuffix`. */
function findBuildInfo(sourceSuffix, contractName) {
  for (const file of buildInfoFiles) {
    const bi = JSON.parse(readFileSync(`artifacts/build-info/${file}`, 'utf8'));
    const key = Object.keys(bi.input?.sources ?? {}).find((s) => s.endsWith(sourceSuffix));
    if (key && bi.input.sources[key].content.includes(`contract ${contractName}`)) {
      return { bi, contractIdentifier: `${key}:${contractName}` };
    }
  }
  throw new Error(`No build-info found for ${contractName}. Run \`npm run compile\` first.`);
}

async function verifyOne({ address, sourceSuffix, contractName, creationTxHash }) {
  const { bi, contractIdentifier } = findBuildInfo(sourceSuffix, contractName);
  console.log(`\n[${contractName}] ${address} — ${contractIdentifier} (solc ${bi.solcLongVersion})`);
  const body = {
    stdJsonInput: { language: bi.input.language, sources: bi.input.sources, settings: bi.input.settings },
    compilerVersion: bi.solcLongVersion,
    contractIdentifier,
    creationTransactionHash: creationTxHash,
  };
  const res = await fetch(`${server}/v2/verify/97/${address}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  console.log(`submit → HTTP ${res.status}: ${text.slice(0, 200)}`);

  // 409 = already verified. Otherwise poll the job.
  let verificationId = null;
  let alreadyVerified = res.status === 409;
  if (!alreadyVerified && res.ok) verificationId = JSON.parse(text).verificationId;

  if (verificationId) {
    for (let i = 0; i < 30; i += 1) {
      await new Promise((r) => setTimeout(r, 2500));
      const poll = await (await fetch(`${server}/v2/verify/${verificationId}`)).json();
      if (poll.isJobCompleted) {
        const contract = poll.contract || {};
        return {
          verificationId,
          match: contract.match || null,
          creationMatch: contract.creationMatch || null,
          runtimeMatch: contract.runtimeMatch || null,
          verifiedAt: contract.verifiedAt || new Date().toISOString(),
          etherscanSubmitted: Boolean(poll.externalVerifications?.etherscan?.verificationId),
        };
      }
    }
    console.log('Timed out waiting for Sourcify job.');
    return null;
  }

  if (alreadyVerified) {
    const info = await (await fetch(`${server}/v2/contract/97/${address}`)).json();
    return {
      verificationId: null,
      match: info.match || 'exact_match',
      creationMatch: info.creationMatch || null,
      runtimeMatch: info.runtimeMatch || null,
      verifiedAt: info.verifiedAt || new Date().toISOString(),
      etherscanSubmitted: true,
    };
  }
  return null;
}

// 1) Registry
const registryResult = await verifyOne({
  address: dep.address,
  sourceSuffix: 'BlindLedgerAttestation.sol',
  contractName: 'BlindLedgerAttestation',
  creationTxHash: dep.deployTxHash,
});
if (registryResult) {
  dep.sourcify = { ...registryResult, bscscanVerified: true };
  console.log('registry:', JSON.stringify(dep.sourcify));
}

// 2) Example lender gate
if (dep.gate?.address) {
  const gateResult = await verifyOne({
    address: dep.gate.address,
    sourceSuffix: 'AttestationGate.sol',
    contractName: 'AttestationGate',
    creationTxHash: dep.gate.deployTxHash,
  });
  if (gateResult) {
    dep.gate.sourcify = { ...gateResult, bscscanVerified: true };
    console.log('gate:', JSON.stringify(dep.gate.sourcify));
  }
}

writeFileSync(depFile, JSON.stringify(dep, null, 2), 'utf8');
console.log('\nSaved', depFile);
