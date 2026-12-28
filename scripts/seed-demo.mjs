// Seeds the BlindLedger demo on BNB Smart Chain testnet (chainId 97):
//   1. Tops up the five testnet-only demo burner wallets with a little tBNB for gas.
//   2. Fund #1 "Northwind Credit Fund I": full flow -> 3 custodians submit encrypted
//      asset lines, manager submits encrypted liabilities, attests, publishes, and
//      finalizes the one public verdict bit with the KMS proof. Expected verdict: PASS.
//   3. Fund #2 "Meridian Trade Finance SPV": whitelists custodians + auditor and stays in
//      Setup so anyone can play the whole flow in the web app's Demo Mode.
// Writes results (public data + tx hashes only) to deployments/bsc-testnet.json.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createPublicClient, createWalletClient, http, formatEther, parseEther } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { bscTestnet } from 'viem/chains';
import { createConfig } from '@zama-fhe/sdk/viem';
import { ZamaSDK, memoryStorage } from '@zama-fhe/sdk';
import { node } from '@zama-fhe/sdk/node';
import { bscTestnet as bscTestnetFhe } from '@zama-fhe/sdk/chains';

if (existsSync('.env')) process.loadEnvFile('.env');

const rpc = process.env.BSC_TESTNET_RPC_URL || 'https://bsc-testnet-dataseed.bnbchain.org';
const UNIT = 1_000_000n; // 6 decimals

const artifact = JSON.parse(
  readFileSync('artifacts/contracts/BlindLedgerAttestation.sol/BlindLedgerAttestation.json', 'utf8'),
);
const abi = artifact.abi;
const deploymentFile = 'deployments/bsc-testnet.json';
const deployment = JSON.parse(readFileSync(deploymentFile, 'utf8'));
const contractAddress = deployment.address;
const accounts = JSON.parse(readFileSync('deployments/local-accounts.json', 'utf8'));

if (deployment.demoFundId) {
  console.error(`deployments/bsc-testnet.json already has demoFundId=${deployment.demoFundId}. Aborting to avoid duplicate seeds.`);
  process.exit(1);
}

const publicClient = createPublicClient({ chain: bscTestnet, transport: http(rpc) });
const walletFor = (pk) =>
  createWalletClient({ account: privateKeyToAccount(pk), chain: bscTestnet, transport: http(rpc) });

const wallets = {
  deployer: walletFor(accounts.deployer.privateKey),
  manager: walletFor(accounts.demoManager.privateKey),
  custodianA: walletFor(accounts.demoCustodianA.privateKey),
  custodianB: walletFor(accounts.demoCustodianB.privateKey),
  custodianC: walletFor(accounts.demoCustodianC.privateKey),
  auditor: walletFor(accounts.demoAuditor.privateKey),
};

// One Zama SDK instance per demo role (each is configured with that role's wallet client).
const chainFhe = { ...bscTestnetFhe, network: rpc };
const sdkCache = {};
function getSdk(role) {
  if (!sdkCache[role]) {
    const config = createConfig({
      chains: [chainFhe],
      publicClient,
      walletClient: wallets[role],
      storage: memoryStorage,
      relayers: { [chainFhe.id]: node() },
    });
    sdkCache[role] = new ZamaSDK(config);
  }
  return sdkCache[role];
}

const txs = [];
async function send(role, functionName, args = []) {
  const wallet = wallets[role];
  const hash = await wallet.writeContract({
    address: contractAddress,
    abi,
    functionName,
    args,
    account: wallet.account,
    chain: bscTestnet,
  });
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== 'success') {
    throw new Error(`${role}.${functionName} reverted: ${hash}`);
  }
  console.log(`  [${role}] ${functionName} -> ${hash} (gas ${receipt.gasUsed})`);
  txs.push({ role, functionName, hash, gasUsed: String(receipt.gasUsed) });
  return receipt;
}

async function encryptAmount(role, rawAmount) {
  const sdk = getSdk(role);
  const userAddress = wallets[role].account.address;
  const { encryptedValues, inputProof } = await sdk.encrypt({
    values: [{ value: BigInt(rawAmount), type: 'euint64' }],
    contractAddress,
    userAddress,
  });
  return { encryptedValue: encryptedValues[0], inputProof };
}

async function submitAsset(role, fundId, bucket, wholeTokens) {
  const { encryptedValue, inputProof } = await encryptAmount(role, BigInt(wholeTokens) * UNIT);
  await send(role, 'submitAsset', [fundId, bucket, encryptedValue, inputProof]);
}

async function readFundCount() {
  return publicClient.readContract({ address: contractAddress, abi, functionName: 'getFundCount' });
}

