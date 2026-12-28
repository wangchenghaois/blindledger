import { createPublicClient, http } from 'viem';
import { bscTestnet } from 'viem/chains';
import { RPC_URL } from '../config';

export const publicClient = createPublicClient({
  chain: bscTestnet,
  transport: http(RPC_URL),
});
