import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { network } from 'hardhat';
import { parseEventLogs, type Hex } from 'viem';

const UNIT = 1_000_000n; // 6-decimal fixed point

/**
 * Integration tests for AttestationGate — the example lender contract that consumes
 * BlindLedger's public verdict via `getAttestation(fundId)`.
 */
void describe('AttestationGate (lender integration example)', async function () {
  const connection = await network.create();
  const { fhevm, viem, networkHelpers } = connection;
  const publicClient = await viem.getPublicClient();
  const wallets = await viem.getWalletClients();
  const [, manager, custodianA, custodianB, auditor, outsider, lender] = wallets;

  type Registry = Awaited<ReturnType<typeof viem.deployContract<'BlindLedgerAttestation'>>>;
  type Gate = Awaited<ReturnType<typeof viem.deployContract<'AttestationGate'>>>;

  async function send(tx: Promise<Hex>) {
    const hash = await tx;
    const receipt = await publicClient.waitForTransactionReceipt({ hash });
    assert.equal(receipt.status, 'success');
    return receipt;
  }

  async function deployGate(maxAttestationAge = 0) {
    const registry = await viem.deployContract('BlindLedgerAttestation');
    const gate = await viem.deployContract('AttestationGate', [registry.address, maxAttestationAge]);
    return { registry, gate };
  }

  async function submit(registry: Registry, fundId: bigint, wallet: (typeof wallets)[number], bucket: number, value: bigint) {
    const encrypted = await fhevm.helpers.encryptUint64({
      value,
      contractAddress: registry.address,
      userAddress: wallet.account.address,
    });
    await send(
      registry.write.submitAsset([fundId, bucket, encrypted.externalEuint64, encrypted.inputProof], {
        account: wallet.account,
      }),
    );
  }

  async function setLiabilities(registry: Registry, fundId: bigint, value: bigint) {
    const encrypted = await fhevm.helpers.encryptUint64({
      value,
      contractAddress: registry.address,
      userAddress: manager.account.address,
    });
    await send(
      registry.write.setLiabilities([fundId, encrypted.externalEuint64, encrypted.inputProof], {
        account: manager.account,
      }),
    );
  }

  /**
   * Full attestation flow with two custodians.
   *   compliant = true : A cash 2.5M, B liquid 2.5M, liabilities 2M -> all three checks pass.
   *   compliant = false: A cash 3.0M, B liquid 2.0M, liabilities 2M -> concentration fails (60% > 50%).
   */
  async function seedAttestedFund(registry: Registry, compliant = true) {
    await send(registry.write.createFund(['Gate Test Fund', 8_000, 5_000], { account: manager.account }));
    const fundId = await registry.read.getFundCount();
    await send(registry.write.setCustodian([fundId, custodianA.account.address, true], { account: manager.account }));
    await send(registry.write.setCustodian([fundId, custodianB.account.address, true], { account: manager.account }));
    await send(registry.write.setAuditor([fundId, auditor.account.address], { account: manager.account }));

    if (compliant) {
      await submit(registry, fundId, custodianA, 0, 2_500_000n * UNIT);
      await submit(registry, fundId, custodianB, 1, 2_500_000n * UNIT);
    } else {
      await submit(registry, fundId, custodianA, 0, 3_000_000n * UNIT);
      await submit(registry, fundId, custodianB, 1, 2_000_000n * UNIT);
    }
    await setLiabilities(registry, fundId, 2_000_000n * UNIT);
    await send(registry.write.attest([fundId], { account: manager.account }));
    return fundId;
  }

  async function publishAndFinalize(registry: Registry, fundId: bigint) {
    await send(registry.write.publish([fundId], { account: manager.account }));
    const checks = await registry.read.getChecks([fundId]);
    const { clearValue, checkSignaturesArgs } = await fhevm.helpers.decryptPublicBoolWithSignatures({
      ebool: checks[3],
    });
    await send(
      registry.write.finalizePublish([fundId, clearValue, checkSignaturesArgs.decryptionProof], {
        account: outsider.account,
      }),
    );
    return clearValue;
  }

  void it('denies unknown funds and funds without a published attestation', async function () {
    const { registry, gate } = await deployGate();

    // Unknown fund.
    assert.deepEqual(await gate.read.checkBorrow([999n]), [false, 'no published attestation']);
    assert.equal(await gate.read.isEligible([999n]), false);

    // Attested but not yet published → still denied.
    const fundId = await seedAttestedFund(registry, true);
    assert.deepEqual(await gate.read.checkBorrow([fundId]), [false, 'no published attestation']);
    await assert.rejects(
      send(gate.write.borrow([fundId, 1_000n], { account: lender.account })),
    );

    // Publish requested but not finalized → still denied.
    await send(registry.write.publish([fundId], { account: manager.account }));
    assert.deepEqual(await gate.read.checkBorrow([fundId]), [false, 'no published attestation']);
    await assert.rejects(
      send(gate.write.borrow([fundId, 1_000n], { account: lender.account })),
    );
  });

  void it('approves a compliant fund once the verdict is finalized and emits BorrowApproved', async function () {
    const { registry, gate } = await deployGate();
    const fundId = await seedAttestedFund(registry, true);
    const verdict = await publishAndFinalize(registry, fundId);
    assert.equal(verdict, true);

    assert.deepEqual(await gate.read.checkBorrow([fundId]), [true, 'ok']);
    assert.equal(await gate.read.isEligible([fundId]), true);

    const receipt = await send(gate.write.borrow([fundId, 500_000n], { account: lender.account }));
    const events = parseEventLogs({ abi: gate.abi, logs: receipt.logs });
    const approved = events.find((e) => e.eventName === 'BorrowApproved');
    assert.ok(approved, 'BorrowApproved event expected');
    assert.equal((approved.args as { fundId: bigint }).fundId, fundId);
    assert.equal(
      (approved.args as { borrower: string }).borrower.toLowerCase(),
      lender.account.address.toLowerCase(),
    );
    assert.equal((approved.args as { amount: bigint }).amount, 500_000n);
  });

  void it('rejects a fund whose published verdict is FAIL', async function () {
    const { registry, gate } = await deployGate();
    const fundId = await seedAttestedFund(registry, false);
    const verdict = await publishAndFinalize(registry, fundId);
    assert.equal(verdict, false);

    assert.deepEqual(await gate.read.checkBorrow([fundId]), [
      false,
      'attestation failed policy checks',
    ]);
    assert.equal(await gate.read.isEligible([fundId]), false);
    await assert.rejects(send(gate.write.borrow([fundId, 1_000n], { account: lender.account })));
  });

  void it('rejects a verdict that is older than the gate staleness window', async function () {
    const { registry, gate } = await deployGate(3_600); // 1 hour
    const fundId = await seedAttestedFund(registry, true);
    await publishAndFinalize(registry, fundId);

    assert.deepEqual(await gate.read.checkBorrow([fundId]), [true, 'ok']);

    await networkHelpers.time.increase(3_601);

    assert.deepEqual(await gate.read.checkBorrow([fundId]), [false, 'attestation too old']);
    await assert.rejects(send(gate.write.borrow([fundId, 1_000n], { account: lender.account })));
  });
});
