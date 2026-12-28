import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { getAddress, isAddress, zeroAddress, type Address, type WalletClient } from 'viem';
import type { ZamaSDK } from '@zama-fhe/sdk';
import { DEMO_ACCOUNTS, type DemoRole } from '../demo/accounts';
import { PLAY_FUND_HINTS, PLAY_FUND_ID } from '../config';
import {
  fetchChecks,
  fetchCustodianLines,
  fetchFundCount,
  type FundInfo,
} from '../lib/contract';
import {
  formatAmount6,
  formatTime,
  friendlyError,
  parseAmount6,
  parsePercentToBps,
  shortAddr,
} from '../lib/format';
import { decryptPublicValues, decryptUserValues, encryptUint64 } from '../lib/zama';
import { writeContract } from '../lib/tx';
import type { CustodianState, RunAction } from '../lib/types';
import { Badge, IconArrowRight, IconCheck, IconLock, IconSpinner, HandleChip } from './icons';

type Props = {
  fund: FundInfo;
  custodians: CustodianState[];
  isManager: boolean;
  isAuditor: boolean;
  myCustodian: CustodianState | null;
  isDemo: boolean;
  demoRole: DemoRole | null;
  address: Address;
  walletClient: WalletClient | null;
  sdk: ZamaSDK | null;
  runAction: RunAction;
  busyLabel: string | null;
  refreshTick: number;
};

function toAddress(value: string): Address | null {
  const trimmed = value.trim();
  if (!isAddress(trimmed)) return null;
  return getAddress(trimmed);
}

