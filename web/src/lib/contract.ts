import type { Address, Hex } from 'viem';
import { BLIND_LEDGER_ABI } from '../contracts/abi';
import { CONTRACT_ADDRESS } from '../config';
import { publicClient } from './chain';

export type FundInfo = {
  id: bigint;
  manager: Address;
  auditor: Address;
  name: string;
  minLiquidityBps: number;
  maxConcentrationBps: number;
  createdAt: bigint;
  attestedAt: bigint;
  publishedAt: bigint;
  attested: boolean;
  publishRequested: boolean;
  published: boolean;
  compliant: boolean;
  liabilitiesSet: boolean;
  custodianCount: number;
  submittedCount: number;
};

type Raw = Record<string, unknown> & unknown[];

/** viem may decode struct outputs as objects or arrays; support both. */
function pick(raw: unknown, key: string, index: number): unknown {
  const r = raw as Raw;
  return r?.[key] !== undefined ? r[key] : r?.[index];
}

function normalizeFund(id: bigint, raw: unknown): FundInfo {
  return {
    id,
    manager: pick(raw, 'manager', 0) as Address,
    auditor: pick(raw, 'auditor', 1) as Address,
    name: pick(raw, 'name', 2) as string,
    minLiquidityBps: Number(pick(raw, 'minLiquidityBps', 3)),
    maxConcentrationBps: Number(pick(raw, 'maxConcentrationBps', 4)),
    createdAt: BigInt(pick(raw, 'createdAt', 5) as bigint),
    attestedAt: BigInt(pick(raw, 'attestedAt', 6) as bigint),
    publishedAt: BigInt(pick(raw, 'publishedAt', 7) as bigint),
    attested: Boolean(pick(raw, 'attested', 8)),
    publishRequested: Boolean(pick(raw, 'publishRequested', 9)),
    published: Boolean(pick(raw, 'published', 10)),
    compliant: Boolean(pick(raw, 'compliant', 11)),
    liabilitiesSet: Boolean(pick(raw, 'liabilitiesSet', 12)),
    custodianCount: Number(pick(raw, 'custodianCount', 13)),
    submittedCount: Number(pick(raw, 'submittedCount', 14)),
  };
}

export async function fetchFundCount(): Promise<number> {
  const count = await publicClient.readContract({
    address: CONTRACT_ADDRESS,
    abi: BLIND_LEDGER_ABI,
    functionName: 'getFundCount',
  });
  return Number(count);
}

export async function fetchFund(id: bigint): Promise<FundInfo> {
  const raw = await publicClient.readContract({
    address: CONTRACT_ADDRESS,
    abi: BLIND_LEDGER_ABI,
    functionName: 'getFund',
    args: [id],
  });
  return normalizeFund(id, raw);
}

export async function fetchCustodians(id: bigint): Promise<Address[]> {
  const list = await publicClient.readContract({
    address: CONTRACT_ADDRESS,
    abi: BLIND_LEDGER_ABI,
    functionName: 'getCustodians',
    args: [id],
  });
  return [...list] as Address[];
}

export async function fetchIsCustodian(id: bigint, address: Address): Promise<boolean> {
  return publicClient.readContract({
    address: CONTRACT_ADDRESS,
    abi: BLIND_LEDGER_ABI,
    functionName: 'isCustodian',
    args: [id, address],
  });
}

export async function fetchCustodianSubmitted(id: bigint, address: Address): Promise<boolean> {
  return publicClient.readContract({
    address: CONTRACT_ADDRESS,
    abi: BLIND_LEDGER_ABI,
    functionName: 'custodianSubmitted',
    args: [id, address],
  });
}

export async function fetchCustodianLines(
  id: bigint,
  address: Address,
): Promise<[Hex, Hex, Hex]> {
  const raw = await publicClient.readContract({
    address: CONTRACT_ADDRESS,
    abi: BLIND_LEDGER_ABI,
    functionName: 'getCustodianLines',
    args: [id, address],
  });
  const arr = raw as unknown as Hex[];
  return [arr[0], arr[1], arr[2]];
}

export async function fetchBucketTotals(id: bigint): Promise<[Hex, Hex, Hex]> {
  const raw = await publicClient.readContract({
    address: CONTRACT_ADDRESS,
    abi: BLIND_LEDGER_ABI,
    functionName: 'getBucketTotals',
    args: [id],
  });
  const arr = raw as unknown as Hex[];
  return [arr[0], arr[1], arr[2]];
}

export async function fetchTotals(id: bigint): Promise<[Hex, Hex, Hex]> {
  const raw = await publicClient.readContract({
    address: CONTRACT_ADDRESS,
    abi: BLIND_LEDGER_ABI,
    functionName: 'getTotals',
    args: [id],
  });
  const arr = raw as unknown as Hex[];
  return [arr[0], arr[1], arr[2]];
}

export async function fetchChecks(id: bigint): Promise<[Hex, Hex, Hex, Hex]> {
  const raw = await publicClient.readContract({
    address: CONTRACT_ADDRESS,
    abi: BLIND_LEDGER_ABI,
    functionName: 'getChecks',
    args: [id],
  });
  const arr = raw as unknown as Hex[];
  return [arr[0], arr[1], arr[2], arr[3]];
}

export async function fetchAttestation(
  id: bigint,
): Promise<{ published: boolean; compliant: boolean; publishedAt: bigint }> {
  const raw = (await publicClient.readContract({
    address: CONTRACT_ADDRESS,
    abi: BLIND_LEDGER_ABI,
    functionName: 'getAttestation',
    args: [id],
  })) as unknown as [boolean, boolean, bigint];
  return { published: raw[0], compliant: raw[1], publishedAt: raw[2] };
}

export async function fetchIsCompliant(id: bigint): Promise<boolean> {
  return publicClient.readContract({
    address: CONTRACT_ADDRESS,
    abi: BLIND_LEDGER_ABI,
    functionName: 'isCompliant',
    args: [id],
  });
}

export const ZERO_HANDLE = '0x0000000000000000000000000000000000000000000000000000000000000000' as const;

export function isZeroHandle(handle: string | undefined | null): boolean {
  return !handle || /^0x0+$/.test(handle);
}
