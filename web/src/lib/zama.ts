import { useEffect, useMemo, useState } from 'react';
import type { WalletClient, Address, Hex } from 'viem';
import { createConfig } from '@zama-fhe/sdk/viem';
import { ZamaSDK } from '@zama-fhe/sdk';
import { web } from '@zama-fhe/sdk/web';
import { bscTestnet as bscTestnetFhe, type FheChain } from '@zama-fhe/sdk/chains';
import { publicClient } from './chain';
import { CONTRACT_ADDRESS, RPC_URL } from '../config';
import { friendlyError } from './format';
import { useWallet } from './wallet';

/** Zama's BSC testnet preset, with the FHE reads pinned to our RPC endpoint. */
export const FHE_CHAIN = {
  ...bscTestnetFhe,
  network: RPC_URL,
} as unknown as FheChain;

export function createZamaSdk(walletClient: WalletClient): ZamaSDK {
  const config = createConfig({
    chains: [FHE_CHAIN],
    publicClient,
    walletClient,
    // The static host has no COOP/COEP headers, so threaded workers (SharedArrayBuffer) are unavailable.
    // Encrypting on the main thread avoids the worker's ~10 s startup timeout before falling back.
    relayers: { [FHE_CHAIN.id]: web({ offloadEncrypt: false }) },
  });
  return new ZamaSDK(config);
}

/** Encrypt one euint64 bound to the contract and the given user. */
export async function encryptUint64(
  sdk: ZamaSDK,
  value: bigint,
  userAddress: Address,
): Promise<{ handle: Hex; inputProof: Hex }> {
  const result = await sdk.encrypt({
    values: [{ value, type: 'euint64' }],
    contractAddress: CONTRACT_ADDRESS,
    userAddress,
  });
  return { handle: result.encryptedValues[0] as Hex, inputProof: result.inputProof };
}

/** User-decrypt handles via the connected signer (EIP-712 permit via wallet / local burner key). */
export async function decryptUserValues(
  sdk: ZamaSDK,
  handles: Hex[],
): Promise<Record<string, bigint | boolean | string | undefined>> {
  if (!handles.length) return {};
  const pairs = handles.map((h) => ({ encryptedValue: h, contractAddress: CONTRACT_ADDRESS }));

  // Zama's relayer rejects user-decrypt permits whose startTimestamp is even one second ahead of
  // its own clock ("Timestamp must not be in the future"). The SDK stamps permits with the device
  // clock via Date.now(), so a PC whose clock is a couple of seconds fast can never decrypt.
  // Treat the clock as 15 s fast for the duration of the call: the permit lands safely in the past
  // (negligible against its validity window) and the SDK's own expiry checks stay consistent.
  const realNow = Date.now;
  const run = async () => {
    Date.now = () => realNow() - 15_000;
    try {
      return await sdk.decryption.decryptValues(pairs);
    } finally {
      Date.now = realNow;
    }
  };
  const isClockSkewError = (err: unknown) => {
    const text = `${err instanceof Error ? err.message : String(err)} ${String((err as { cause?: unknown })?.cause ?? '')}`;
    return /must not be in the future|requestValidity|startTimestamp is set in the future/i.test(text);
  };
  try {
    const result = await run();
    return result as Record<string, bigint | boolean | string | undefined>;
  } catch (err) {
    if (!isClockSkewError(err)) throw err;
    // A permit cached earlier on the unshifted clock is now "in the future" for the shifted
    // clock: wipe cached permits/decrypted values and retry once with the shifted clock.
    try {
      await sdk.permits.clear();
    } catch {
      // ignore: the retry below will surface any real problem
    }
    const result = await run();
    return result as Record<string, bigint | boolean | string | undefined>;
  }
}

/** Publicly decrypt handles (returns clear values + the KMS decryption proof). */
export async function decryptPublicValues(sdk: ZamaSDK, handles: Hex[]) {
  return sdk.decryption.decryptPublicValues(handles);
}

/** Create and dispose a ZamaSDK instance for the active wallet. */
export function useZamaSdk(): { sdk: ZamaSDK | null; error: string | null } {
  const { walletClient, address } = useWallet();
  const [sdk, setSdk] = useState<ZamaSDK | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!walletClient) {
      setSdk(null);
      return;
    }
    let instance: ZamaSDK | null = null;
    try {
      instance = createZamaSdk(walletClient);
      setSdk(instance);
      setError(null);
    } catch (err) {
      setSdk(null);
      setError(friendlyError(err));
    }
    return () => {
      try {
        instance?.terminate();
      } catch {
        // ignore dispose errors
      }
    };
  }, [walletClient, address]);

  return useMemo(() => ({ sdk, error }), [sdk, error]);
}
