// Rebuilds per-fund on-chain evidence (tx hashes grouped by fund) from contract logs,
// sets demoFundId=1 and playFundId=3 in deployments/bsc-testnet.json.
// Uses PublicNode's BSC testnet RPC because the default BSC dataseed RPC rejects wide eth_getLogs ranges.
import { readFileSync, writeFileSync } from 'node:fs';
import { createPublicClient, http, parseEventLogs } from 'viem';
import { bscTestnet } from 'viem/chains';

const LOGS_RPC = process.env.BSC_TESTNET_LOGS_RPC || 'https://bsc-testnet-rpc.publicnode.com';
const artifact = JSON.parse(
  readFileSync('artifacts/contracts/BlindLedgerAttestation.sol/BlindLedgerAttestation.json', 'utf8'),
);
const abi = artifact.abi;
const file = 'deployments/bsc-testnet.json';
const dep = JSON.parse(readFileSync(file, 'utf8'));

const client = createPublicClient({ chain: bscTestnet, transport: http(LOGS_RPC, { timeout: 30000 }) });

const roleByAddress = {};
for (const [role, address] of Object.entries(dep.demoAccounts)) roleByAddress[address.toLowerCase()] = role;
roleByAddress[dep.deployer.toLowerCase()] = 'deployer';

const LABEL = {
  FundCreated: 'createFund',
  CustodianUpdated: 'setCustodian',
  AuditorUpdated: 'setAuditor',
  AssetSubmitted: 'submitAsset',
  LiabilitiesSet: 'setLiabilities',
  Attested: 'attest',
  PublishRequested: 'publish',
  AttestationPublished: 'finalizePublish',
};

const latest = await client.getBlockNumber();
// Public RPC nodes cap eth_getLogs ranges (PublicNode: 10,000 blocks), so scan in chunks.
const rawLogs = [];
const CHUNK = 10_000n;
for (let from = BigInt(dep.deployBlock); from <= latest; from += CHUNK) {
  const to = from + CHUNK - 1n > latest ? latest : from + CHUNK - 1n;
  const chunk = await client.getLogs({ address: dep.address, fromBlock: from, toBlock: to });
  rawLogs.push(...chunk);
}
const parsed = parseEventLogs({ abi, logs: rawLogs });
console.log(`Fetched ${rawLogs.length} raw logs (${parsed.length} decoded) up to block ${latest}`);

const senderCache = {};
async function senderOf(hash) {
  if (!senderCache[hash]) {
    const tx = await client.getTransaction({ hash });
    senderCache[hash] = tx.from;
  }
  return senderCache[hash];
}

const fundIds = [1n, 2n, 3n, 4n];
const evidenceByFund = {};

for (const fid of fundIds) {
  const rows = [];
  for (const log of parsed) {
    const args = log.args;
    if (!args || args.fundId === undefined || BigInt(args.fundId) !== fid) continue;
    if (!LABEL[log.eventName]) continue;
    rows.push({
      block: Number(log.blockNumber),
      logIndex: Number(log.logIndex),
      functionName: LABEL[log.eventName],
      hash: log.transactionHash,
    });
  }
  rows.sort((a, b) => a.block - b.block || a.logIndex - b.logIndex);
  for (const row of rows) {
    const from = await senderOf(row.hash);
    row.role = roleByAddress[from.toLowerCase()] ?? from.slice(0, 8);
  }
  evidenceByFund[String(fid)] = rows.map((r) => ({
    role: r.role,
    functionName: r.functionName,
    hash: r.hash,
  }));
  console.log(`Fund ${fid}: ${rows.length} evidence transactions`);
}

dep.demoFundId = 1;
dep.playFundId = 3;
dep.evidenceByFund = evidenceByFund;
delete dep.seedTxs;
writeFileSync(file, JSON.stringify(dep, null, 2), 'utf8');
console.log('Updated', file);
