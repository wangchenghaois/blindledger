import { useCallback, useEffect, useState } from 'react';
import {
  CONTRACT_ADDRESS,
  IS_DEPLOYED,
  IS_GATE_DEPLOYED,
  GATE_ADDRESS,
  addressUrl,
  DEMO_FUND_ID,
  PLAY_FUND_ID,
} from '../config';
import {
  fetchAttestation,
  fetchFund,
  fetchIsCompliant,
  type FundInfo,
} from '../lib/contract';
import { fetchGateCheck, type GateCheck } from '../lib/gate';
import { formatBps, formatTime, shortAddr } from '../lib/format';
import { Badge, IconCheck, IconExternal, IconLock, IconShield, IconSpinner, IconX } from './icons';

type Lookup = {
  loading: boolean;
  error?: string;
  fund?: FundInfo;
  attestation?: { published: boolean; compliant: boolean; publishedAt: bigint };
  isCompliant?: boolean;
  gate?: GateCheck | null;
};

type Props = {
  funds: FundInfo[];
  initialFundId?: string | null;
  onOpenRoom?: (id: bigint) => void;
};

export function VerifyView({ funds, initialFundId, onOpenRoom }: Props) {
  const fallback = DEMO_FUND_ID > 0n ? DEMO_FUND_ID.toString() : '1';
  const [input, setInput] = useState(initialFundId ?? fallback);
  const [lookup, setLookup] = useState<Lookup>({ loading: false });

  const load = useCallback(async (raw: string) => {
    const trimmed = raw.trim();
    if (!/^\d+$/.test(trimmed) || BigInt(trimmed) <= 0n) {
      setLookup({ loading: false, error: 'Enter a positive fund ID (e.g. 1).' });
      return;
    }
    setLookup({ loading: true });
    try {
      const id = BigInt(trimmed);
      const [fund, attestation, compliant, gate] = await Promise.all([
        fetchFund(id),
        fetchAttestation(id),
        fetchIsCompliant(id),
        fetchGateCheck(id),
      ]);
      setLookup({ loading: false, fund, attestation, isCompliant: compliant, gate });
    } catch (e) {
      setLookup({ loading: false, error: 'No fund found with that ID on BNB testnet.' });
    }
  }, []);

  useEffect(() => {
    const start = initialFundId ?? fallback;
    setInput(start);
    void load(start);
  }, [initialFundId, fallback, load]);

  const quickPicks: { id: bigint; label: string }[] = [];
  const fundName = (id: bigint) => funds.find((f) => f.id === id)?.name;
  if (DEMO_FUND_ID > 0n) {
    quickPicks.push({ id: DEMO_FUND_ID, label: `${fundName(DEMO_FUND_ID) ?? 'Demo fund'} · published demo` });
  }
  if (PLAY_FUND_ID > 0n && PLAY_FUND_ID !== DEMO_FUND_ID) {
    quickPicks.push({ id: PLAY_FUND_ID, label: `${fundName(PLAY_FUND_ID) ?? 'Play fund'} · interactive` });
  }
  for (const f of funds) {
    if (!quickPicks.some((q) => q.id === f.id)) quickPicks.push({ id: f.id, label: f.name });
  }

  const fund = lookup.fund;
  const att = lookup.attestation;

  return (
    <div className="verify-page stack-lg">
      <section className="how-hero">
        <span className="eyebrow light">Public verification</span>
        <h1 className="display">Check a fund's verdict — no wallet, no secrets.</h1>
        <p className="lead">
          Everything on this page is read straight from the BNB Smart Chain testnet contract. No account, no permit, no
          decryption key: only what the fund chose to make public.
        </p>
      </section>

      <div className="verify-grid">
        <section className="paper-panel">
          <div className="panel-head">
            <span className="eyebrow">Look up</span>
            <h2 className="display-2">Fund ID</h2>
          </div>
          <form
            className="inline-form"
            onSubmit={(e) => {
              e.preventDefault();
              void load(input);
            }}
          >
            <input
              className="input"
              inputMode="numeric"
              placeholder="Fund ID"
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button className="btn btn-primary" type="submit" disabled={lookup.loading}>
              {lookup.loading ? <IconSpinner size={14} /> : <IconShield size={14} />} Verify
            </button>
          </form>

          {quickPicks.length > 0 && (
            <div className="quick-picks">
              {quickPicks.map((q) => (
                <button
                  key={q.id.toString()}
                  className="chip-btn"
                  onClick={() => {
                    setInput(q.id.toString());
                    void load(q.id.toString());
                  }}
                >
                  #{q.id.toString()} · {q.label}
                </button>
              ))}
            </div>
          )}

          {lookup.error && <div className="alert alert-error">{lookup.error}</div>}

          {fund && att && (
            <>
              <dl className="facts">
                <div>
                  <dt>Fund</dt>
                  <dd>{fund.name}</dd>
                </div>
                <div>
                  <dt>Manager</dt>
                  <dd className="mono">{shortAddr(fund.manager)}</dd>
                </div>
                <div>
                  <dt>Auditor</dt>
                  <dd className="mono">
                    {fund.auditor === '0x0000000000000000000000000000000000000000' ? '—' : shortAddr(fund.auditor)}
                  </dd>
                </div>
                <div>
                  <dt>Liquidity rule</dt>
                  <dd>Liquid assets ≥ {formatBps(fund.minLiquidityBps)} of liabilities</dd>
                </div>
                <div>
                  <dt>Concentration rule</dt>
                  <dd>Each custodian ≤ {formatBps(fund.maxConcentrationBps)} of total assets</dd>
                </div>
                <div>
                  <dt>Created</dt>
                  <dd>{formatTime(fund.createdAt)}</dd>
                </div>
                <div>
                  <dt>Attested</dt>
                  <dd>{fund.attested ? formatTime(fund.attestedAt) : 'Not yet'}</dd>
                </div>
                <div>
                  <dt>Custodians</dt>
                  <dd>
                    {fund.submittedCount} submitted / {fund.custodianCount} whitelisted
                  </dd>
                </div>
              </dl>
            </>
          )}
        </section>

        <section className={`paper-panel verdict-panel ${att?.published ? (att.compliant ? 'is-pass' : 'is-fail') : ''}`}>
          {lookup.loading && (
            <div className="verdict-loading">
              <IconSpinner size={22} /> Reading the chain…
            </div>
          )}
          {!lookup.loading && fund && att && (
            <>
              <span className="eyebrow">Published verdict</span>
              {att.published ? (
                <>
                  <div className={`big-seal ${att.compliant ? 'is-pass' : 'is-fail'}`}>
                    {att.compliant ? <IconCheck size={30} /> : <IconX size={30} />}
                    <span>{att.compliant ? 'PASS' : 'FAIL'}</span>
                  </div>
                  <p className="seal-sub">
                    KMS-verified on-chain · <strong>{formatTime(att.publishedAt)}</strong>
                  </p>
                  <div className="code-return">
                    <span className="eyebrow">Read from the contract</span>
                    <code>isCompliant({fund.id.toString()}) → {lookup.isCompliant ? 'true' : 'false'}</code>
                    <code>getAttestation({fund.id.toString()}) → (published: true, compliant: {att.compliant ? 'true' : 'false'}, at: {att.publishedAt.toString()})</code>
                  </div>
                  <p className="muted small">
                    PASS means one KMS-signed bit confirmed that all three encrypted checks held at attestation time:
                    solvency, liquidity and concentration. The underlying amounts, the totals and the three sub-checks
                    remain encrypted on-chain.
                  </p>
                </>
              ) : (
                <>
                  <div className="big-seal is-pending">
                    <IconLock size={28} />
                    <span>No public verdict yet</span>
                  </div>
                  <p className="seal-sub">
                    {fund.attested
                      ? fund.publishRequested
                        ? 'Public decryption requested — waiting for a KMS proof to be finalized.'
                        : 'Attested, but the manager has not published the verdict bit.'
                      : 'The manager has not computed an attestation for this fund yet.'}
                  </p>
                  <p className="muted small">
                    Until the manager publishes, nothing about this fund's financials is readable by the public — not
                    even pass/fail.
                  </p>
                </>
              )}
              <div className={`gate-box ${lookup.gate?.allowed ? 'is-allowed' : 'is-denied'}`}>
                <span className="eyebrow">Example lender gate · AttestationGate</span>
                {lookup.gate ? (
                  <>
                    <strong>{lookup.gate.allowed ? 'A loan to this fund would be allowed' : 'A loan to this fund would be denied'}</strong>
                    <code>checkBorrow({fund.id.toString()}) → ({String(lookup.gate.allowed)}, &quot;{lookup.gate.reason}&quot;)</code>
                  </>
                ) : (
                  <span className="muted small">Gate contract not available on this network.</span>
                )}
                {IS_GATE_DEPLOYED && (
                  <a className="text-link" href={addressUrl(GATE_ADDRESS)} target="_blank" rel="noreferrer">
                    Gate contract: <span className="mono">{shortAddr(GATE_ADDRESS, 6)}</span> <IconExternal size={11} />
                  </a>
                )}
              </div>
              {onOpenRoom && (
                <button className="btn btn-dark" onClick={() => onOpenRoom(fund.id)}>
                  Open fund room →
                </button>
              )}
            </>
          )}
          {!lookup.loading && !fund && !lookup.error && (
            <p className="muted">Enter a fund ID to read its public record.</p>
          )}
        </section>
      </div>

      <section className="paper-panel">
        <div className="panel-head">
          <span className="eyebrow">No trust required</span>
          <h2 className="display-2">Re-check it yourself</h2>
        </div>
        <ul className="recheck-list">
          <li>
            <IconCheck size={14} /> Query <code>getAttestation(fundId)</code> and <code>isCompliant(fundId)</code> directly on the
            contract — these return plain, public values.
          </li>
          <li>
            <IconCheck size={14} /> Read <code>PublishRequested</code> and <code>AttestationPublished</code> logs on BscScan testnet.
          </li>
          <li>
            <IconCheck size={14} /> The verdict bit was only stored after <code>FHE.checkSignatures</code> verified Zama's KMS
            signature over the decrypted bit for the exact on-chain handle.
          </li>
        </ul>
        {IS_DEPLOYED && (
          <div className="verify-links">
            <a className="text-link" href={addressUrl(CONTRACT_ADDRESS)} target="_blank" rel="noreferrer">
              Contract on BscScan: <span className="mono">{shortAddr(CONTRACT_ADDRESS, 6)}</span> <IconExternal size={12} />
            </a>
            <Badge tone="neutral">BNB Smart Chain testnet · chainId 97</Badge>
          </div>
        )}
      </section>
    </div>
  );
}
