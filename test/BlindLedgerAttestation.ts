import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { network } from 'hardhat';
import type { Address, Hex } from 'viem';

const BPS = 10_000n;
const UNIT = 1_000_000n; // 6-decimal fixed point: 1_000_000n = 1.000000

void describe('BlindLedgerAttestation', async function () {
  const connection = await network.create();
  const { fhevm, viem } = connection;
  const publicClient = await viem.getPublicClient();
  const wallets = await viem.getWalletClients();
  const [deployer, manager, custodianA, custodianB, custodianC, auditor, outsider, extra] = wallets;

  async function deploy() {
    return viem.deployContract('BlindLedgerAttestation');
  }

  async function send(tx: Promise<Hex>) {
    const hash = await tx;
    const receipt = await publicClient.waitForTransactionReceipt({ hash });
    assert.equal(receipt.status, 'success');
    return receipt;
  }

  async function createFund(
    contract: Awaited<ReturnType<typeof deploy>>,
    name = 'Northwind Credit Fund I',
    minLiquidityBps = 8_000,
    maxConcentrationBps = 5_000,
  ) {
    await send(
      contract.write.createFund([name, minLiquidityBps, maxConcentrationBps], { account: manager.account }),
    );
    return contract.read.getFundCount();
  }

  async function addCustodian(
    contract: Awaited<ReturnType<typeof deploy>>,
    fundId: bigint,
    custodian: (typeof wallets)[number],
    allowed = true,
  ) {
    await send(
      contract.write.setCustodian([fundId, custodian.account.address, allowed], { account: manager.account }),
    );
  }

  async function setAuditor(
    contract: Awaited<ReturnType<typeof deploy>>,
    fundId: bigint,
    auditorAddress: Address,
  ) {
    await send(contract.write.setAuditor([fundId, auditorAddress], { account: manager.account }));
  }

  async function submit(
    contract: Awaited<ReturnType<typeof deploy>>,
    fundId: bigint,
    custodian: (typeof wallets)[number],
    bucket: number,
    value: bigint,
  ) {
    const encrypted = await fhevm.helpers.encryptUint64({
      value,
      contractAddress: contract.address,
      userAddress: custodian.account.address,
    });
    await send(
      contract.write.submitAsset([fundId, bucket, encrypted.externalEuint64, encrypted.inputProof], {
        account: custodian.account,
      }),
    );
  }

  async function setLiabilities(
    contract: Awaited<ReturnType<typeof deploy>>,
    fundId: bigint,
    value: bigint,
  ) {
    const encrypted = await fhevm.helpers.encryptUint64({
      value,
      contractAddress: contract.address,
      userAddress: manager.account.address,
    });
    await send(
      contract.write.setLiabilities([fundId, encrypted.externalEuint64, encrypted.inputProof], {
        account: manager.account,
      }),
    );
  }

  async function attest(contract: Awaited<ReturnType<typeof deploy>>, fundId: bigint) {
    await send(contract.write.attest([fundId], { account: manager.account }));
  }

  async function decryptTotals(
    contract: Awaited<ReturnType<typeof deploy>>,
    fundId: bigint,
    user: (typeof wallets)[number],
  ) {
    const totals = await contract.read.getTotals([fundId]);
    const out: bigint[] = [];
    for (const handle of totals) {
      out.push(
        await fhevm.helpers.decryptUint64({
          euint64: handle,
          contractAddress: contract.address,
          userAddress: user.account.address,
        }),
      );
    }
    return out;
  }

  async function decryptChecks(
    contract: Awaited<ReturnType<typeof deploy>>,
    fundId: bigint,
    user: (typeof wallets)[number],
  ) {
    const checks = await contract.read.getChecks([fundId]);
    const out: boolean[] = [];
    for (const handle of checks) {
      out.push(
        await fhevm.helpers.decryptBool({
          ebool: handle,
          contractAddress: contract.address,
          userAddress: user.account.address,
        }),
      );
    }
    return out;
  }

  /**
   * Seeds the demo fund used in the video:
   *   A: cash 6.0M
   *   B: liquid 3.0M, other 2.0M
   *   C: cash 0.5M, other 3.0M
   *   liabilities 9.0M
   *   policy: liquidity >= 80% of liabilities, concentration <= 50% of total assets
   *   totals: assets 14.5M, liquid 9.5M  -> all checks pass
   */
  async function seedDemoFund(
    contract: Awaited<ReturnType<typeof deploy>>,
    options: { withAuditor?: boolean } = {},
  ) {
    const fundId = await createFund(contract);
    await addCustodian(contract, fundId, custodianA);
    await addCustodian(contract, fundId, custodianB);
    await addCustodian(contract, fundId, custodianC);
    if (options.withAuditor !== false) {
      await setAuditor(contract, fundId, auditor.account.address);
    }
    await submit(contract, fundId, custodianA, 0, 6_000_000n * UNIT);
    await submit(contract, fundId, custodianB, 1, 3_000_000n * UNIT);
    await submit(contract, fundId, custodianB, 2, 2_000_000n * UNIT);
    await submit(contract, fundId, custodianC, 0, 500_000n * UNIT);
    await submit(contract, fundId, custodianC, 2, 3_000_000n * UNIT);
    await setLiabilities(contract, fundId, 9_000_000n * UNIT);
    return fundId;
  }

  // ---------------------------------------------------------------------
  // Setup & configuration
  // ---------------------------------------------------------------------

  void it('creates a fund and validates its public policy', async function () {
    const contract = await deploy();
    const fundId = await createFund(contract);
    assert.equal(fundId, 1n);

    const fund = await contract.read.getFund([fundId]);
    assert.equal(fund.manager.toLowerCase(), manager.account.address.toLowerCase());
    assert.equal(fund.name, 'Northwind Credit Fund I');
    assert.equal(fund.minLiquidityBps, 8_000);
    assert.equal(fund.maxConcentrationBps, 5_000);
    assert.equal(fund.attested, false);
    assert.equal(fund.published, false);

    await assert.rejects(
      send(contract.write.createFund(['', 8_000, 5_000], { account: manager.account })),
    );
    await assert.rejects(
      send(contract.write.createFund(['Bad bps', 0, 5_000], { account: manager.account })),
    );
    await assert.rejects(
      send(contract.write.createFund(['Bad bps', 10_001, 5_000], { account: manager.account })),
    );
    await assert.rejects(
      send(contract.write.createFund(['Bad bps', 8_000, 0], { account: manager.account })),
    );
    await assert.rejects(
      send(contract.write.createFund(['Bad bps', 8_000, 10_001], { account: manager.account })),
    );
  });

  void it('lets only the manager manage custodians and the auditor', async function () {
    const contract = await deploy();
    const fundId = await createFund(contract);

    await assert.rejects(
      send(contract.write.setCustodian([fundId, custodianA.account.address, true], { account: outsider.account })),
    );
    await assert.rejects(
      send(contract.write.setAuditor([fundId, auditor.account.address], { account: outsider.account })),
    );
    await assert.rejects(
      send(contract.write.setCustodian([fundId, manager.account.address, true], { account: manager.account })),
    );

    await addCustodian(contract, fundId, custodianA);
    await assert.rejects(
      send(contract.write.setAuditor([fundId, custodianA.account.address], { account: manager.account })),
    );
    await setAuditor(contract, fundId, auditor.account.address);
    await assert.rejects(
      send(contract.write.setCustodian([fundId, auditor.account.address, true], { account: manager.account })),
    );

    // A custodian that has not submitted can be removed.
    await addCustodian(contract, fundId, custodianA, false);
    assert.equal(await contract.read.isCustodian([fundId, custodianA.account.address]), false);

    // Max five custodians.
    for (const w of [custodianA, custodianB, custodianC, outsider, extra]) {
      await addCustodian(contract, fundId, w);
    }
    assert.equal((await contract.read.getFund([fundId])).custodianCount, 5);

    // A sixth is rejected (use a fresh address with no role).
    const sixth = (await viem.getWalletClients())[8];
    await assert.rejects(
      send(contract.write.setCustodian([fundId, sixth.account.address, true], { account: manager.account })),
    );
  });

  // ---------------------------------------------------------------------
  // Encrypted submissions
  // ---------------------------------------------------------------------

  void it('accepts encrypted asset lines only from whitelisted custodians and replaces on resubmission', async function () {
    const contract = await deploy();
    const fundId = await createFund(contract);
    await addCustodian(contract, fundId, custodianA);

    await assert.rejects(submit(contract, fundId, custodianB, 0, UNIT)); // not a custodian
    await assert.rejects(submit(contract, fundId, custodianA, 3, UNIT)); // invalid bucket

    await submit(contract, fundId, custodianA, 0, 100n * UNIT);
    // Resubmitting bucket 0 must replace (not add to) the previous line.
    await submit(contract, fundId, custodianA, 0, 250n * UNIT);
    // A second bucket for the same custodian accumulates into its line total.
    await submit(contract, fundId, custodianA, 1, 50n * UNIT);

    const lines = await contract.read.getCustodianLines([fundId, custodianA.account.address]);
    const cash = await fhevm.helpers.decryptUint64({
      euint64: lines[0],
      contractAddress: contract.address,
      userAddress: custodianA.account.address,
    });
    const liquid = await fhevm.helpers.decryptUint64({
      euint64: lines[1],
      contractAddress: contract.address,
      userAddress: custodianA.account.address,
    });
    assert.equal(cash, 250n * UNIT);
    assert.equal(liquid, 50n * UNIT);

    // Removing a custodian that already submitted is rejected.
    await assert.rejects(
      send(
        contract.write.setCustodian([fundId, custodianA.account.address, false], { account: manager.account }),
      ),
    );
  });

  void it('accepts encrypted liabilities only from the manager', async function () {
    const contract = await deploy();
    const fundId = await createFund(contract);

    await assert.rejects(
      (async () => {
        const encrypted = await fhevm.helpers.encryptUint64({
          value: 1n * UNIT,
          contractAddress: contract.address,
          userAddress: outsider.account.address,
        });
        return send(
          contract.write.setLiabilities([fundId, encrypted.externalEuint64, encrypted.inputProof], {
            account: outsider.account,
          }),
        );
      })(),
    );

    await setLiabilities(contract, fundId, 9_000_000n * UNIT);
    assert.equal((await contract.read.getFund([fundId])).liabilitiesSet, true);
  });

  // ---------------------------------------------------------------------
  // Attestation guards
  // ---------------------------------------------------------------------

  void it('requires two submitting custodians, liabilities, and freezes inputs after attest()', async function () {
    const contract = await deploy();
    const fundId = await createFund(contract);
    await addCustodian(contract, fundId, custodianA);
    await addCustodian(contract, fundId, custodianB);

    // No submissions yet.
    await assert.rejects(send(contract.write.attest([fundId], { account: manager.account })));

    // Only one submitting custodian is not enough.
    await submit(contract, fundId, custodianA, 0, 100n * UNIT);
    await assert.rejects(send(contract.write.attest([fundId], { account: manager.account })));

    // Two custodians submitted, but liabilities are missing.
    await submit(contract, fundId, custodianB, 0, 100n * UNIT);
    await assert.rejects(send(contract.write.attest([fundId], { account: manager.account })));

    await setLiabilities(contract, fundId, 50n * UNIT);

    // Only the manager can attest.
    await assert.rejects(send(contract.write.attest([fundId], { account: outsider.account })));

    await attest(contract, fundId);

    // Inputs are frozen.
    await assert.rejects(submit(contract, fundId, custodianA, 1, 1n * UNIT));
    await assert.rejects(setLiabilities(contract, fundId, 1n * UNIT));
    await assert.rejects(
      send(contract.write.setCustodian([fundId, custodianC.account.address, true], { account: manager.account })),
    );
    await assert.rejects(
      send(contract.write.setAuditor([fundId, auditor.account.address], { account: manager.account })),
    );
    await assert.rejects(send(contract.write.attest([fundId], { account: manager.account })));

    // Auditor can no longer be changed once attested.
    const fund = await contract.read.getFund([fundId]);
    assert.equal(fund.attested, true);
    assert.equal(fund.auditor, '0x0000000000000000000000000000000000000000');
  });

  // ---------------------------------------------------------------------
  // Policy logic (FHE)
  // ---------------------------------------------------------------------

  void it('passes all checks for the demo fund and decrypts the expected totals', async function () {
    const contract = await deploy();
    const fundId = await seedDemoFund(contract);
    await attest(contract, fundId);

    const totals = await decryptTotals(contract, fundId, manager);
    assert.deepEqual(totals, [14_500_000n * UNIT, 9_500_000n * UNIT, 9_000_000n * UNIT]);

    const buckets = await contract.read.getBucketTotals([fundId]);
    const bucketValues: bigint[] = [];
    for (const handle of buckets) {
      bucketValues.push(
        await fhevm.helpers.decryptUint64({
          euint64: handle,
          contractAddress: contract.address,
          userAddress: auditor.account.address,
        }),
      );
    }
    assert.deepEqual(bucketValues, [6_500_000n * UNIT, 3_000_000n * UNIT, 5_000_000n * UNIT]);

    assert.deepEqual(await decryptChecks(contract, fundId, manager), [true, true, true, true]);
    assert.deepEqual(await decryptChecks(contract, fundId, auditor), [true, true, true, true]);
  });

  void it('fails solvency when liabilities exceed assets', async function () {
    const contract = await deploy();
    const fundId = await seedDemoFund(contract);
    await setLiabilities(contract, fundId, 15_000_000n * UNIT);
    await attest(contract, fundId);

    assert.deepEqual(await decryptChecks(contract, fundId, manager), [false, false, true, false]);
  });

  void it('fails liquidity when liquid assets are below the policy floor', async function () {
    const contract = await deploy();
    const fundId = await createFund(contract);
    await addCustodian(contract, fundId, custodianA);
    await addCustodian(contract, fundId, custodianB);
    await addCustodian(contract, fundId, custodianC);
    await submit(contract, fundId, custodianA, 1, 2_000_000n * UNIT); // liquid securities
    await submit(contract, fundId, custodianB, 2, 6_000_000n * UNIT); // other assets (42.9% of 14M)
    await submit(contract, fundId, custodianC, 2, 6_000_000n * UNIT); // other assets (42.9% of 14M)
    await setLiabilities(contract, fundId, 9_000_000n * UNIT);
    await attest(contract, fundId);

    // Solvent (14M >= 9M) and within the concentration cap (max 42.9% <= 50%),
    // but liquid assets 2M < 80% of 9M = 7.2M.
    assert.deepEqual(await decryptChecks(contract, fundId, manager), [true, false, true, false]);
  });

  void it('fails concentration when one custodian exceeds the cap', async function () {
    const contract = await deploy();
    const fundId = await createFund(contract);
    await addCustodian(contract, fundId, custodianA);
    await addCustodian(contract, fundId, custodianB);
    await addCustodian(contract, fundId, custodianC);
    await submit(contract, fundId, custodianA, 0, 10_000_000n * UNIT);
    await submit(contract, fundId, custodianB, 1, 2_000_000n * UNIT);
    await submit(contract, fundId, custodianC, 2, 2_000_000n * UNIT);
    await setLiabilities(contract, fundId, 5_000_000n * UNIT);
    await attest(contract, fundId);

    // Solvent and liquid, but custodian A holds 10M of 14M = 71.4% > 50%.
    assert.deepEqual(await decryptChecks(contract, fundId, manager), [true, true, false, false]);
  });

  void it('treats equality at every threshold as passing', async function () {
    const contract = await deploy();
    // Policy: liquidity >= 50% of liabilities, concentration <= 50% of assets.
    const fundId = await createFund(contract, 'Boundary Fund', 5_000, 5_000);
    await addCustodian(contract, fundId, custodianA);
    await addCustodian(contract, fundId, custodianB);
    await submit(contract, fundId, custodianA, 0, 5_000_000n * UNIT); // cash = 5M
    await submit(contract, fundId, custodianB, 2, 5_000_000n * UNIT); // other = 5M
    await setLiabilities(contract, fundId, 10_000_000n * UNIT); // equals total assets
    await attest(contract, fundId);

    // solvency: 10M >= 10M; liquidity: 5M * 10000 >= 10M * 5000; each custodian exactly 50%.
    const checks = await decryptChecks(contract, fundId, manager);
    assert.deepEqual(checks, [true, true, true, true]);
  });

  // ---------------------------------------------------------------------
  // Access control (the privacy model)
  // ---------------------------------------------------------------------

  void it('lets a custodian decrypt only its own lines, never the aggregates', async function () {
    const contract = await deploy();
    const fundId = await seedDemoFund(contract);
    await attest(contract, fundId);

    // Custodian A can decrypt its own line.
    const lines = await contract.read.getCustodianLines([fundId, custodianA.account.address]);
    const cash = await fhevm.helpers.decryptUint64({
      euint64: lines[0],
      contractAddress: contract.address,
      userAddress: custodianA.account.address,
    });
    assert.equal(cash, 6_000_000n * UNIT);

    // Manager cannot decrypt custodian A's line.
    await assert.rejects(
      fhevm.helpers.decryptUint64({
        euint64: lines[0],
        contractAddress: contract.address,
        userAddress: manager.account.address,
      }),
    );
    // Auditor cannot decrypt custodian A's line.
    await assert.rejects(
      fhevm.helpers.decryptUint64({
        euint64: lines[0],
        contractAddress: contract.address,
        userAddress: auditor.account.address,
      }),
    );
    // Another custodian cannot decrypt custodian A's line.
    await assert.rejects(
      fhevm.helpers.decryptUint64({
        euint64: lines[0],
        contractAddress: contract.address,
        userAddress: custodianB.account.address,
      }),
    );
    // An outsider cannot decrypt custodian A's line.
    await assert.rejects(
      fhevm.helpers.decryptUint64({
        euint64: lines[0],
        contractAddress: contract.address,
        userAddress: outsider.account.address,
      }),
    );

    // Custodian A cannot decrypt the aggregate totals or the policy bits.
    const totals = await contract.read.getTotals([fundId]);
    await assert.rejects(
      fhevm.helpers.decryptUint64({
        euint64: totals[0],
        contractAddress: contract.address,
        userAddress: custodianA.account.address,
      }),
    );
    const checks = await contract.read.getChecks([fundId]);
    await assert.rejects(
      fhevm.helpers.decryptBool({
        ebool: checks[0],
        contractAddress: contract.address,
        userAddress: custodianA.account.address,
      }),
    );
  });

  void it('lets manager and auditor decrypt aggregates, and nobody else', async function () {
    const contract = await deploy();
    const fundId = await seedDemoFund(contract);
    await attest(contract, fundId);

    assert.deepEqual(await decryptTotals(contract, fundId, auditor), [
      14_500_000n * UNIT,
      9_500_000n * UNIT,
      9_000_000n * UNIT,
    ]);
    assert.deepEqual(await decryptChecks(contract, fundId, auditor), [true, true, true, true]);
    assert.deepEqual(await decryptTotals(contract, fundId, manager), [
      14_500_000n * UNIT,
      9_500_000n * UNIT,
      9_000_000n * UNIT,
    ]);

    const totals = await contract.read.getTotals([fundId]);
    await assert.rejects(
      fhevm.helpers.decryptUint64({
        euint64: totals[0],
        contractAddress: contract.address,
        userAddress: outsider.account.address,
      }),
    );
    const checks = await contract.read.getChecks([fundId]);
    await assert.rejects(
      fhevm.helpers.decryptBool({
        ebool: checks[3],
        contractAddress: contract.address,
        userAddress: outsider.account.address,
      }),
    );
  });

  // ---------------------------------------------------------------------
  // Selective public disclosure
  // ---------------------------------------------------------------------

  void it('publishes exactly one KMS-verified verdict bit through publish() and finalizePublish()', async function () {
    const contract = await deploy();
    const fundId = await seedDemoFund(contract);

    // Cannot publish before an attestation exists.
    await assert.rejects(send(contract.write.publish([fundId], { account: manager.account })));

    await attest(contract, fundId);

    // Only the manager can request publication; it can only be requested once.
    await assert.rejects(send(contract.write.publish([fundId], { account: outsider.account })));
    await send(contract.write.publish([fundId], { account: manager.account }));
    await assert.rejects(send(contract.write.publish([fundId], { account: manager.account })));

    const checks = await contract.read.getChecks([fundId]);
    // The overall verdict is now publicly decryptable; the sub-checks are not.
    const overallPublic = await fhevm.helpers.decryptPublicBool({ ebool: checks[3] });
    assert.equal(overallPublic, true);
    await assert.rejects(fhevm.helpers.decryptPublicBool({ ebool: checks[0] }));

    // Anyone can finalize with the KMS proof; a forged verdict must be rejected.
    const { clearValue, checkSignaturesArgs } = await fhevm.helpers.decryptPublicBoolWithSignatures({
      ebool: checks[3],
    });
    assert.equal(clearValue, true);

    await assert.rejects(
      send(
        contract.write.finalizePublish([fundId, false, checkSignaturesArgs.decryptionProof], {
          account: outsider.account,
        }),
      ),
    );

    await send(
      contract.write.finalizePublish([fundId, clearValue, checkSignaturesArgs.decryptionProof], {
        account: outsider.account,
      }),
    );

    const attestation = await contract.read.getAttestation([fundId]);
    assert.equal(attestation[0], true);
    assert.equal(attestation[1], true);
    assert.ok(attestation[2] > 0n);
    assert.equal(await contract.read.isCompliant([fundId]), true);

    // Cannot finalize twice.
    await assert.rejects(
      send(
        contract.write.finalizePublish([fundId, clearValue, checkSignaturesArgs.decryptionProof], {
          account: outsider.account,
        }),
      ),
    );
  });

  void it('publishes a false verdict when the fund breaches a policy rule', async function () {
    const contract = await deploy();
    const fundId = await createFund(contract);
    await addCustodian(contract, fundId, custodianA);
    await addCustodian(contract, fundId, custodianB);
    await submit(contract, fundId, custodianA, 0, 10_000_000n * UNIT);
    await submit(contract, fundId, custodianB, 2, 2_000_000n * UNIT);
    await setLiabilities(contract, fundId, 5_000_000n * UNIT);
    await attest(contract, fundId);
    await send(contract.write.publish([fundId], { account: manager.account }));

    const checks = await contract.read.getChecks([fundId]);
    const { clearValue, checkSignaturesArgs } = await fhevm.helpers.decryptPublicBoolWithSignatures({
      ebool: checks[3],
    });
    assert.equal(clearValue, false);

    await send(
      contract.write.finalizePublish([fundId, clearValue, checkSignaturesArgs.decryptionProof], {
        account: manager.account,
      }),
    );

    const attestation = await contract.read.getAttestation([fundId]);
    assert.equal(attestation[0], true);
    assert.equal(attestation[1], false);
    assert.equal(await contract.read.isCompliant([fundId]), false);
  });

  void it('does not allow finalizePublish before publish() and handles unknown funds safely', async function () {
    const contract = await deploy();
    const fundId = await seedDemoFund(contract);
    await attest(contract, fundId);

    // Before publish(), the verdict cannot be publicly decrypted and finalizePublish() is closed.
    const checks = await contract.read.getChecks([fundId]);
    await assert.rejects(fhevm.helpers.decryptPublicBoolWithSignatures({ ebool: checks[3] }));
    await assert.rejects(
      send(contract.write.finalizePublish([fundId, true, '0x'], { account: manager.account })),
    );
    assert.deepEqual(await contract.read.getAttestation([fundId]), [false, false, 0n]);

    // Unknown fund: nothing attested, no compliance.
    assert.equal(await contract.read.isCompliant([999n]), false);
    const empty = await contract.read.getAttestation([999n]);
    assert.equal(empty[0], false);
    assert.equal(empty[1], false);
    await assert.rejects(contract.read.getFund([999n]));
  });

  void it('rejects an encrypted input that was produced for another account', async function () {
    const contract = await deploy();
    const fundId = await createFund(contract);
    await addCustodian(contract, fundId, custodianA);

    // Ciphertext + input proof are bound to custodianB. Custodian A must not be able to submit them.
    const foreign = await fhevm.helpers.encryptUint64({
      value: 100n * UNIT,
      contractAddress: contract.address,
      userAddress: custodianB.account.address,
    });
    await assert.rejects(
      send(
        contract.write.submitAsset([fundId, 0, foreign.externalEuint64, foreign.inputProof], {
          account: custodianA.account,
        }),
      ),
    );
    assert.equal(await contract.read.custodianSubmitted([fundId, custodianA.account.address]), false);
  });

  void it('grants aggregate access only to the auditor set at attest time', async function () {
    const contract = await deploy();
    const fundId = await createFund(contract);
    await addCustodian(contract, fundId, custodianA);
    await addCustodian(contract, fundId, custodianB);

    // The manager first names `extra` as auditor, then replaces it with `auditor` before attesting.
    await setAuditor(contract, fundId, extra.account.address);
    await setAuditor(contract, fundId, auditor.account.address);

    await submit(contract, fundId, custodianA, 0, 3_000_000n * UNIT);
    await submit(contract, fundId, custodianB, 1, 3_000_000n * UNIT);
    await setLiabilities(contract, fundId, 2_000_000n * UNIT);
    await attest(contract, fundId);

    // The final auditor decrypts aggregates and checks.
    assert.deepEqual(await decryptChecks(contract, fundId, auditor), [true, true, true, true]);
    const totals = await contract.read.getTotals([fundId]);

    // The earlier auditor was never granted anything on the attestation handles.
    await assert.rejects(
      fhevm.helpers.decryptUint64({
        euint64: totals[0],
        contractAddress: contract.address,
        userAddress: extra.account.address,
      }),
    );
    const checks = await contract.read.getChecks([fundId]);
    await assert.rejects(
      fhevm.helpers.decryptBool({
        ebool: checks[0],
        contractAddress: contract.address,
        userAddress: extra.account.address,
      }),
    );
  });

  void it('does not duplicate a removed-then-readded custodian in the custodian list', async function () {
    const contract = await deploy();
    const fundId = await createFund(contract);
    await addCustodian(contract, fundId, custodianA);
    await addCustodian(contract, fundId, custodianA, false);
    await addCustodian(contract, fundId, custodianA);
    await addCustodian(contract, fundId, custodianA, false);
    await addCustodian(contract, fundId, custodianA);

    const list = await contract.read.getCustodians([fundId]);
    assert.equal(list.length, 1);
    assert.equal(list[0].toLowerCase(), custodianA.account.address.toLowerCase());
    const fund = await contract.read.getFund([fundId]);
    assert.equal(fund.custodianCount, 1);
  });
});
