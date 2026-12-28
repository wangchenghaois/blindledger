// Generates fresh TESTNET-ONLY wallets for BlindLedger:
//   - deployer (key goes to .env, never committed)
//   - 5 demo accounts used by the app's no-wallet Demo Mode (testnet faucet money only)
// Writes .env (git-ignored) and deployments/local-accounts.json (git-ignored).
// Prints ONLY public addresses.
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { writeFileSync, existsSync, mkdirSync } from 'node:fs';

const roles = [
  ['DEMO_MANAGER', 'demoManager'],
  ['DEMO_CUSTODIAN_A', 'demoCustodianA'],
  ['DEMO_CUSTODIAN_B', 'demoCustodianB'],
  ['DEMO_CUSTODIAN_C', 'demoCustodianC'],
  ['DEMO_AUDITOR', 'demoAuditor'],
];

const accounts = {};

// Deployer wallet (kept out of the frontend).
const deployerPk = generatePrivateKey();
const deployer = privateKeyToAccount(deployerPk);
accounts.deployer = { address: deployer.address, privateKey: deployerPk };

// Demo accounts (burner wallets for the public testnet demo only).
for (const [envName, key] of roles) {
  const pk = generatePrivateKey();
  const account = privateKeyToAccount(pk);
  accounts[key] = { address: account.address, privateKey: pk, envName };
}

if (!existsSync('.env')) {
  const lines = [
    '# Local secrets for BlindLedger. NEVER commit this file.',
    'BSC_TESTNET_RPC_URL=https://bsc-testnet-dataseed.bnbchain.org',
    'ETHERSCAN_API_KEY=',
    `DEPLOYER_PRIVATE_KEY=${deployerPk}`,
    '',
    '# Testnet-only demo accounts (also embedded in the public app for Demo Mode).',
    ...roles.map(([envName, key]) => `VITE_${envName}_PRIVATE_KEY=${accounts[key].privateKey}`),
    '',
  ];
  writeFileSync('.env', lines.join('\n'), 'utf8');
} else {
  console.log('.env already exists; left untouched.');
}

mkdirSync('deployments', { recursive: true });
writeFileSync('deployments/local-accounts.json', JSON.stringify(accounts, null, 2), 'utf8');

console.log('Generated testnet-only wallets (addresses only):');
for (const [k, v] of Object.entries(accounts)) {
  console.log(k.padEnd(16), v.address);
}
