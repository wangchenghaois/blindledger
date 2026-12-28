// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

/// @notice The subset of BlindLedgerAttestation that a consuming protocol needs.
interface IBlindLedgerAttestation {
    function isCompliant(uint256 fundId) external view returns (bool);

    function getAttestation(
        uint256 fundId
    ) external view returns (bool published, bool compliant, uint64 publishedAt);
}

/// @title AttestationGate
/// @notice Minimal example of how a BNB Chain lending pool, RWA vault or tokenized-fund market can
///         consume a BlindLedger attestation.
///
/// @dev The gate holds no funds and makes no attempt to be a full lending pool. It shows the integration
///      pattern: read `getAttestation(fundId)` (plain public values, written only after `finalizePublish`
///      verified Zama's KMS signature) and allow a flow only when the fund has a fresh, passing verdict.
///
///      Deployment: `new AttestationGate(blindLedgerAddress, maxAttestationAge)`.
///      `maxAttestationAge = 0` disables the staleness check; otherwise the verdict must be younger than
///      `maxAttestationAge` seconds at the moment of the call.
contract AttestationGate {
    IBlindLedgerAttestation public immutable registry;

    /// @notice Maximum allowed age of the published verdict, in seconds (0 = no expiry check).
    uint64 public immutable maxAttestationAge;

    event BorrowApproved(
        uint256 indexed fundId,
        address indexed borrower,
        uint256 amount,
        uint64 publishedAt
    );

    constructor(IBlindLedgerAttestation registry_, uint64 maxAttestationAge_) {
        require(address(registry_) != address(0), "Zero registry");
        registry = registry_;
        maxAttestationAge = maxAttestationAge_;
    }

    /// @notice View helper: would a loan to `fundId` be allowed right now?
    /// @return allowed True only for a published, passing, sufficiently fresh attestation.
    /// @return reason Human-readable reason when not allowed; "ok" otherwise.
    function checkBorrow(uint256 fundId) public view returns (bool allowed, string memory reason) {
        (bool published, bool compliant, uint64 publishedAt) = registry.getAttestation(fundId);
        if (!published) {
            return (false, "no published attestation");
        }
        if (!compliant) {
            return (false, "attestation failed policy checks");
        }
        if (maxAttestationAge != 0 && block.timestamp > uint256(publishedAt) + uint256(maxAttestationAge)) {
            return (false, "attestation too old");
        }
        return (true, "ok");
    }

    /// @notice Convenience boolean for UIs and other contracts.
    function isEligible(uint256 fundId) external view returns (bool) {
        (bool allowed, ) = checkBorrow(fundId);
        return allowed;
    }

    /// @notice Example gated entry point. Reverts with the reason when the fund is not eligible.
    /// @dev A real lending pool would continue with collateral checks, pricing and disbursement here.
    function borrow(uint256 fundId, uint256 amount) external returns (bool) {
        (bool allowed, string memory reason) = checkBorrow(fundId);
        require(allowed, reason);
        (, , uint64 publishedAt) = registry.getAttestation(fundId);
        emit BorrowApproved(fundId, msg.sender, amount, publishedAt);
        return true;
    }
}
