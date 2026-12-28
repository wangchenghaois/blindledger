// Exports the compiled ABI, testnet demo accounts, and deployment info into the web app.
// Run after `npm run compile` and after `node scripts/deploy.mjs` / `node scripts/seed-demo.mjs`.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';

mkdirSync('web/src/contracts', { recursive: true });
mkdirSync('web/src/demo', { recursive: true });

// 1) ABI
const artifact = JSON.parse(
  readFileSync('artifacts/contracts/BlindLedgerAttestation.sol/BlindLedgerAttestation.json', 'utf8'),
);
writeFileSync(
  'web/src/contracts/abi.ts',
  `// AUTO-GENERATED from artifacts/contracts/BlindLedgerAttestation.sol/BlindLedgerAttestation.json\nexport const BLIND_LEDGER_ABI = ${JSON.stringify(artifact.abi, null, 2)} as const;\n`,
  'utf8',
);

// 1b) Example lender gate ABI
const gateArtifactPath = 'artifacts/contracts/AttestationGate.sol/AttestationGate.json';
if (existsSync(gateArtifactPath)) {
  const gateArtifact = JSON.parse(readFileSync(gateArtifactPath, 'utf8'));
  writeFileSync(
    'web/src/contracts/gateAbi.ts',
    `// AUTO-GENERATED from artifacts/contracts/AttestationGate.sol/AttestationGate.json\nexport const ATTESTATION_GATE_ABI = ${JSON.stringify(gateArtifact.abi, null, 2)} as const;\n`,
    'utf8',
  );
}

// 2) Demo accounts (testnet-only burner wallets for Demo Mode; never the deployer)
const accounts = JSON.parse(readFileSync('deployments/local-accounts.json', 'utf8'));
const demo = [
  { role: 'manager', label: 'Fund Manager', key: 'demoManager' },
  { role: 'custodianA', label: 'Custodian A', key: 'demoCustodianA' },
  { role: 'custodianB', label: 'Custodian B', key: 'demoCustodianB' },
  { role: 'custodianC', label: 'Custodian C', key: 'demoCustodianC' },
  { role: 'auditor', label: 'Auditor', key: 'demoAuditor' },
].map((d) => ({
  role: d.role,
  label: d.label,
  address: accounts[d.key].address,
  privateKey: accounts[d.key].privateKey,
}));
writeFileSync(
  'web/src/demo/accounts.ts',
  `// AUTO-GENERATED testnet-only burner wallets for the public Demo Mode.\n// These keys hold BNB Smart Chain TESTNET faucet funds only and have NO real value.\n// Never send real assets to these addresses.\nexport type DemoRole = 'manager' | 'custodianA' | 'custodianB' | 'custodianC' | 'auditor';\nexport interface DemoAccount {\n  role: DemoRole;\n  label: string;\n  address: \`0x\${string}\`;\n  privateKey: \`0x\${string}\`;\n}\n\nexport const DEMO_ACCOUNTS: DemoAccount[] = ${JSON.stringify(demo, null, 2)};\n`,
  'utf8',
);

// 3) Deployment info
const deployFile = 'deployments/bsc-testnet.json';
const deployment = existsSync(deployFile)
  ? JSON.parse(readFileSync(deployFile, 'utf8'))
  : { chainId: 97, address: '0x0000000000000000000000000000000000000000', deployBlock: 0, demoFundId: 0, playFundId: 0 };
writeFileSync(
  'web/src/contracts/deployment.ts',
  `// AUTO-GENERATED deployment info (BSC testnet, chainId 97).\nexport const DEPLOYMENT = ${JSON.stringify(
    {
      chainId: deployment.chainId ?? 97,
      address: deployment.address,
      deployBlock: deployment.deployBlock ?? 0,
      demoFundId: deployment.demoFundId ?? 0,
      playFundId: deployment.playFundId ?? 0,
      gateAddress: deployment.gate?.address ?? '0x0000000000000000000000000000000000000000',
      gateMaxAttestationAge: deployment.gate?.maxAttestationAge ?? 0,
      evidenceByFund: deployment.evidenceByFund ?? {},
      explorer: 'https://testnet.bscscan.com',
    },
    null,
    2,
  )} as const;\n`,
  'utf8',
);

console.log('Exported web/src/contracts/abi.ts, web/src/demo/accounts.ts, web/src/contracts/deployment.ts');
