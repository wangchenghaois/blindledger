import { useEffect, useMemo, useState } from 'react';
import type { Address, Hex } from 'viem';
import type { ZamaSDK } from '@zama-fhe/sdk';
import {
  fetchBucketTotals,
  fetchChecks,
  fetchCustodianLines,
  fetchTotals,
  isZeroHandle,
  type FundInfo,
} from '../lib/contract';
import { formatAmount6, formatBps, formatTime, friendlyError, shortAddr, shortHash } from '../lib/format';
import { decryptUserValues } from '../lib/zama';
import { txUrl } from '../config';
import type { ActivityItem, CustodianState } from '../lib/types';
import { Badge, IconCheck, IconExternal, IconLock, IconSpinner, IconX } from './icons';

type Decrypted = {
  totalAssets: bigint;
  liquidAssets: bigint;
  totalLiabilities: bigint;
  buckets: [bigint, bigint, bigint];
  checks: [boolean, boolean, boolean, boolean];
};

type ProbeResult = { state: 'loading' | 'ok' | 'refused' | 'empty'; text: string };

type Props = {
  fund: FundInfo;
  custodians: CustodianState[];
  address: Address;
  sdk: ZamaSDK | null;
  activity: ActivityItem[];
  seedTxs?: readonly { role: string; functionName: string; hash: string }[];
};

