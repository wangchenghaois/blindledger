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
  try {
    const result = await sdk.decryption.decryptValues(pairs);
    return result as Record<string, bigint | boolean | string | undefined>;
  } catch (err) {
    const text = `${err instanceof Error ? err.message : String(err)} ${String((err as { cause?: unknown })?.cause ?? '')}`;
    if (!/must not be in the future|requestValidity|startTimestamp is set in the future/i.test(text)) throw err;
    // The SDK stamps the user-decrypt permit with the local clock (Math.floor(Date.now()/1000)).
    // If this device's clock runs even ~1 s ahead of Zama's relayer, the relayer rejects it as
    // "Timestamp must not be in the future". Retry once with a clock safely in the past.
    const realNow = Date.now;
    Date.now = () => realNow() - 30_000;
    try {
      const result = await sdk.decryption.decryptValues(pairs);
      return result as Record<string, bigint | boolean | string | undefined>;
    } finally {
      Date.now = realNow;
    }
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
