import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { createWalletClient, custom, http, type Address, type WalletClient } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { bscTestnet } from 'viem/chains';
import { CHAIN_ID, CHAIN_ID_HEX, CHAIN_NAME, RPC_URL, EXPLORER } from '../config';
import { DEMO_ACCOUNTS, type DemoAccount, type DemoRole } from '../demo/accounts';

export type Connection = { mode: 'demo'; role: DemoRole } | { mode: 'injected'; address: Address };

type Eip1193 = {
  request: (args: { method: string; params?: unknown[] | object }) => Promise<unknown>;
  on?: (event: string, handler: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, handler: (...args: unknown[]) => void) => void;
};

export type WalletContextValue = {
  connection: Connection;
  address: Address;
  isDemo: boolean;
  demoAccount: DemoAccount | null;
  walletClient: WalletClient | null;
  chainOk: boolean;
  notice: string | null;
  clearNotice: () => void;
  selectDemoRole: (role: DemoRole) => void;
  connectInjected: () => Promise<void>;
  disconnect: () => void;
  switchToBscTestnet: () => Promise<void>;
};

const STORAGE_KEY = 'blindledger.connection.v1';
const WalletContext = createContext<WalletContextValue | null>(null);

function getEthereum(): Eip1193 | null {
  if (typeof window === 'undefined') return null;
  const eth = (window as unknown as { ethereum?: Eip1193 }).ethereum;
  return eth ?? null;
}

function readStoredConnection(): Connection {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Connection;
      if (parsed.mode === 'demo' && DEMO_ACCOUNTS.some((a) => a.role === parsed.role)) return parsed;
      if (parsed.mode === 'injected' && typeof parsed.address === 'string' && parsed.address.startsWith('0x')) {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  return { mode: 'demo', role: 'manager' };
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [connection, setConnection] = useState<Connection>(readStoredConnection);
  const [chainOk, setChainOk] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  const demoAccount = useMemo(
    () => (connection.mode === 'demo' ? DEMO_ACCOUNTS.find((a) => a.role === connection.role) ?? DEMO_ACCOUNTS[0] : null),
    [connection],
  );
  const address = (demoAccount ? demoAccount.address : (connection as { mode: 'injected'; address: Address }).address) as Address;

  const walletClient = useMemo<WalletClient | null>(() => {
    if (demoAccount) {
      return createWalletClient({
        account: privateKeyToAccount(demoAccount.privateKey),
        chain: bscTestnet,
        transport: http(RPC_URL),
      }) as unknown as WalletClient;
    }
    const eth = getEthereum();
    if (!eth) return null;
    return createWalletClient({
      account: address,
      chain: bscTestnet,
      transport: custom(eth as never),
    }) as unknown as WalletClient;
  }, [demoAccount, address]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(connection));
    } catch {
      // ignore
    }
  }, [connection]);

  const switchToBscTestnet = useCallback(async () => {
    const eth = getEthereum();
    if (!eth) return;
    try {
      await eth.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: CHAIN_ID_HEX }] });
      setChainOk(true);
    } catch (error) {
      const code = (error as { code?: number })?.code;
      if (code === 4902 || code === -32603) {
        await eth.request({
          method: 'wallet_addEthereumChain',
          params: [
            {
              chainId: CHAIN_ID_HEX,
              chainName: CHAIN_NAME,
              nativeCurrency: { name: 'Test BNB', symbol: 'tBNB', decimals: 18 },
              rpcUrls: [RPC_URL],
              blockExplorerUrls: [EXPLORER],
            },
          ],
        });
        setChainOk(true);
      } else {
        throw error;
      }
    }
  }, []);

  // Track injected wallet account / chain changes.
  useEffect(() => {
    if (connection.mode !== 'injected') return;
    const eth = getEthereum();
    if (!eth?.on) return;

    const onAccountsChanged = (...args: unknown[]) => {
      const accounts = (args[0] as string[]) || [];
      if (!accounts.length) {
        setNotice('Wallet disconnected. Switched to Demo Mode.');
        setConnection({ mode: 'demo', role: 'manager' });
      } else {
        setConnection({ mode: 'injected', address: accounts[0] as Address });
      }
    };
    const onChainChanged = (...args: unknown[]) => {
      const chainId = String(args[0] ?? '');
      setChainOk(parseInt(chainId, 16) === CHAIN_ID);
    };
    eth.on('accountsChanged', onAccountsChanged);
    eth.on('chainChanged', onChainChanged);
    eth
      .request({ method: 'eth_chainId' })
      .then((id) => setChainOk(parseInt(String(id), 16) === CHAIN_ID))
      .catch(() => undefined);

    return () => {
      eth.removeListener?.('accountsChanged', onAccountsChanged);
      eth.removeListener?.('chainChanged', onChainChanged);
    };
  }, [connection.mode]);

  const selectDemoRole = useCallback((role: DemoRole) => {
    setNotice(null);
    setConnection({ mode: 'demo', role });
  }, []);

  const connectInjected = useCallback(async () => {
    const eth = getEthereum();
    if (!eth) {
      throw new Error('No browser wallet found. Install MetaMask (or another EVM wallet) and refresh, or keep using Demo Mode.');
    }
    setNotice(null);
    const accounts = (await eth.request({ method: 'eth_requestAccounts' })) as string[];
    if (!accounts?.length) throw new Error('Wallet returned no accounts.');
    const chainIdHex = String(await eth.request({ method: 'eth_chainId' }));
    if (parseInt(chainIdHex, 16) !== CHAIN_ID) {
      try {
        await eth.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: CHAIN_ID_HEX }] });
        setChainOk(true);
      } catch (error) {
        const code = (error as { code?: number })?.code;
        if (code === 4902 || code === -32603) {
          await eth.request({
            method: 'wallet_addEthereumChain',
            params: [
              {
                chainId: CHAIN_ID_HEX,
                chainName: CHAIN_NAME,
                nativeCurrency: { name: 'Test BNB', symbol: 'tBNB', decimals: 18 },
                rpcUrls: [RPC_URL],
                blockExplorerUrls: [EXPLORER],
              },
            ],
          });
          setChainOk(true);
        } else {
          throw error;
        }
      }
    } else {
      setChainOk(true);
    }
    setConnection({ mode: 'injected', address: accounts[0] as Address });
  }, []);

  const disconnect = useCallback(() => {
    setNotice(null);
    setConnection({ mode: 'demo', role: 'manager' });
  }, []);

  const value = useMemo<WalletContextValue>(
    () => ({
      connection,
      address,
      isDemo: connection.mode === 'demo',
      demoAccount,
      walletClient,
      chainOk,
      notice,
      clearNotice: () => setNotice(null),
      selectDemoRole,
      connectInjected,
      disconnect,
      switchToBscTestnet,
    }),
    [connection, address, demoAccount, walletClient, chainOk, notice, selectDemoRole, connectInjected, disconnect, switchToBscTestnet],
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet(): WalletContextValue {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error('useWallet must be used inside <WalletProvider>');
  return ctx;
}

export type { DemoRole };
