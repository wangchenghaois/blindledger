import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Address } from 'viem';
import { CONTRACT_ADDRESS, DEMO_FUND_ID, IS_DEPLOYED, addressUrl, txUrl } from './config';
import { DEMO_ACCOUNTS, type DemoRole } from './demo/accounts';
import {
  fetchCustodianSubmitted,
  fetchCustodians,
  fetchFund,
  fetchFundCount,
  fetchIsCustodian,
  type FundInfo,
} from './lib/contract';
import { formatBps, friendlyError, shortAddr, shortHash } from './lib/format';
import type { ActivityItem, ActionResult, CustodianState, RunAction, StatusState } from './lib/types';
import { useZamaSdk } from './lib/zama';
import { WalletProvider, useWallet } from './lib/wallet';
import { ActionsPanel, useFundRole } from './components/ActionsPanel';
import { HowItWorks } from './components/HowItWorks';
import { StatePanel } from './components/StatePanel';
import { VerifyView } from './components/VerifyView';
import {
  AddrChip,
  Badge,
  IconArrowRight,
  IconCheck,
  IconExternal,
  IconLock,
  IconShield,
  IconSpinner,
  IconX,
  LogoMark,
} from './components/icons';
import { DEPLOYMENT } from './contracts/deployment';

type Tab = 'room' | 'verify' | 'how';
type Route = { tab: Tab; fundId?: string };

