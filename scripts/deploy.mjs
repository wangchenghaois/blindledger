// Deploys BlindLedgerAttestation to BNB Smart Chain testnet (chainId 97).
// Reads DEPLOYER_PRIVATE_KEY from the local .env file (never printed).
// Writes deployments/bsc-testnet.json with the public address and deploy tx hash.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createPublicClient, createWalletClient, http, formatEther } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { bscTestnet } from 'viem/chains';

if (existsSync('.env')) process.loadEnvFile('.env');

const rpc = process.env.BSC_TESTNET_RPC_URL || 'https://bsc-testnet-dataseed.bnbchain.org';
const pk = process.env.DEPLOYER_PRIVATE_KEY;
if (!pk) throw new Error('DEPLOYER_PRIVATE_KEY missing in .env');

const artifact = JSON.parse(
  readFileSync('artifacts/contracts/BlindLedgerAttestation.sol/BlindLedgerAttestation.json', 'utf8'),
);

const account = privateKeyToAccount(pk);
const publicClient = createPublicClient({ chain: bscTestnet, transport: http(rpc) });
const walletClient = createWalletClient({ account, chain: bscTestnet, transport: http(rpc) });

const balance = await publicClient.getBalance({ address: account.address });
console.log(`Deployer: ${account.address}`);
console.log(`Balance : ${formatEther(balance)} tBNB`);
if (balance === 0n) throw new Error('Deployer has no tBNB. Fund it first.');

console.log('Sending deployment transaction...');
const hash = await walletClient.deployContract({
  abi: artifact.abi,
  bytecode: artifact.bytecode,
  args: [],
});
console.log(`Deploy tx: ${hash}`);

const receipt = await publicClient.waitForTransactionReceipt({ hash });
if (receipt.status !== 'success') throw new Error(`Deployment reverted: ${hash}`);

console.log(`Contract: ${receipt.contractAddress}`);
console.log(`Block   : ${receipt.blockNumber}`);
console.log(`Gas used: ${receipt.gasUsed}`);

const existing = existsSync('deployments/bsc-testnet.json')
  ? JSON.parse(readFileSync('deployments/bsc-testnet.json', 'utf8'))
  : {};
const out = {
  ...existing,
  chainId: 97,
  network: 'bsc-testnet',
  address: receipt.contractAddress,
  deployer: account.address,
  deployTxHash: hash,
  deployBlock: Number(receipt.blockNumber),
  deployGasUsed: String(receipt.gasUsed),
  deployedAt: new Date().toISOString(),
};
writeFileSync('deployments/bsc-testnet.json', JSON.stringify(out, null, 2), 'utf8');
console.log('Saved deployments/bsc-testnet.json');
