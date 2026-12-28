import { ATTESTATION_GATE_ABI } from '../contracts/gateAbi';
import { GATE_ADDRESS, IS_GATE_DEPLOYED } from '../config';
import { publicClient } from './chain';

export type GateCheck = { allowed: boolean; reason: string };

/** Reads the example lender gate: would `AttestationGate.checkBorrow(fundId)` allow a loan? */
export async function fetchGateCheck(fundId: bigint): Promise<GateCheck | null> {
  if (!IS_GATE_DEPLOYED) return null;
  try {
    const raw = (await publicClient.readContract({
      address: GATE_ADDRESS,
      abi: ATTESTATION_GATE_ABI,
      functionName: 'checkBorrow',
      args: [fundId],
    })) as unknown as [boolean, string];
    return { allowed: Boolean(raw[0]), reason: String(raw[1]) };
  } catch {
    return null;
  }
}
