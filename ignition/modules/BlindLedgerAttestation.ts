import { buildModule } from '@nomicfoundation/hardhat-ignition/modules';

export default buildModule('BlindLedgerAttestationModule', (m) => {
  const attestation = m.contract('BlindLedgerAttestation');

  return { attestation };
});