function parseHash(): Route {
  const hash = window.location.hash.replace(/^#\/?/, '');
  if (hash.startsWith('verify')) {
    const parts = hash.split('/');
    return { tab: 'verify', fundId: parts[1] || undefined };
  }
  if (hash.startsWith('how')) return { tab: 'how' };
  return { tab: 'room' };
}

const ROLE_BLURB: Record<DemoRole, string> = {
  manager:
    'You define the encrypted inputs, compute the attestation under FHE and publish the single verdict bit.',
  custodianA: 'You submit encrypted asset lines. Only your wallet can decrypt what you submit.',
  custodianB: 'You submit encrypted asset lines. Only your wallet can decrypt what you submit.',
  custodianC: 'You submit encrypted asset lines. Only your wallet can decrypt what you submit.',
  auditor:
    'You can decrypt aggregate totals and the policy checks — never an individual custodian line.',
};

function fundBadge(f: FundInfo) {
  if (f.published && f.compliant) return <Badge tone="pass"><IconCheck size={12} /> Published · PASS</Badge>;
  if (f.published && !f.compliant) return <Badge tone="fail"><IconX size={12} /> Published · FAIL</Badge>;
  if (f.publishRequested) return <Badge tone="pending">Awaiting finalization</Badge>;
  if (f.attested) return <Badge tone="gold">Attested · not published</Badge>;
  return <Badge tone="neutral">Setup · {f.submittedCount}/{f.custodianCount} submitted</Badge>;
}

/* ------------------------------------------------------------------ */
/* Header                                                              */
/* ------------------------------------------------------------------ */

function Header({ route, go }: { route: Route; go: (tab: Tab, fundId?: string) => void }) {
  const { isDemo, address, disconnect } = useWallet();
  return (
    <header className="site-header">
      <div className="header-inner">
        <button className="brand" onClick={() => go('room')} aria-label="BlindLedger home">
          <LogoMark size={32} />
          <span className="brand-text">
            <strong>BlindLedger</strong>
            <em>private books, public proof</em>
          </span>
        </button>
        <nav className="main-nav" aria-label="Main">
          <button className={route.tab === 'room' ? 'is-active' : ''} onClick={() => go('room')}>
            Fund room
          </button>
          <button className={route.tab === 'verify' ? 'is-active' : ''} onClick={() => go('verify')}>
            Verify a fund
          </button>
          <button className={route.tab === 'how' ? 'is-active' : ''} onClick={() => go('how')}>
            How it works
          </button>
        </nav>
        <div className="header-wallet">
          {isDemo ? (
            <span className="wallet-pill wallet-demo">
              <i className="dot" /> Demo Mode
            </span>
          ) : (
            <>
              <span className="wallet-pill">
                <i className="dot dot-live" /> <span className="mono">{shortAddr(address)}</span>
              </span>
              <button className="btn btn-ghost btn-xs" onClick={disconnect}>
                Use demo
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

/* ------------------------------------------------------------------ */
/* Hero                                                                */
/* ------------------------------------------------------------------ */

function Hero({ go }: { go: (tab: Tab, fundId?: string) => void }) {
  return (
    <section className="hero">
      <div className="hero-copy">
        <span className="eyebrow light">BNB Chain testnet · Zama FHEVM</span>
        <h1 className="display hero-title">
          Prove you're solvent.
          <br />
          Keep your books private.
        </h1>
        <p className="lead">
          BlindLedger lets a private fund prove solvency, liquidity and concentration limits to lenders — without
          disclosing a single position. <strong>Rules are public. Numbers stay encrypted. One verdict bit goes public.</strong>
        </p>
        <div className="hero-cta">
          <a className="btn btn-gold btn-lg" href="#role-bar">
            Open the live demo <IconArrowRight size={16} />
          </a>
          <button className="btn btn-outline-light btn-lg" onClick={() => go('verify')}>
            Verify a fund
          </button>
        </div>
        <div className="hero-stats">
          <div>
            <strong>0</strong>
            <span>plaintext amounts on-chain</span>
          </div>
          <div>
            <strong>3</strong>
            <span>policy checks computed under FHE</span>
          </div>
          <div>
            <strong>1</strong>
            <span>KMS-verified bit made public</span>
          </div>
        </div>
      </div>
      <div className="hero-card" aria-hidden>
        <div className="hero-card-top">
          <span className="eyebrow">Fund room</span>
          <Badge tone="pass"><IconCheck size={12} /> Published · PASS</Badge>
        </div>
        <h3>Northwind Credit Fund I</h3>
        <div className="hero-ledger">
          <div>
            <span>Total assets</span>
            <span className="locked"><IconLock size={13} /> 0x8f3a…c21e</span>
          </div>
          <div>
            <span>Total liabilities</span>
            <span className="locked"><IconLock size={13} /> 0x2b90…7d44</span>
          </div>
          <div>
            <span>Liquidity rule</span>
            <span>Liquid ≥ 80% of liabilities</span>
          </div>
          <div>
            <span>Concentration rule</span>
            <span>Custodian ≤ 50% of assets</span>
          </div>
        </div>
        <div className="hero-verdict">
          <span className="eyebrow">Public verdict</span>
          <span className="seal-small">PASS</span>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Role bar                                                            */
/* ------------------------------------------------------------------ */

function RoleBar({
  fund,
  roleLabel,
  roleDetail,
  busyLabel,
}: {
  fund: FundInfo | null;
  roleLabel: string;
  roleDetail: string;
  busyLabel: string | null;
}) {
  const { isDemo, demoAccount, address, selectDemoRole, connectInjected, disconnect, chainOk, switchToBscTestnet } =
    useWallet();
  const [connectError, setConnectError] = useState<string | null>(null);

  async function onConnect() {
    setConnectError(null);
    try {
      await connectInjected();
    } catch (e) {
      setConnectError(friendlyError(e));
    }
  }

  return (
    <section id="role-bar" className="role-bar">
      <div className="role-current">
        <div className="role-line">
          <span className="eyebrow">You are acting as</span>
          <strong className="role-name">{roleLabel}</strong>
          <AddrChip address={address} />
          {fund && <span className="muted small">in {fund.name}</span>}
        </div>
        <p className="muted small">{roleDetail}</p>
        {busyLabel && (
          <p className="role-busy">
            <IconSpinner size={13} /> {busyLabel}… confirm in wallet if prompted
          </p>
        )}
        {!chainOk && !isDemo && (
          <div className="alert alert-error">
            Your wallet is on another network.{' '}
            <button className="link-btn" onClick={() => void switchToBscTestnet()}>
              Switch to BNB Smart Chain Testnet
            </button>
          </div>
        )}
        {connectError && <div className="alert alert-error">{connectError}</div>}
      </div>

      {isDemo ? (
        <div className="role-switch">
          <div className="role-buttons" role="tablist" aria-label="Demo roles">
            {DEMO_ACCOUNTS.map((a) => (
              <button
                key={a.role}
                role="tab"
                aria-selected={demoAccount?.role === a.role}
                className={`role-btn ${demoAccount?.role === a.role ? 'is-active' : ''}`}
                onClick={() => selectDemoRole(a.role)}
                title={shortAddr(a.address)}
              >
                {a.label}
              </button>
            ))}
          </div>
          <div className="role-foot">
            <span className="demo-note">
              <IconLock size={11} /> Testnet burner wallets only — no real value. Every action is a real BNB testnet
              transaction.
            </span>
            <button className="link-btn" onClick={() => void onConnect()}>
              Connect your own wallet instead
            </button>
          </div>
        </div>
      ) : (
        <div className="role-switch">
          <div className="role-foot">
            <span className="demo-note">Connected with your own wallet on BNB Smart Chain testnet.</span>
            <button className="link-btn" onClick={disconnect}>
              Switch back to Demo Mode
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* App shell                                                           */
/* ------------------------------------------------------------------ */

function AppShell() {
  const { address, isDemo, demoAccount, walletClient } = useWallet();
  const { sdk, error: sdkError } = useZamaSdk();
  const [route, setRoute] = useState<Route>(parseHash);

  useEffect(() => {
    const onHash = () => setRoute(parseHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go = useCallback((tab: Tab, fundId?: string) => {
    const next = tab === 'room' ? '#/room' : tab === 'verify' ? (fundId ? `#/verify/${fundId}` : '#/verify') : '#/how';
    if (window.location.hash !== next) window.location.hash = next;
    setRoute({ tab, fundId });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  /* ---------------- on-chain reads (with light polling) ---------------- */
  const [refreshTick, setRefreshTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setRefreshTick((t) => t + 1), 12_000);
    return () => window.clearInterval(id);
  }, []);

  const [funds, setFunds] = useState<FundInfo[]>([]);
  const [fundsLoading, setFundsLoading] = useState(true);
  const [fundsError, setFundsError] = useState<string | null>(null);

  useEffect(() => {
    if (!IS_DEPLOYED) {
      setFundsLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const count = await fetchFundCount();
        const list: FundInfo[] = [];
        for (let i = 1; i <= count; i += 1) list.push(await fetchFund(BigInt(i)));
        if (!cancelled) {
          setFunds(list);
          setFundsError(null);
        }
      } catch (e) {
        if (!cancelled) setFundsError(friendlyError(e));
      } finally {
        if (!cancelled) setFundsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshTick]);

  const [selectedId, setSelectedId] = useState<bigint | null>(null);
  useEffect(() => {
    if (funds.length === 0) {
      setSelectedId(null);
      return;
    }
    setSelectedId((prev) => {
      if (prev !== null && funds.some((f) => f.id === prev)) return prev;
      return funds.find((f) => f.id === DEMO_FUND_ID)?.id ?? funds[0].id;
    });
  }, [funds]);

  const fund = useMemo(() => funds.find((f) => f.id === selectedId) ?? null, [funds, selectedId]);

  const [custodianStates, setCustodianStates] = useState<CustodianState[]>([]);
  useEffect(() => {
    if (!IS_DEPLOYED || selectedId === null) {
      setCustodianStates([]);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const list = await fetchCustodians(selectedId);
        const states = await Promise.all(
          list.map(async (addr) => {
            const [isCust, submitted] = await Promise.all([
              fetchIsCustodian(selectedId, addr),
              fetchCustodianSubmitted(selectedId, addr),
            ]);
            return { address: addr, isCustodian: isCust, submitted } satisfies CustodianState;
          }),
        );
        if (!cancelled) setCustodianStates(states);
      } catch {
        // keep previous state on transient RPC errors
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedId, refreshTick]);

  const { isManager, isAuditor, myCustodian } = useFundRole(fund, custodianStates, address);

  /* ---------------- action runner ---------------- */
  const [status, setStatus] = useState<StatusState | null>(null);
  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const busyRef = useRef(false);

  const runAction = useCallback<RunAction>(async (label, fn) => {
    if (busyRef.current) return false;
    busyRef.current = true;
    setBusyLabel(label);
    setStatus({ kind: 'pending', message: `${label}…` });
    try {
      const result: ActionResult = await fn();
      const hash = result && 'hash' in result ? result.hash : undefined;
      const selectId = result && 'selectFundId' in result ? result.selectFundId : undefined;
      if (selectId !== undefined) setSelectedId(selectId);
      setStatus({ kind: 'success', message: `${label} — confirmed on BNB testnet`, hash });
      if (hash) {
        setActivity((prev) =>
          [
            {
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
              label,
              hash,
              time: Date.now(),
            },
            ...prev,
          ].slice(0, 20),
        );
      }
      setRefreshTick((t) => t + 1);
      return true;
    } catch (e) {
      setStatus({ kind: 'error', message: friendlyError(e) });
      return false;
    } finally {
      busyRef.current = false;
      setBusyLabel(null);
    }
  }, []);

  /* ---------------- wallet / role labels ---------------- */
  const roleLabel = isDemo && demoAccount ? demoAccount.label : isManager ? 'Fund Manager' : myCustodian ? 'Custodian' : isAuditor ? 'Auditor' : 'Observer';
  const roleDetail = useMemo(() => {
    if (isDemo && demoAccount) return ROLE_BLURB[demoAccount.role];
    if (isManager) return ROLE_BLURB.manager;
    if (myCustodian) return ROLE_BLURB.custodianA;
    if (isAuditor) return ROLE_BLURB.auditor;
    return 'This wallet is not a participant of the selected fund. You can still try decrypting values to see the ACL refuse.';
  }, [isDemo, demoAccount, isManager, myCustodian, isAuditor]);

  const seedTxs = useMemo(() => {
    if (!fund) return undefined;
    const byFund =
      (DEPLOYMENT as unknown as {
        evidenceByFund?: Record<string, readonly { role: string; functionName: string; hash: string }[]>;
      }).evidenceByFund ?? {};
    const list = byFund[fund.id.toString()];
    return list && list.length ? list : undefined;
  }, [fund]);

  const selectedAddress = address as Address;

  return (
    <div className="app-shell">
      <Header route={route} go={go} />

      <main className="page">
        {route.tab === 'room' && (
          <>
            <Hero go={go} />
            <RoleBar fund={fund} roleLabel={roleLabel} roleDetail={roleDetail} busyLabel={busyLabel} />

            {!IS_DEPLOYED && (
              <div className="alert alert-error">
                Contract not deployed yet: run the deploy &amp; seed scripts, then <code>node scripts/export-frontend.mjs</code>.
              </div>
            )}
            {fundsError && <div className="alert alert-error">Could not read the registry: {fundsError}</div>}

            {/* Fund picker */}
            <section className="fund-picker-wrap">
              <div className="section-head">
                <div>
                  <span className="eyebrow">Fund rooms</span>
                  <h2 className="display-2">Pick a fund to inspect</h2>
                </div>
                <span className="muted small">
                  Contract <a className="text-link mono" href={addressUrl(CONTRACT_ADDRESS)} target="_blank" rel="noreferrer">{shortAddr(CONTRACT_ADDRESS, 6)} <IconExternal size={11} /></a>
                </span>
              </div>

              {fundsLoading && funds.length === 0 ? (
                <div className="fund-card skeleton">
                  <IconSpinner size={16} /> Reading funds from BNB testnet…
                </div>
              ) : funds.length === 0 ? (
                <div className="empty-fund">
                  No funds yet. Switch to <strong>Fund Manager</strong> in Demo Mode and create the first one.
                </div>
              ) : (
                <div className="fund-picker">
                  {funds.map((f) => (
                    <button
                      key={f.id.toString()}
                      className={`fund-card ${f.id === selectedId ? 'is-active' : ''}`}
                      onClick={() => setSelectedId(f.id)}
                    >
                      <span className="fund-id">Fund #{f.id.toString()}</span>
                      <strong className="fund-name">{f.name}</strong>
                      <span className="fund-policy">
                        Liquidity ≥ {formatBps(f.minLiquidityBps)} · Concentration ≤ {formatBps(f.maxConcentrationBps)}
                      </span>
                      <span className="fund-badge">{fundBadge(f)}</span>
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* Status banner */}
            {status && (
              <div className={`status-banner status-${status.kind}`}>
                <span className="status-icon">
                  {status.kind === 'pending' && <IconSpinner size={14} />}
                  {status.kind === 'success' && <IconCheck size={14} />}
                  {status.kind === 'error' && <IconX size={14} />}
                </span>
                <span className="status-text">{status.message}</span>
                {status.hash && (
                  <a className="tx-link mono" href={txUrl(status.hash)} target="_blank" rel="noreferrer">
                    {shortHash(status.hash)} <IconExternal size={11} />
                  </a>
                )}
                <button className="status-close" onClick={() => setStatus(null)} aria-label="Dismiss">
                  <IconX size={13} />
                </button>
              </div>
            )}
            {sdkError && <div className="alert alert-error">Encryption client: {sdkError}</div>}

            {/* Workspace */}
            {fund ? (
              <div className="workspace">
                <div className="workspace-left">
                  <ActionsPanel
                    fund={fund}
                    custodians={custodianStates}
                    isManager={isManager}
                    isAuditor={isAuditor}
                    myCustodian={myCustodian}
                    isDemo={isDemo}
                    demoRole={demoAccount?.role ?? null}
                    address={selectedAddress}
                    walletClient={walletClient}
                    sdk={sdk}
                    runAction={runAction}
                    busyLabel={busyLabel}
                    refreshTick={refreshTick}
                  />
                </div>
                <div className="workspace-right">
                  <StatePanel
                    fund={fund}
                    custodians={custodianStates}
                    address={selectedAddress}
                    sdk={sdk}
                    activity={activity}
                    seedTxs={seedTxs}
                  />
                </div>
              </div>
            ) : (
              !fundsLoading && (
                <div className="empty-fund big">
                  <IconShield size={22} />
                  <p>No fund selected. Create one as Fund Manager above, or check back once the demo is seeded.</p>
                </div>
              )
            )}
          </>
        )}

        {route.tab === 'verify' && (
          <VerifyView
            funds={funds}
            initialFundId={route.fundId}
            onOpenRoom={(id) => {
              setSelectedId(id);
              go('room');
            }}
          />
        )}

        {route.tab === 'how' && <HowItWorks />}
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <div>
            <LogoMark size={26} />
            <span>
              <strong>BlindLedger</strong> · built for the BNB Privacy Hackathon — Zama track
            </span>
          </div>
          <div className="footer-links">
            <a href={addressUrl(CONTRACT_ADDRESS)} target="_blank" rel="noreferrer">
              Contract <IconExternal size={11} />
            </a>
            <span className="muted">·</span>
            <span className="mono">{IS_DEPLOYED ? shortAddr(CONTRACT_ADDRESS, 6) : 'not deployed'}</span>
            <span className="muted">·</span>
            <span>BNB Smart Chain testnet (chainId 97)</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <WalletProvider>
      <AppShell />
    </WalletProvider>
  );
}