export function StatePanel({ fund, custodians, address, sdk, activity, seedTxs }: Props) {
  const [decrypted, setDecrypted] = useState<Decrypted | null>(null);
  const [decrypting, setDecrypting] = useState(false);
  const [decryptError, setDecryptError] = useState<string | null>(null);
  const [probes, setProbes] = useState<Record<string, ProbeResult>>({});

  // Clear locally decrypted values when the fund, attestation, or acting account changes.
  useEffect(() => {
    setDecrypted(null);
    setDecryptError(null);
    setProbes({});
  }, [fund.id, fund.attestedAt, address]);

  const activeCustodians = useMemo(() => custodians.filter((c) => c.isCustodian || c.submitted), [custodians]);

  async function handleDecrypt() {
    if (!sdk) return;
    setDecrypting(true);
    setDecryptError(null);
    try {
      const [totalsH, bucketsH, checksH] = await Promise.all([
        fetchTotals(fund.id),
        fetchBucketTotals(fund.id),
        fetchChecks(fund.id),
      ]);
      const handles: Hex[] = [...totalsH, ...bucketsH, ...checksH].filter((h) => !isZeroHandle(h));
      const res = await decryptUserValues(sdk, handles);
      const u = (h: Hex) => (isZeroHandle(h) ? 0n : (res[h] as bigint));
      const b = (h: Hex) => (isZeroHandle(h) ? false : Boolean(res[h]));
      setDecrypted({
        totalAssets: u(totalsH[0]),
        liquidAssets: u(totalsH[1]),
        totalLiabilities: u(totalsH[2]),
        buckets: [u(bucketsH[0]), u(bucketsH[1]), u(bucketsH[2])],
        checks: [b(checksH[0]), b(checksH[1]), b(checksH[2]), b(checksH[3])],
      });
    } catch (e) {
      setDecrypted(null);
      setDecryptError(friendlyError(e));
    } finally {
      setDecrypting(false);
    }
  }

  async function handleProbe(custodian: Address) {
    if (!sdk) return;
    setProbes((p) => ({ ...p, [custodian]: { state: 'loading', text: 'Asking Zama KMS…' } }));
    try {
      const lines = await fetchCustodianLines(fund.id, custodian);
      const nonZero = lines.filter((h) => !isZeroHandle(h));
      if (!nonZero.length) {
        setProbes((p) => ({ ...p, [custodian]: { state: 'empty', text: 'No asset lines submitted by this custodian yet.' } }));
        return;
      }
      const res = await decryptUserValues(sdk, nonZero);
      const vals = lines.map((h) => (isZeroHandle(h) ? 0n : (res[h] as bigint)));
      setProbes((p) => ({
        ...p,
        [custodian]: {
          state: 'ok',
          text: `Cash ${formatAmount6(vals[0])} · Liquid ${formatAmount6(vals[1])} · Other ${formatAmount6(vals[2])}`,
        },
      }));
    } catch (e) {
      setProbes((p) => ({ ...p, [custodian]: { state: 'refused', text: friendlyError(e) } }));
    }
  }

  const verdictTone: 'pass' | 'fail' | 'pending' | 'neutral' = fund.published
    ? fund.compliant
      ? 'pass'
      : 'fail'
    : fund.publishRequested
      ? 'pending'
      : 'neutral';

  const checkRows: { label: string; formula: string; ok?: boolean; publicOk?: boolean }[] = [
    {
      label: 'Solvency',
      formula: 'Total assets ≥ Total liabilities',
      ok: decrypted?.checks[0],
    },
    {
      label: 'Liquidity',
      formula: `Liquid assets ≥ ${formatBps(fund.minLiquidityBps)} × Total liabilities`,
      ok: decrypted?.checks[1],
    },
    {
      label: 'Concentration',
      formula: `Each custodian ≤ ${formatBps(fund.maxConcentrationBps)} × Total assets`,
      ok: decrypted?.checks[2],
    },
    {
      label: 'Overall verdict',
      formula: 'All three checks must pass',
      ok: decrypted?.checks[3],
      publicOk: fund.published ? fund.compliant : undefined,
    },
  ];

  const totalRows: { label: string; value?: bigint; handle?: string; strong?: boolean }[] = [
    { label: 'Total assets', value: decrypted?.totalAssets, strong: true },
    { label: 'Liquid assets (cash + liquid securities)', value: decrypted?.liquidAssets },
    { label: 'Total liabilities', value: decrypted?.totalLiabilities, strong: true },
  ];
  const bucketRows: { label: string; value?: bigint }[] = [
    { label: 'Cash & stablecoins', value: decrypted?.buckets[0] },
    { label: 'Liquid securities', value: decrypted?.buckets[1] },
    { label: 'Other assets', value: decrypted?.buckets[2] },
  ];

  return (
    <div className="stack">
      {/* Public verdict */}
      <section className="card state-card">
        <header className="card-head">
          <div>
            <h2>Public verdict</h2>
            <p className="muted">The only value anyone can read — one KMS-verified bit.</p>
          </div>
          {fund.published ? (
            <Badge tone={verdictTone}>
              {fund.compliant ? <IconCheck size={12} /> : <IconX size={12} />} {fund.compliant ? 'PASS' : 'FAIL'}
            </Badge>
          ) : (
            <Badge tone="neutral"><IconLock size={12} /> not published</Badge>
          )}
        </header>
        <div className="card-body">
          {fund.published ? (
            <div className={`verdict-inline ${fund.compliant ? 'is-pass' : 'is-fail'}`}>
              <div>
                <strong>{fund.compliant ? 'Compliant' : 'Not compliant'}</strong>
                <span className="muted small">
                  Published {formatTime(fund.publishedAt)} · <code>isCompliant({fund.id.toString()})</code> →{' '}
                  {fund.compliant ? 'true' : 'false'}
                </span>
              </div>
            </div>
          ) : (
            <p className="muted small">
              {fund.attested
                ? fund.publishRequested
                  ? 'Public decryption was requested. Waiting for someone to submit the KMS proof via finalizePublish().'
                  : 'The attestation exists on-chain but the manager has not published the verdict bit yet.'
                : 'Nothing to publish yet — the attestation has not been computed.'}
            </p>
          )}
        </div>
      </section>

      {/* Policy checks */}
      <section className="card state-card">
        <header className="card-head">
          <div>
            <h2>Policy checks</h2>
            <p className="muted">Public rules. Results computed on ciphertext.</p>
          </div>
        </header>
        <div className="card-body">
          <div className="check-list">
            {checkRows.map((row) => {
              const publicOk = row.publicOk;
              const ok = row.ok !== undefined ? row.ok : publicOk;
              const isPrivateLocked = row.ok === undefined && publicOk === undefined;
              return (
                <div className="check-row" key={row.label}>
                  <div>
                    <strong>{row.label}</strong>
                    <span className="muted small">{row.formula}</span>
                  </div>
                  {isPrivateLocked ? (
                    <Badge tone="neutral"><IconLock size={11} /> encrypted</Badge>
                  ) : ok ? (
                    <Badge tone="pass"><IconCheck size={12} /> PASS</Badge>
                  ) : (
                    <Badge tone="fail"><IconX size={12} /> FAIL</Badge>
                  )}
                </div>
              );
            })}
          </div>
          {fund.attested && (
            <p className="muted small note-tight">
              Sub-checks stay encrypted for non-participants. Only the overall verdict becomes public after publication.
            </p>
          )}
        </div>
      </section>

      {/* Encrypted totals */}
      <section className="card state-card">
        <header className="card-head">
          <div>
            <h2>Encrypted totals</h2>
            <p className="muted">
              {fund.attested
                ? 'Decryptable by the manager and the auditor only — try it with any role.'
                : 'Computed once the manager attests.'}
            </p>
          </div>
          <button className="btn btn-dark" onClick={handleDecrypt} disabled={!fund.attested || decrypting || !sdk}>
            {decrypting ? <IconSpinner size={14} /> : <IconLock size={13} />}
            {decrypted ? 'Re-decrypt' : 'Decrypt totals & checks'}
          </button>
        </header>
        <div className="card-body">
          {!fund.attested ? (
            <p className="muted small">No aggregates yet. Encrypted asset lines and liabilities are stored as ciphertext handles until attest().</p>
          ) : (
            <>
              {decryptError && <div className="alert alert-refused">{decryptError}</div>}
              <div className="ledger">
                {totalRows.map((row) => (
                  <div className={`ledger-row ${row.strong ? 'is-strong' : ''}`} key={row.label}>
                    <span>{row.label}</span>
                    {decrypted && row.value !== undefined ? (
                      <strong className="num">{formatAmount6(row.value)}</strong>
                    ) : (
                      <span className="muted small lock-note"><IconLock size={11} /> encrypted</span>
                    )}
                  </div>
                ))}
              </div>
              <div className="ledger-sub">
                <span className="eyebrow">Asset-class buckets</span>
                {bucketRows.map((row) => (
                  <div className="ledger-row" key={row.label}>
                    <span>{row.label}</span>
                    {decrypted && row.value !== undefined ? (
                      <strong className="num">{formatAmount6(row.value)}</strong>
                    ) : (
                      <span className="muted small lock-note"><IconLock size={11} /> encrypted</span>
                    )}
                  </div>
                ))}
              </div>
              {decrypted && (
                <p className="muted small note-tight">
                  Decrypted just now through Zama's KMS with a permit from <span className="mono">{shortAddr(address)}</span>.
                  Values are cached locally for this session only.
                </p>
              )}
            </>
          )}
        </div>
      </section>

      {/* Custodian lines */}
      <section className="card state-card">
        <header className="card-head">
          <div>
            <h2>Custodian lines <span className="priv-tag"><IconLock size={11} /> per-custodian privacy</span></h2>
            <p className="muted">Each custodian can decrypt only its own lines. Probe it with the current role.</p>
          </div>
        </header>
        <div className="card-body">
          {activeCustodians.length === 0 ? (
            <p className="muted small">No custodians have submitted anything yet.</p>
          ) : (
            <div className="probe-list">
              {activeCustodians.map((c) => {
                const probe = probes[c.address];
                const isSelf = c.address.toLowerCase() === address.toLowerCase();
                return (
                  <div className="probe-item" key={c.address}>
                    <div className="probe-head">
                      <div>
                        <strong className="mono">{shortAddr(c.address)}</strong>{' '}
                        {isSelf && <em className="you-tag">you</em>}
                        {c.submitted ? (
                          <Badge tone="pass"><IconCheck size={11} /> submitted</Badge>
                        ) : (
                          <Badge tone="pending">awaiting data</Badge>
                        )}
                      </div>
                      <button
                        className="btn btn-ghost btn-xs"
                        onClick={() => handleProbe(c.address)}
                        disabled={!c.submitted || !sdk || probe?.state === 'loading'}
                      >
                        {probe?.state === 'loading' ? <IconSpinner size={12} /> : <IconLock size={12} />}
                        {isSelf ? 'Decrypt my lines' : 'Try decrypt'}
                      </button>
                    </div>
                    {probe && probe.state !== 'loading' && (
                      <div className={`probe-result probe-${probe.state}`}>
                        {probe.state === 'ok' && <IconCheck size={13} />}
                        {(probe.state === 'refused' || probe.state === 'empty') && <IconX size={13} />}
                        <span>{probe.text}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Participants + activity */}
      <section className="card state-card">
        <header className="card-head">
          <div>
            <h2>Public record</h2>
            <p className="muted">What everyone sees on-chain: who, when, which step — never how much.</p>
          </div>
        </header>
        <div className="card-body">
          <div className="record-grid">
            <div>
              <span className="eyebrow">Manager</span>
              <span className="mono small">{shortAddr(fund.manager)}</span>
            </div>
            <div>
              <span className="eyebrow">Auditor</span>
              <span className="mono small">{fund.auditor === '0x0000000000000000000000000000000000000000' ? '—' : shortAddr(fund.auditor)}</span>
            </div>
            <div>
              <span className="eyebrow">Created</span>
              <span className="small">{formatTime(fund.createdAt)}</span>
            </div>
            <div>
              <span className="eyebrow">Attested</span>
              <span className="small">{fund.attested ? formatTime(fund.attestedAt) : '—'}</span>
            </div>
          </div>

          <div className="divider" />
          <span className="eyebrow">Transactions</span>
          <ul className="tx-list">
            {activity.slice(0, 6).map((a) => (
              <li key={a.id}>
                <span>{a.label}</span>
                <a className="tx-link mono" href={txUrl(a.hash)} target="_blank" rel="noreferrer">
                  {shortHash(a.hash)} <IconExternal size={11} />
                </a>
              </li>
            ))}
            {activity.length === 0 && seedTxs && seedTxs.length > 0 && (
              <li className="muted small">All {seedTxs.length} transactions for this fund are listed below.</li>
            )}
            {activity.length === 0 && (!seedTxs || seedTxs.length === 0) && (
              <li className="muted small">No transactions in this session yet.</li>
            )}
          </ul>

          {seedTxs && seedTxs.length > 0 && (
            <details className="seed-details">
              <summary>On-chain evidence for this fund ({seedTxs.length})</summary>
              <ul className="tx-list">
                {seedTxs.map((t, i) => (
                  <li key={`${t.hash}-${i}`}>
                    <span><span className="mono small">{t.role}</span> · {t.functionName}</span>
                    <a className="tx-link mono" href={txUrl(t.hash)} target="_blank" rel="noreferrer">
                      {shortHash(t.hash)} <IconExternal size={11} />
                    </a>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      </section>
    </div>
  );
}