// ---------------------------------------------------------------------------
// 0. Top up demo burner wallets with testnet gas money (from the deployer)
// ---------------------------------------------------------------------------
console.log('Funding demo wallets (testnet gas only)...');
const demoKeys = ['demoManager', 'demoCustodianA', 'demoCustodianB', 'demoCustodianC', 'demoAuditor'];
for (const key of demoKeys) {
  const address = accounts[key].address;
  const balance = await publicClient.getBalance({ address });
  const target = parseEther('0.01');
  if (balance < target) {
    const value = target - balance;
    const hash = await wallets.deployer.sendTransaction({ to: address, value });
    const receipt = await publicClient.waitForTransactionReceipt({ hash });
    console.log(`  funded ${key} ${address} with ${formatEther(value)} tBNB (${hash.slice(0, 12)}...) status=${receipt.status}`);
  } else {
    console.log(`  ${key} already has ${formatEther(balance)} tBNB`);
  }
}

// ---------------------------------------------------------------------------
// 1. Fund #1 — Northwind Credit Fund I (complete flow, verdict PASS)
// ---------------------------------------------------------------------------
console.log('\nSeeding Fund #1: Northwind Credit Fund I (full flow)...');
await send('manager', 'createFund', ['Northwind Credit Fund I', 8000, 5000]);
const demoFundId = await readFundCount();
console.log(`  demoFundId = ${demoFundId}`);

await send('manager', 'setCustodian', [demoFundId, accounts.demoCustodianA.address, true]);
await send('manager', 'setCustodian', [demoFundId, accounts.demoCustodianB.address, true]);
await send('manager', 'setCustodian', [demoFundId, accounts.demoCustodianC.address, true]);
await send('manager', 'setAuditor', [demoFundId, accounts.demoAuditor.address]);

// Custodian A: cash 6,000,000
await submitAsset('custodianA', demoFundId, 0, 6_000_000n);
// Custodian B: liquid securities 3,000,000; other assets 2,000,000
await submitAsset('custodianB', demoFundId, 1, 3_000_000n);
await submitAsset('custodianB', demoFundId, 2, 2_000_000n);
// Custodian C: cash 500,000; other assets 3,000,000
await submitAsset('custodianC', demoFundId, 0, 500_000n);
await submitAsset('custodianC', demoFundId, 2, 3_000_000n);

// Manager: liabilities 9,000,000
{
  const { encryptedValue, inputProof } = await encryptAmount('manager', 9_000_000n * UNIT);
  await send('manager', 'setLiabilities', [demoFundId, encryptedValue, inputProof]);
}

await send('manager', 'attest', [demoFundId]);
await send('manager', 'publish', [demoFundId]);

// Fetch the KMS-signed public decryption of the single verdict bit and finalize on-chain.
const checks = await publicClient.readContract({ address: contractAddress, abi, functionName: 'getChecks', args: [demoFundId] });
const overallHandle = checks[3];
const sdkManager = getSdk('manager');
const publicDecryption = await sdkManager.decryption.decryptPublicValues([overallHandle]);
const verdict = Boolean(publicDecryption.clearValues[overallHandle]);
console.log(`  public verdict decrypted from KMS: ${verdict}`);
await send('auditor', 'finalizePublish', [demoFundId, verdict, publicDecryption.decryptionProof]);

const attestation = await publicClient.readContract({
  address: contractAddress,
  abi,
  functionName: 'getAttestation',
  args: [demoFundId],
});
console.log(`  getAttestation => published=${attestation[0]} compliant=${attestation[1]} at=${attestation[2]}`);

// ---------------------------------------------------------------------------
// 2. Fund #2 — Meridian Trade Finance SPV (left in Setup for interactive play)
// ---------------------------------------------------------------------------
console.log('\nSeeding Fund #2: Meridian Trade Finance SPV (setup only, for interactive demo)...');
await send('manager', 'createFund', ['Meridian Trade Finance SPV', 6000, 6000]);
const playFundId = await readFundCount();
await send('manager', 'setCustodian', [playFundId, accounts.demoCustodianA.address, true]);
await send('manager', 'setCustodian', [playFundId, accounts.demoCustodianB.address, true]);
await send('manager', 'setCustodian', [playFundId, accounts.demoCustodianC.address, true]);
await send('manager', 'setAuditor', [playFundId, accounts.demoAuditor.address]);
console.log(`  playFundId = ${playFundId}`);

// ---------------------------------------------------------------------------
// 3. Save results
// ---------------------------------------------------------------------------
const out = {
  ...deployment,
  demoFundId: Number(demoFundId),
  playFundId: Number(playFundId),
  demoAccounts: {
    manager: accounts.demoManager.address,
    custodianA: accounts.demoCustodianA.address,
    custodianB: accounts.demoCustodianB.address,
    custodianC: accounts.demoCustodianC.address,
    auditor: accounts.demoAuditor.address,
  },
  seededAt: new Date().toISOString(),
  seedTxs: txs,
};
writeFileSync(deploymentFile, JSON.stringify(out, null, 2), 'utf8');
console.log(`\nDone. Saved ${deploymentFile} (${txs.length} seed transactions).`);
console.log('Next: node scripts/export-frontend.mjs');

for (const s of Object.values(sdkCache)) {
  try { s.terminate(); } catch { /* ignore */ }
}
