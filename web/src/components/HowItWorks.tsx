import { CONTRACT_ADDRESS, GATE_ADDRESS, IS_DEPLOYED, IS_GATE_DEPLOYED, addressUrl } from '../config';
import { shortAddr } from '../lib/format';
import { IconCheck, IconExternal, IconShield, IconX } from './icons';

const ACCESS_ROWS: { data: string; custodian: string; manager: string; auditor: string; publicView: string }[] = [
  {
    data: 'Your own asset lines (3 buckets)',
    custodian: '✓ own only',
    manager: '✗',
    auditor: '✗',
    publicView: '✗',
  },
  {
    data: 'Asset lines of other custodians',
    custodian: '✗',
    manager: '✗',
    auditor: '✗',
    publicView: '✗',
  },
  {
    data: 'Asset-class buckets, total assets, liquid assets, total liabilities',
    custodian: '✗',
    manager: '✓ after attest',
    auditor: '✓ after attest',
    publicView: '✗',
  },
  {
    data: 'Policy checks: solvency · liquidity · concentration',
    custodian: '✗',
    manager: '✓ after attest',
    auditor: '✓ after attest',
    publicView: '✗',
  },
  {
    data: 'Overall verdict (1 bit, published)',
    custodian: '✓',
    manager: '✓',
    auditor: '✓',
    publicView: '✓ after publish',
  },
  {
    data: 'Fund name, policy thresholds, participants, timestamps',
    custodian: '✓',
    manager: '✓',
    auditor: '✓',
    publicView: '✓',
  },
];

function Mark({ value }: { value: string }) {
  if (value.startsWith('✓')) {
    return (
      <span className="matrix-mark ok">
        <IconCheck size={12} /> {value.replace('✓ ', '')}
      </span>
    );
  }
  return (
    <span className="matrix-mark no">
      <IconX size={12} /> {value.replace('✗', '').trim() === '' ? 'no' : value.replace('✗ ', '')}
    </span>
  );
}

