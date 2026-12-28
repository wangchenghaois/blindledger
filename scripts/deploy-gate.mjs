// Deploys the example AttestationGate (lender integration) on BSC testnet, pointing at the
// deployed BlindLedgerAttestation registry. Writes the result into deployments/bsc-testnet.json.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createPublicClient, createWalletClient, http, formatEther } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { bscTestnet } from 'viem/chains';

if (existsSync('.env')) process.loadEnvFile('.env');

const rpc = process.env.BSC_TESTNET_RPC_URL || 'https://bsc-testnet-dataseed.bnbchain.org';
const pk = process.env.DEPLOYER_PRIVATE_KEY;
if (!pk) throw new Error('DEPLOYER_PRIVATE_KEY missing in .env');

const artifact = JSON.parse(readFileSync('artifacts/contracts/AttestationGate.sol/AttestationGate.json', 'utf8'));
const dep = JSON.parse(readFileSync('deployments/bsc-testnet.json', 'utf8'));
const MAX_ATTESTATION_AGE = 0; // 0 = staleness check disabled for the demo

const account = privateKeyToAccount(pk);
const publicClient = createPublicClient({ chain: bscTestnet, transport: http(rpc) });
const walletClient = createWalletClient({ account, chain: bscTestnet, transport: http(rpc) });

console.log(`Deployer : ${account.address} (${formatEther(await publicClient.getBalance({ address: account.address }))} tBNB)`);
console.log(`Registry : ${dep.address}`);

const hash = await walletClient.deployContract({
  abi: artifact.abi,
  bytecode: artifact.bytecode,
  args: [dep.address, MAX_ATTESTATION_AGE],
});
console.log(`Deploy tx: ${hash}`);
const receipt = await publicClient.waitForTransactionReceipt({ hash });
if (receipt.status !== 'success') throw new Error(`AttestationGate deployment reverted: ${hash}`);

dep.gate = {
  address: receipt.contractAddress,
  deployTxHash: hash,
  deployBlock: Number(receipt.blockNumber),
  deployGasUsed: String(receipt.gasUsed),
  registry: dep.address,
  maxAttestationAge: MAX_ATTESTATION_AGE,
  deployedAt: new Date().toISOString(),
};
writeFileSync('deployments/bsc-testnet.json', JSON.stringify(dep, null, 2), 'utf8');
console.log(`AttestationGate: ${receipt.contractAddress} (block ${receipt.blockNumber}, gas ${receipt.gasUsed})`);