export function ActionsPanel(props: Props) {
  const { fund, isManager, myCustodian, isAuditor } = props;

  let title = 'Your actions';
  let subtitle = '';
  let body: ReactNode;

  if (isManager) {
    title = 'Your actions · Fund Manager';
    subtitle = 'Submit encrypted liabilities, manage participants, compute the attestation, publish the verdict.';
    body = <ManagerActions {...props} />;
  } else if (myCustodian) {
    title = `Your actions · Custodian ${shortAddr(myCustodian.address)}`;
    subtitle = 'Submit your encrypted asset lines. Only you can decrypt what you submit.';
    body = <CustodianActions {...props} myCustodian={myCustodian} />;
  } else if (isAuditor) {
    title = 'Your actions · Auditor';
    subtitle = 'Verify the aggregates and policy checks — without seeing individual custodian lines.';
    body = <AuditorActions {...props} />;
  } else {
    title = 'Your role · Observer';
    subtitle = 'This wallet is not a participant of the selected fund.';
    body = <ObserverPanel fund={fund} />;
  }

  return (
    <section className="card actions-card">
      <header className="card-head">
        <div>
          <h2>{title}</h2>
          <p className="muted">{subtitle}</p>
        </div>
      </header>
      <div className="card-body">{body}</div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Manager                                                             */
/* ------------------------------------------------------------------ */

function ManagerActions(props: Props) {
  const { fund, custodians, address, walletClient, sdk, runAction, busyLabel, isDemo, demoRole, refreshTick } = props;
  const [liability, setLiability] = useState('');
  const [custodianInput, setCustodianInput] = useState('');
  const [auditorInput, setAuditorInput] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newLiq, setNewLiq] = useState('60');
  const [newConc, setNewConc] = useState('60');
  const [formError, setFormError] = useState<string | null>(null);

  const disabled = Boolean(busyLabel) || !walletClient || !sdk;
  useEffect(() => {
    setCustodianInput('');
    setFormError(null);
  }, [fund.id, refreshTick]);

  async function onSetLiabilities() {
    if (!walletClient || !sdk) return;
    setFormError(null);
    let raw: bigint;
    try {
      raw = parseAmount6(liability);
    } catch (e) {
      setFormError(friendlyError(e));
      return;
    }
    const ok = await runAction('Encrypt & submit liabilities', async () => {
      const { handle, inputProof } = await encryptUint64(sdk, raw, address);
      const hash = await writeContract(walletClient, 'setLiabilities', [fund.id, handle, inputProof]);
      return { hash };
    });
    if (ok) setLiability('');
  }

  async function onAddCustodian(input?: string) {
    if (!walletClient) return;
    setFormError(null);
    const addr = toAddress(input ?? custodianInput);
    if (!addr) {
      setFormError('Enter a valid 0x… address for the custodian.');
      return;
    }
    const ok = await runAction('Add custodian', async () => {
      const hash = await writeContract(walletClient, 'setCustodian', [fund.id, addr, true]);
      return { hash };
    });
    if (ok) setCustodianInput('');
  }

  async function onRemoveCustodian(addr: Address) {
    if (!walletClient) return;
    await runAction('Remove custodian', async () => {
      const hash = await writeContract(walletClient, 'setCustodian', [fund.id, addr, false]);
      return { hash };
    });
  }

  async function onSetAuditor(input?: string) {
    if (!walletClient) return;
    setFormError(null);
    const trimmed = (input ?? auditorInput).trim();
    const addr: Address = trimmed ? toAddress(trimmed) ?? zeroAddress : zeroAddress;
    if (trimmed && !toAddress(trimmed)) {
      setFormError('Enter a valid 0x… address for the auditor (or leave empty to clear).');
      return;
    }
    const ok = await runAction('Set auditor', async () => {
      const hash = await writeContract(walletClient, 'setAuditor', [fund.id, addr]);
      return { hash };
    });
    if (ok) setAuditorInput('');
  }

  async function onAttest() {
    if (!walletClient) return;
    await runAction('Compute attestation under FHE', async () => {
      const hash = await writeContract(walletClient, 'attest', [fund.id]);
      return { hash };
    });
  }

  async function onPublish() {
    if (!walletClient || !sdk) return;
    await runAction('Publish verdict & verify KMS proof', async () => {
      if (!fund.publishRequested) {
        await writeContract(walletClient, 'publish', [fund.id]);
      }
      // Wait briefly for the relayer to index the public-decryption request, then fetch the KMS proof.
      let proof: Awaited<ReturnType<typeof decryptPublicValues>> | null = null;
      let lastError: unknown = null;
      const checks = await fetchChecks(fund.id);
      const overallHandle = checks[3];
      for (let attempt = 0; attempt < 5; attempt += 1) {
        try {
          proof = await decryptPublicValues(sdk, [overallHandle]);
          break;
        } catch (error) {
          lastError = error;
          await new Promise((resolve) => setTimeout(resolve, 2500));
        }
      }
      if (!proof) throw lastError ?? new Error('Could not fetch the public decryption proof.');
      const verdict = Boolean(proof.clearValues[overallHandle]);
      const hash = await writeContract(walletClient, 'finalizePublish', [fund.id, verdict, proof.decryptionProof]);
      return { hash };
    });
  }

  async function onCreateFund() {
    if (!walletClient) return;
    setFormError(null);
    let liqBps: number;
    let concBps: number;
    try {
      if (!newName.trim()) throw new Error('Give the fund a name.');
      if (newName.trim().length > 64) throw new Error('Fund name must be 64 characters or fewer.');
      liqBps = parsePercentToBps(newLiq);
      concBps = parsePercentToBps(newConc);
    } catch (e) {
      setFormError(friendlyError(e));
      return;
    }
    const ok = await runAction('Create fund', async () => {
      const hash = await writeContract(walletClient, 'createFund', [newName.trim(), liqBps, concBps]);
      const count = await fetchFundCount();
      return { hash, selectFundId: BigInt(count) };
    });
    if (ok) {
      setNewName('');
      setShowCreate(false);
    }
  }

  const missing: string[] = [];
  if (fund.submittedCount < 2) missing.push(`${2 - fund.submittedCount} more custodian submission${2 - fund.submittedCount > 1 ? 's' : ''}`);
  if (!fund.liabilitiesSet) missing.push('encrypted liabilities');

  /* ------------------------- attested: publish flow ------------------------- */
  if (fund.attested) {
    return (
      <div className="stack">
        <div className="note note-ink">
          <IconLock size={15} />
          <div>
            <strong>Inputs are frozen.</strong> The attestation was computed under FHE at {formatTime(fund.attestedAt)}.
            The three policy checks stay encrypted; publishing reveals <em>only</em> the overall verdict bit.
          </div>
        </div>

        {fund.published ? (
          <div className={`verdict-box ${fund.compliant ? 'is-pass' : 'is-fail'}`}>
            <span className="verdict-kicker">Published verdict</span>
            <span className="verdict-big">{fund.compliant ? 'PASS' : 'FAIL'}</span>
            <span className="verdict-sub">
              KMS-verified on-chain · {formatTime(fund.publishedAt)} · readable by any contract via{' '}
              <code>isCompliant({fund.id.toString()})</code>
            </span>
          </div>
        ) : (
          <>
            <div className="publish-steps">
              <div className={`pstep ${fund.publishRequested ? 'done' : ''}`}>
                <span className="pstep-n">1</span>
                <div>
                  <strong>Request public decryption</strong>
                  <p>Marks only the overall check (one <code>ebool</code>) as publicly decryptable.</p>
                </div>
              </div>
              <div className={`pstep ${fund.publishRequested ? '' : 'todo'}`}>
                <span className="pstep-n">2</span>
                <div>
                  <strong>Verify the KMS proof on-chain</strong>
                  <p>Fetch the signed verdict from Zama's relayer and store it with <code>finalizePublish</code>.</p>
                </div>
              </div>
            </div>
            <button className="btn btn-primary btn-lg" onClick={onPublish} disabled={disabled}>
              {busyLabel ? <IconSpinner size={16} /> : <IconArrowRight size={16} />}
              {fund.publishRequested ? 'Fetch KMS proof & finalize verdict' : 'Publish the verdict (one bit)'}
            </button>
          </>
        )}

        <CreateFundBox
          open={showCreate}
          setOpen={setShowCreate}
          name={newName}
          setName={setNewName}
          liq={newLiq}
          setLiq={setNewLiq}
          conc={newConc}
          setConc={setNewConc}
          onCreate={onCreateFund}
          disabled={disabled}
          formError={formError}
        />
      </div>
    );
  }

  /* ------------------------- setup: inputs & attest ------------------------- */
  return (
    <div className="stack">
      {/* Step 1 */}
      <div className="step-block">
        <div className="step-head">
          <span className="step-num">1</span>
          <div>
            <h3>Submit total liabilities <span className="enc-tag"><IconLock size={11} /> encrypted</span></h3>
            <p className="muted small">Encrypted in your browser; only you, the auditor and the contract can decrypt aggregates after attestation.</p>
          </div>
          {fund.liabilitiesSet && <Badge tone="pass"><IconCheck size={12} /> submitted</Badge>}
        </div>
        <div className="inline-form">
          <input
            className="input"
            inputMode="decimal"
            placeholder="e.g. 9000000"
            value={liability}
            onChange={(e) => setLiability(e.target.value)}
          />
          <button className="btn btn-primary" onClick={onSetLiabilities} disabled={disabled || !liability.trim()}>
            Encrypt &amp; submit
          </button>
        </div>
      </div>

      {/* Step 2 */}
      <div className="step-block">
        <div className="step-head">
          <span className="step-num">2</span>
          <div>
            <h3>Custodians &amp; auditor <span className="pub-tag">public</span></h3>
            <p className="muted small">Whitelist up to 5 custodians (at least 2 must submit). Each submits its own encrypted lines.</p>
          </div>
        </div>

        <ul className="party-list">
          {custodians.map((c) => (
            <li key={c.address}>
              <span className="mono">{shortAddr(c.address)}</span>
              {c.isCustodian ? (
                c.submitted ? (
                  <Badge tone="pass"><IconCheck size={12} /> submitted</Badge>
                ) : (
                  <Badge tone="pending">awaiting data</Badge>
                )
              ) : (
                <Badge tone="neutral">removed</Badge>
              )}
              {c.isCustodian && !c.submitted && (
                <button className="btn btn-ghost btn-xs" onClick={() => onRemoveCustodian(c.address)} disabled={disabled}>
                  remove
                </button>
              )}
            </li>
          ))}
          {custodians.length === 0 && <li className="muted small">No custodians whitelisted yet.</li>}
        </ul>

        <div className="inline-form">
          <input
            className="input"
            placeholder="Custodian address 0x…"
            value={custodianInput}
            onChange={(e) => setCustodianInput(e.target.value)}
          />
          <button className="btn" onClick={() => onAddCustodian()} disabled={disabled || !custodianInput.trim()}>
            Add custodian
          </button>
        </div>
        {isDemo && demoRole === 'manager' && (
          <div className="quick-row">
            <span className="muted small">Quick add:</span>
            {DEMO_ACCOUNTS.filter((a) => a.role.startsWith('custodian')).map((a) => {
              const active = custodians.some((c) => c.address.toLowerCase() === a.address.toLowerCase() && c.isCustodian);
              return (
                <button
                  key={a.role}
                  className="chip-btn"
                  onClick={() => onAddCustodian(a.address)}
                  disabled={disabled || active || fund.custodianCount >= 5}
                >
                  + {a.label}
                </button>
              );
            })}
          </div>
        )}

        <div className="divider" />

        <div className="auditor-row">
          <div>
            <h4>Auditor <span className="pub-tag">public</span></h4>
            <p className="muted small">
              {fund.auditor === zeroAddress ? 'No auditor set. ' : <>Current: <span className="mono">{shortAddr(fund.auditor)}</span>. </>}
              The auditor can decrypt totals &amp; checks — never individual lines.
            </p>
          </div>
          <div className="inline-form">
            <input
              className="input"
              placeholder="Auditor address 0x…"
              value={auditorInput}
              onChange={(e) => setAuditorInput(e.target.value)}
            />
            <button className="btn" onClick={() => onSetAuditor()} disabled={disabled}>
              Set auditor
            </button>
          </div>
          {isDemo && demoRole === 'manager' && fund.auditor.toLowerCase() !== DEMO_ACCOUNTS.find((a) => a.role === 'auditor')!.address.toLowerCase() && (
            <div className="quick-row">
              <span className="muted small">Quick fill:</span>
              <button
                className="chip-btn"
                onClick={() => onSetAuditor(DEMO_ACCOUNTS.find((a) => a.role === 'auditor')!.address)}
                disabled={disabled}
              >
                Use demo Auditor
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Step 3 */}
      <div className="step-block">
        <div className="step-head">
          <span className="step-num">3</span>
          <div>
            <h3>Compute attestation under FHE</h3>
            <p className="muted small">
              The contract adds encrypted lines across custodians, checks three policy rules on ciphertext and stores the
              result bits. No plaintext ever touches the chain.
            </p>
          </div>
        </div>
        {missing.length > 0 && (
          <p className="hint-warn">Still needed before attesting: {missing.join(' and ')}.</p>
        )}
        <button
          className="btn btn-primary btn-lg"
          onClick={onAttest}
          disabled={disabled || missing.length > 0}
        >
          {busyLabel ? <IconSpinner size={16} /> : <IconArrowRight size={16} />}
          Attest: run the 3 policy checks on encrypted data
        </button>
      </div>

      {formError && <p className="form-error">{formError}</p>}

      <CreateFundBox
        open={showCreate}
        setOpen={setShowCreate}
        name={newName}
        setName={setNewName}
        liq={newLiq}
        setLiq={setNewLiq}
        conc={newConc}
        setConc={setNewConc}
        onCreate={onCreateFund}
        disabled={disabled}
        formError={null}
      />
    </div>
  );
}

function CreateFundBox(props: {
  open: boolean;
  setOpen: (v: boolean) => void;
  name: string;
  setName: (v: string) => void;
  liq: string;
  setLiq: (v: string) => void;
  conc: string;
  setConc: (v: string) => void;
  onCreate: () => void;
  disabled: boolean;
  formError: string | null;
}) {
  const { open, setOpen } = props;
  return (
    <div className="create-box">
      <button className="collapse-toggle" onClick={() => setOpen(!open)}>
        <span>{open ? '−' : '+'}</span> Create a new fund room
      </button>
      {open && (
        <div className="create-form">
          <label className="field">
            <span>Fund name</span>
            <input className="input" placeholder="e.g. Harbour Bridge Credit Fund II" value={props.name} onChange={(e) => props.setName(e.target.value)} maxLength={64} />
          </label>
          <div className="grid-2">
            <label className="field">
              <span>Min liquidity (% of liabilities)</span>
              <input className="input" inputMode="decimal" value={props.liq} onChange={(e) => props.setLiq(e.target.value)} />
            </label>
            <label className="field">
              <span>Max single custodian (% of assets)</span>
              <input className="input" inputMode="decimal" value={props.conc} onChange={(e) => props.setConc(e.target.value)} />
            </label>
          </div>
          {props.formError && <p className="form-error">{props.formError}</p>}
          <button className="btn btn-primary" onClick={props.onCreate} disabled={props.disabled || !props.name.trim()}>
            Create fund on BNB testnet
          </button>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Custodian                                                           */
/* ------------------------------------------------------------------ */

const BUCKETS: { idx: 0 | 1 | 2; label: string; sub: string; hintKey: 'cash' | 'liquid' | 'other' }[] = [
  { idx: 0, label: 'Cash & stablecoins', sub: 'Bucket 0 · fully liquid', hintKey: 'cash' },
  { idx: 1, label: 'Liquid securities', sub: 'Bucket 1 · counts as liquid', hintKey: 'liquid' },
  { idx: 2, label: 'Other assets', sub: 'Bucket 2 · not liquid', hintKey: 'other' },
];

function CustodianActions(props: Props & { myCustodian: CustodianState }) {
  const { fund, address, walletClient, sdk, runAction, busyLabel, isDemo, demoRole, refreshTick } = props;
  const [values, setValues] = useState<Record<number, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const disabled = Boolean(busyLabel) || !walletClient || !sdk;

  const hint =
    isDemo && fund.id === PLAY_FUND_ID && demoRole && demoRole in PLAY_FUND_HINTS
      ? PLAY_FUND_HINTS[demoRole as keyof typeof PLAY_FUND_HINTS]
      : null;

  async function onSubmit(bucket: 0 | 1 | 2) {
    if (!walletClient || !sdk) return;
    setFormError(null);
    let raw: bigint;
    try {
      raw = parseAmount6(values[bucket] ?? '');
    } catch (e) {
      setFormError(friendlyError(e));
      return;
    }
    const ok = await runAction(`Submit encrypted ${BUCKETS[bucket].label.toLowerCase()}`, async () => {
      const { handle, inputProof } = await encryptUint64(sdk, raw, address);
      const hash = await writeContract(walletClient, 'submitAsset', [fund.id, bucket, handle, inputProof]);
      return { hash };
    });
    if (ok) setValues((prev) => ({ ...prev, [bucket]: '' }));
  }

  return (
    <div className="stack">
      {fund.attested ? (
        <div className="note note-ink">
          <IconLock size={15} />
          <div>
            <strong>Submissions are locked.</strong> The attestation was computed at {formatTime(fund.attestedAt)}. You can
            still decrypt the lines you submitted.
          </div>
        </div>
      ) : (
        <>
          {hint && (
            <div className="note note-gold">
              <IconLock size={15} />
              <div>
                <strong>Demo suggestion ({hint.note}):</strong> enter <code>{Object.values(hint).find((v) => typeof v === 'number')?.toLocaleString()}</code>{' '}
                in the matching category below. Submitting is a real encrypted transaction on BNB testnet.
              </div>
            </div>
          )}
          {BUCKETS.map((b) => (
            <div className="bucket-row" key={b.idx}>
              <div className="bucket-meta">
                <strong>{b.label}</strong>
                <span className="muted small">{b.sub}</span>
              </div>
              <div className="inline-form">
                <input
                  className="input input-amount"
                  inputMode="decimal"
                  placeholder="Amount (6 decimals)"
                  value={values[b.idx] ?? ''}
                  onChange={(e) => setValues((prev) => ({ ...prev, [b.idx]: e.target.value }))}
                />
                <button
                  className="btn btn-primary"
                  onClick={() => onSubmit(b.idx)}
                  disabled={disabled || !(values[b.idx] ?? '').trim()}
                >
                  {busyLabel ? <IconSpinner size={14} /> : <IconLock size={13} />} Encrypt &amp; submit
                </button>
              </div>
            </div>
          ))}
          <p className="muted small">
            Submitting a category again replaces your previous amount for that category (no double counting).
          </p>
          {formError && <p className="form-error">{formError}</p>}
        </>
      )}

      <MyLinesBlock fundId={fund.id} address={address} sdk={sdk} refreshTick={refreshTick} />
    </div>
  );
}

function MyLinesBlock({
  fundId,
  address,
  sdk,
  refreshTick,
}: {
  fundId: bigint;
  address: Address;
  sdk: ZamaSDK | null;
  refreshTick: number;
}) {
  const [state, setState] = useState<{
    status: 'idle' | 'loading' | 'done' | 'empty' | 'error';
    values?: [bigint, bigint, bigint];
    handles?: [string, string, string];
    error?: string;
  }>({ status: 'idle' });

  useEffect(() => {
    setState({ status: 'idle' });
  }, [fundId, refreshTick, address]);

  async function decrypt() {
    if (!sdk) return;
    setState({ status: 'loading' });
    try {
      const lines = await fetchCustodianLines(fundId, address);
      const nonZero = lines.filter((h) => !/^0x0+$/.test(h));
      if (!nonZero.length) {
        setState({ status: 'empty' });
        return;
      }
      const res = await decryptUserValues(sdk, nonZero);
      const vals = lines.map((h) => (/^0x0+$/.test(h) ? 0n : (res[h] as bigint)));
      setState({ status: 'done', values: vals as [bigint, bigint, bigint], handles: lines });
    } catch (e) {
      setState({ status: 'error', error: friendlyError(e) });
    }
  }

  return (
    <div className="sub-card">
      <div className="sub-head">
        <div>
          <h4>My submitted lines <span className="priv-tag"><IconLock size={11} /> private to you</span></h4>
          <p className="muted small">Only your wallet can decrypt these handles. The manager and auditor cannot.</p>
        </div>
        <button className="btn btn-ghost" onClick={decrypt} disabled={state.status === 'loading' || !sdk}>
          {state.status === 'loading' ? <IconSpinner size={14} /> : <IconLock size={13} />} Decrypt my lines
        </button>
      </div>
      {state.status === 'empty' && <p className="muted small">You have not submitted any asset lines yet.</p>}
      {state.status === 'error' && <p className="form-error">{state.error}</p>}
      {state.status === 'done' && state.values && (
        <div className="mini-table">
          {BUCKETS.map((b, i) => (
            <div className="mini-row" key={b.idx}>
              <span>{b.label}</span>
              <strong>{formatAmount6(state.values![i])}</strong>
              {state.handles && !/^0x0+$/.test(state.handles[i]) ? <HandleChip handle={state.handles[i]} /> : <span className="muted small">not submitted</span>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Auditor & observer                                                  */
/* ------------------------------------------------------------------ */

function AuditorActions({ fund, address, isAuditor }: Props) {
  return (
    <div className="stack">
      {isAuditor ? (
        <>
          <div className="note note-ink">
            <IconLock size={15} />
            <div>
              <strong>You are the auditor of {fund.name}.</strong> Your wallet can decrypt the aggregate totals and the
              four policy bits — but never an individual custodian's line.
            </div>
          </div>
          <ol className="how-list">
            <li>
              In the <strong>Encrypted state</strong> panel on the right, press <strong>Decrypt totals &amp; checks</strong> to verify
              the aggregates under your own permit.
            </li>
            <li>
              Press <strong>Try decrypt</strong> on a custodian line: Zama's KMS will refuse, because the ACL never granted
              your address access to that handle.
            </li>
          </ol>
          {!fund.attested && (
            <p className="hint-warn">The manager has not computed the attestation yet — aggregates are not available until then.</p>
          )}
        </>
      ) : (
        <>
          <p className="muted">
            {shortAddr(address)} is not the auditor of this fund.
          </p>
          {fund.auditor !== zeroAddress && (
            <p className="muted small">
              Designated auditor: <span className="mono">{shortAddr(fund.auditor)}</span>. Switch roles or connect that wallet
              to decrypt the aggregates.
            </p>
          )}
        </>
      )}
    </div>
  );
}

function ObserverPanel({ fund }: { fund: FundInfo }) {
  return (
    <div className="stack">
      <p className="muted">
        You are viewing <strong>{fund.name}</strong> as an observer. Everything public about this fund is shown on the right:
        rules, participants, status and — once published — the single verdict bit.
      </p>
      <p className="muted small">
        Want to act as a participant? Use the <strong>Demo Mode</strong> role switcher above, or connect a wallet that the
        fund has whitelisted.
      </p>
    </div>
  );
}

/* Re-export small helpers used elsewhere */
export function useFundRole(fund: FundInfo | null, custodians: CustodianState[], address: Address | null) {
  return useMemo(() => {
    if (!fund || !address) {
      return { isManager: false, isAuditor: false, myCustodian: null as CustodianState | null };
    }
    const me = address.toLowerCase();
    return {
      isManager: fund.manager.toLowerCase() === me,
      isAuditor: fund.auditor.toLowerCase() === me,
      myCustodian: custodians.find((c) => c.address.toLowerCase() === me && c.isCustodian) ?? null,
    };
  }, [fund, custodians, address]);
}
