import type { Hash, WalletClient } from 'viem';
import { bscTestnet } from 'viem/chains';
import { BLIND_LEDGER_ABI } from '../contracts/abi';
import { CONTRACT_ADDRESS } from '../config';
import { publicClient } from './chain';

/** Send a write to the BlindLedger contract and wait for it to be mined successfully. */
export async function writeContract(
  walletClient: WalletClient,
  functionName: string,
  args: unknown[] = [],
): Promise<Hash> {
  const hash = (await walletClient.writeContract({
    address: CONTRACT_ADDRESS,
    abi: BLIND_LEDGER_ABI,
    functionName: functionName as never,
    args: args as never,
    chain: bscTestnet,
    account: walletClient.account ?? null,
  } as never)) as Hash;

  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== 'success') {
    throw new Error(`${functionName} reverted on-chain (${hash})`);
  }
  return hash;
}
