import { DEPLOYMENT } from './contracts/deployment';

export const CHAIN_ID = 97;
export const CHAIN_ID_HEX = '0x61';
export const CHAIN_NAME = 'BNB Smart Chain Testnet';
export const RPC_URL = 'https://bsc-testnet-dataseed.bnbchain.org';
export const EXPLORER = 'https://testnet.bscscan.com';

export const CONTRACT_ADDRESS = DEPLOYMENT.address as `0x${string}`;
export const IS_DEPLOYED = CONTRACT_ADDRESS !== '0x0000000000000000000000000000000000000000';
export const DEMO_FUND_ID = BigInt(DEPLOYMENT.demoFundId || 0);
export const PLAY_FUND_ID = BigInt(DEPLOYMENT.playFundId || 0);
export const GATE_ADDRESS = (DEPLOYMENT.gateAddress ?? '0x0000000000000000000000000000000000000000') as `0x${string}`;
export const IS_GATE_DEPLOYED = GATE_ADDRESS !== '0x0000000000000000000000000000000000000000';

export const txUrl = (hash: string) => `${EXPLORER}/tx/${hash}`;
export const addressUrl = (address: string) => `${EXPLORER}/address/${address}`;

/** Demo fund #2 leaves room for a guided walkthrough. Suggested numbers for the interactive demo. */
export const PLAY_FUND_HINTS: Record<
  'custodianA' | 'custodianB' | 'custodianC' | 'manager',
  { cash?: number; liquid?: number; other?: number; liabilities?: number; note: string }
> = {
  custodianA: { cash: 3_000_000, note: 'Cash & stablecoins' },
  custodianB: { liquid: 2_000_000, note: 'Liquid securities' },
  custodianC: { other: 5_000_000, note: 'Other assets' },
  manager: { liabilities: 4_000_000, note: 'Total liabilities' },
};