export function HowItWorks() {
  return (
    <div className="how-page stack-lg">
      <section className="how-hero">
        <span className="eyebrow light">How BlindLedger works</span>
        <h1 className="display">Public rules. Encrypted numbers. One verified bit.</h1>
        <p className="lead">
          A private fund has to prove three things to a lender: it holds more assets than liabilities, it keeps enough
          liquid, and no single custodian is too concentrated. BlindLedger proves all three on BNB Chain without
          publishing a single position — using Zama's fully homomorphic encryption (FHEVM).
        </p>
      </section>

      <section className="steps-grid">
        <article className="step-card">
          <span className="step-kicker">01 · Encrypt in the browser</span>
          <h3>Custodians submit ciphertext</h3>
          <p>
            Each whitelisted custodian encrypts three asset buckets (cash &amp; stablecoins, liquid securities, other
            assets) with Zama's public FHE key and an input proof. The manager encrypts total liabilities. The chain
            stores only <code>euint64</code> handles — never an amount.
          </p>
        </article>
        <article className="step-card">
          <span className="step-kicker">02 · Compute under FHE</span>
          <h3>The contract does math it cannot read</h3>
          <p>
            <code>attest()</code> adds encrypted lines, derives total and liquid assets, and evaluates the three policy
            rules with <code>FHE.add</code>, <code>FHE.mul</code>, <code>FHE.ge</code>, <code>FHE.le</code> and{' '}
            <code>FHE.and</code>. The ACL then grants the aggregates and result bits to the manager and auditor — and
            nothing else.
          </p>
        </article>
        <article className="step-card">
          <span className="step-kicker">03 · Reveal exactly one bit</span>
          <h3>KMS signs the verdict; the chain verifies it</h3>
          <p>
            <code>publish()</code> marks only the overall check as publicly decryptable. The Zama relayer returns the
            bit with a KMS signature; <code>finalizePublish()</code> verifies it on-chain with{' '}
            <code>FHE.checkSignatures</code> and stores it. Any lending contract can now read{' '}
            <code>isCompliant(fundId)</code>.
          </p>
        </article>
      </section>

      <section className="paper-panel">
        <div className="panel-head">
          <span className="eyebrow">Policy engine</span>
          <h2 className="display-2">Three checks every private fund faces</h2>
        </div>
        <div className="formula-grid">
          <div className="formula-card">
            <span className="formula-n">01</span>
            <h4>Solvency</h4>
            <code className="formula">totalAssets ≥ totalLiabilities</code>
            <p>Assets reported by all custodians cover the fund's total liabilities.</p>
          </div>
          <div className="formula-card">
            <span className="formula-n">02</span>
            <h4>Liquidity</h4>
            <code className="formula">(cash + liquid) × 10,000 ≥ liabilities × minLiquidityBps</code>
            <p>Cash and liquid securities cover at least the public minimum share of liabilities.</p>
          </div>
          <div className="formula-card">
            <span className="formula-n">03</span>
            <h4>Concentration</h4>
            <code className="formula">custodianTotal × 10,000 ≤ totalAssets × maxConcentrationBps</code>
            <p>No single submitting custodian may hold more than the public cap of total assets.</p>
          </div>
        </div>
        <p className="formula-overall">
          <IconShield size={16} /> <strong>overallOk</strong> = solvencyOk AND liquidityOk AND concentrationOk — the only
          bit that ever becomes public.
        </p>
      </section>

      <section className="paper-panel">
        <div className="panel-head">
          <span className="eyebrow">Privacy model</span>
          <h2 className="display-2">Who can decrypt what</h2>
        </div>
        <div className="table-scroll">
          <table className="matrix">
            <thead>
              <tr>
                <th>Data</th>
                <th>Custodian</th>
                <th>Manager</th>
                <th>Auditor</th>
                <th>Public</th>
              </tr>
            </thead>
            <tbody>
              {ACCESS_ROWS.map((r) => (
                <tr key={r.data}>
                  <td>{r.data}</td>
                  <td><Mark value={r.custodian} /></td>
                  <td><Mark value={r.manager} /></td>
                  <td><Mark value={r.auditor} /></td>
                  <td><Mark value={r.publicView} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted small">
          Access is enforced by Zama's on-chain ACL and KMS — not by the frontend. Try it in the Fund room: the same
          “Try decrypt” button succeeds for an authorised role and is refused for everyone else.
        </p>
      </section>

      <section className="two-col">
        <div className="paper-panel">
          <div className="panel-head">
            <span className="eyebrow">For lenders &amp; protocols</span>
            <h2 className="display-2">Consume the verdict in one call</h2>
          </div>
          <pre className="code-block">{`interface IBlindLedger {
    function isCompliant(uint256 fundId) external view returns (bool);
}

// e.g. before accepting tokenized fund shares as collateral
require(
    IBlindLedger(${IS_DEPLOYED ? CONTRACT_ADDRESS : '0x…'}).isCompliant(fundId),
    "Fund has no passing published attestation"
);`}</pre>
          <p className="muted small">
            <code>isCompliant</code> is <code>true</code> only when a KMS-verified published verdict exists and all three
            policy checks passed. <code>getAttestation(fundId)</code> returns <code>(published, compliant, publishedAt)</code>.
          </p>
          {IS_GATE_DEPLOYED && (
            <p className="muted small">
              A working consumer is live on testnet: <strong>AttestationGate</strong> at{' '}
              <code>{shortAddr(GATE_ADDRESS, 6)}</code> exposes <code>checkBorrow(fundId)</code> /{' '}
              <code>borrow(fundId, amount)</code> and optionally enforces a staleness window. The <em>Verify a fund</em>{' '}
              page calls it for you — fund #1 returns allowed, fund #3 is denied with “no published attestation”.
            </p>
          )}
          {IS_DEPLOYED && (
            <a className="text-link" href={addressUrl(CONTRACT_ADDRESS)} target="_blank" rel="noreferrer">
              Contract on BscScan: <span className="mono">{shortAddr(CONTRACT_ADDRESS, 6)}</span> <IconExternal size={12} />
            </a>
          )}
        </div>

        <div className="paper-panel limits-panel">
          <div className="panel-head">
            <span className="eyebrow">Honest limits</span>
            <h2 className="display-2">What stays public — and what we don't claim</h2>
          </div>
          <ul className="limits-list">
            <li>
              <strong>Participation is public.</strong> Addresses, timing and which step ran are visible on-chain. Only
              the numbers are encrypted.
            </li>
            <li>
              <strong>The auditor is frozen at attest time.</strong> ACL grants cannot be revoked for a handle that was
              already shared; changing the auditor only affects future attestations.
            </li>
            <li>
              <strong>Two custodians minimum.</strong> Aggregates only exist after at least two custodians submit, so a
              total never equals a single custodian's line.
            </li>
            <li>
              <strong>The published bit is a fact about the policy.</strong> Passing a 100% liquidity rule tells the
              market the fund is extremely liquid; thresholds themselves are public by design.
            </li>
            <li>
              <strong>Trust assumptions.</strong> Zama's relayer and KMS for decryption and public proofs, the FHEVM
              protocol for ciphertext execution. This is an unaudited testnet prototype built for the BNB Privacy
              Hackathon.
            </li>
            <li>
              <strong>Inputs are self-reported.</strong> The contract proves the arithmetic over what custodians submit;
              it does not verify real-world custody. That remains the auditor's and the lenders' due diligence.
            </li>
          </ul>
        </div>
      </section>

      <section className="tech-strip">
        <div>
          <span className="eyebrow light">Contract</span>
          <span className="mono">{IS_DEPLOYED ? CONTRACT_ADDRESS : 'Not deployed yet'}</span>
        </div>
        <div>
          <span className="eyebrow light">Network</span>
          <span>BNB Smart Chain testnet · chainId 97</span>
        </div>
        <div>
          <span className="eyebrow light">Stack</span>
          <span>Zama FHEVM · Solidity 0.8.27 · Hardhat 3 · Vite + React · viem · @zama-fhe/sdk</span>
        </div>
        <div>
          <span className="eyebrow light">Tests</span>
          <span>22 Hardhat tests (core contract + AttestationGate) covering policy logic, ACL refusals, KMS-verified publication and lender gating</span>
        </div>
      </section>
    </div>
  );
}
