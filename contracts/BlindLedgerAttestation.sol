// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, euint64, ebool, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaMultiChainConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @title BlindLedgerAttestation
/// @notice Confidential solvency & risk-policy attestations for private funds, built with
///         Zama's FHEVM on BNB Smart Chain.
///
/// @dev The protocol proves three public policy rules over private numbers:
///      1. Solvency     : totalAssets >= totalLiabilities
///      2. Liquidity    : (cash + liquid) * 10_000 >= totalLiabilities * minLiquidityBps
///      3. Concentration: for every submitting custodian,
///                        custodianTotal * 10_000 <= totalAssets * maxConcentrationBps
///      and `overall = solvency AND liquidity AND concentration`.
///
///      Privacy model (see docs/PRIVACY_MODEL.md):
///      - A custodian can decrypt only the asset lines they submitted.
///      - The manager and the auditor can decrypt aggregates (asset-class buckets, total assets,
///        liquid assets, total liabilities) and the four policy bits, but never an individual
///        custodian's lines.
///      - Publishing reveals exactly one public bit: the overall verdict. `finalizePublish`
///        verifies the KMS signatures for that bit on-chain before storing it.
contract BlindLedgerAttestation is ZamaMultiChainConfig {
    // ---------------------------------------------------------------------
    // Constants
    // ---------------------------------------------------------------------

    /// @notice Number of asset buckets: 0 = Cash & stablecoins, 1 = Liquid securities, 2 = Other assets.
    uint8 public constant BUCKET_COUNT = 3;
    /// @notice Maximum number of custodians a fund can whitelist at the same time.
    uint8 public constant MAX_CUSTODIANS = 5;
    /// @notice Minimum number of custodians that must have submitted before an attestation.
    /// @dev Prevents a single custodian's numbers from being trivially inferred from aggregates.
    uint8 public constant MIN_SUBMITTED_CUSTODIANS = 2;
    /// @notice Basis-point denominator (100% = 10_000 bps).
    uint16 public constant BPS_DENOMINATOR = 10_000;

    // ---------------------------------------------------------------------
    // Types
    // ---------------------------------------------------------------------

    /// @dev Full on-chain state of a fund. Encrypted fields hold FHEVM ciphertext handles.
    struct Fund {
        address manager;
        address auditor;
        string name;
        uint16 minLiquidityBps;
        uint16 maxConcentrationBps;
        uint64 createdAt;
        uint64 attestedAt;
        uint64 publishedAt;
        bool attested;
        bool publishRequested;
        bool published;
        bool compliant;
        bool liabilitiesSet;
        uint8 custodianCount;
        uint8 submittedCount;
        address[] custodians;
        euint64[3] bucketTotals;
        euint64 totalAssets;
        euint64 liquidAssets;
        euint64 totalLiabilities;
        ebool solvencyOk;
        ebool liquidityOk;
        ebool concentrationOk;
        ebool overallOk;
    }

    /// @notice Plaintext, public view of a fund.
    struct FundView {
        address manager;
        address auditor;
        string name;
        uint16 minLiquidityBps;
        uint16 maxConcentrationBps;
        uint64 createdAt;
        uint64 attestedAt;
        uint64 publishedAt;
        bool attested;
        bool publishRequested;
        bool published;
        bool compliant;
        bool liabilitiesSet;
        uint8 custodianCount;
        uint8 submittedCount;
    }

    // ---------------------------------------------------------------------
    // Storage
    // ---------------------------------------------------------------------

    uint256 private _fundCount;
    mapping(uint256 => Fund) private _funds;

    /// @notice Whether `custodian` is currently whitelisted for `fundId`.
    mapping(uint256 => mapping(address => bool)) public isCustodian;
    /// @notice Whether `custodian` has submitted at least one encrypted asset line for `fundId`.
    mapping(uint256 => mapping(address => bool)) public custodianSubmitted;

    /// @dev Custodians ever added to a fund (used for the concentration loop without duplicates).
    mapping(uint256 => mapping(address => bool)) private _everCustodian;
    /// @dev fundId => custodian => bucket => encrypted line handle.
    mapping(uint256 => mapping(address => mapping(uint8 => euint64))) private _lines;
    /// @dev fundId => custodian => encrypted sum of that custodian's submitted buckets.
    mapping(uint256 => mapping(address => euint64)) private _custodianTotals;

    // ---------------------------------------------------------------------
    // Events (never carry plaintext amounts)
    // ---------------------------------------------------------------------

    event FundCreated(
        uint256 indexed fundId,
        address indexed manager,
        string name,
        uint16 minLiquidityBps,
        uint16 maxConcentrationBps
    );
    event CustodianUpdated(uint256 indexed fundId, address indexed custodian, bool allowed);
    event AuditorUpdated(uint256 indexed fundId, address indexed auditor);
    event AssetSubmitted(uint256 indexed fundId, address indexed custodian, uint8 indexed bucket);
    event LiabilitiesSet(uint256 indexed fundId);
    event Attested(uint256 indexed fundId, uint64 attestedAt);
    event PublishRequested(uint256 indexed fundId, bytes32 overallHandle);
    event AttestationPublished(uint256 indexed fundId, bool compliant, uint64 publishedAt);

    // ---------------------------------------------------------------------
    // Setup
    // ---------------------------------------------------------------------

    /// @notice Create a new fund attestation room. The caller becomes the manager.
    /// @param name Human-readable fund name (1-64 bytes).
    /// @param minLiquidityBps Minimum liquid-assets-to-liabilities ratio in bps (1..10_000).
    /// @param maxConcentrationBps Maximum share of total assets any single custodian may hold, in bps (1..10_000).
    function createFund(
        string calldata name,
        uint16 minLiquidityBps,
        uint16 maxConcentrationBps
    ) external returns (uint256 fundId) {
        uint256 nameLength = bytes(name).length;
        require(nameLength > 0 && nameLength <= 64, "Invalid name");
        require(minLiquidityBps > 0 && minLiquidityBps <= BPS_DENOMINATOR, "Invalid liquidity bps");
        require(maxConcentrationBps > 0 && maxConcentrationBps <= BPS_DENOMINATOR, "Invalid concentration bps");

        fundId = ++_fundCount;
        Fund storage f = _funds[fundId];
        f.manager = msg.sender;
        f.name = name;
        f.minLiquidityBps = minLiquidityBps;
        f.maxConcentrationBps = maxConcentrationBps;
        f.createdAt = uint64(block.timestamp);

        emit FundCreated(fundId, msg.sender, name, minLiquidityBps, maxConcentrationBps);
    }

    /// @notice Whitelist (or remove) a custodian. Only before the attestation is computed.
    /// @dev A custodian that already submitted data cannot be removed.
    function setCustodian(uint256 fundId, address custodian, bool allowed) external {
        Fund storage f = _funds[fundId];
        require(msg.sender == f.manager, "Only manager");
        require(!f.attested, "Already attested");
        require(custodian != address(0), "Zero custodian");
        require(custodian != f.manager, "Manager cannot be custodian");
        require(custodian != f.auditor, "Auditor cannot be custodian");

        if (allowed) {
            require(!isCustodian[fundId][custodian], "Already custodian");
            require(f.custodianCount < MAX_CUSTODIANS, "Too many custodians");
            isCustodian[fundId][custodian] = true;
            f.custodianCount += 1;
            if (!_everCustodian[fundId][custodian]) {
                _everCustodian[fundId][custodian] = true;
                f.custodians.push(custodian);
            }
        } else {
            require(isCustodian[fundId][custodian], "Not custodian");
            require(!custodianSubmitted[fundId][custodian], "Custodian already submitted");
            isCustodian[fundId][custodian] = false;
            f.custodianCount -= 1;
        }

        emit CustodianUpdated(fundId, custodian, allowed);
    }

    /// @notice Set (or clear with address(0)) the auditor. Only before the attestation is computed.
    /// @dev The auditor is frozen at attestation time. Past ACL grants cannot be revoked.
    function setAuditor(uint256 fundId, address auditor) external {
        Fund storage f = _funds[fundId];
        require(msg.sender == f.manager, "Only manager");
        require(!f.attested, "Already attested");
        if (auditor != address(0)) {
            require(auditor != f.manager, "Manager cannot be auditor");
            require(!isCustodian[fundId][auditor], "Custodian cannot be auditor");
        }
        f.auditor = auditor;
        emit AuditorUpdated(fundId, auditor);
    }

    // ---------------------------------------------------------------------
    // Encrypted inputs
    // ---------------------------------------------------------------------

    /// @notice Submit (or replace) an encrypted asset amount for one bucket.
    /// @param bucket 0 = Cash & stablecoins, 1 = Liquid securities, 2 = Other assets.
    /// @param inputAmount Encrypted amount, 6-decimal fixed point (1 unit = 0.000001).
    /// @param inputProof Zama input proof binding the ciphertext to this contract and sender.
    function submitAsset(
        uint256 fundId,
        uint8 bucket,
        externalEuint64 inputAmount,
        bytes calldata inputProof
    ) external {
        Fund storage f = _funds[fundId];
        require(isCustodian[fundId][msg.sender], "Only custodian");
        require(!f.attested, "Already attested");
        require(bucket < BUCKET_COUNT, "Invalid bucket");

        euint64 amount = FHE.fromExternal(inputAmount, inputProof);

        // Replace a previous submission for this bucket instead of double counting it.
        euint64 previous = _lines[fundId][msg.sender][bucket];
        if (FHE.isInitialized(previous)) {
            f.bucketTotals[bucket] = FHE.sub(f.bucketTotals[bucket], previous);
            _custodianTotals[fundId][msg.sender] = FHE.sub(_custodianTotals[fundId][msg.sender], previous);
        }

        f.bucketTotals[bucket] = FHE.add(f.bucketTotals[bucket], amount);
        _custodianTotals[fundId][msg.sender] = FHE.add(_custodianTotals[fundId][msg.sender], amount);
        _lines[fundId][msg.sender][bucket] = amount;

        FHE.allowThis(amount);
        FHE.allow(amount, msg.sender);
        FHE.allowThis(f.bucketTotals[bucket]);
        FHE.allowThis(_custodianTotals[fundId][msg.sender]);

        if (!custodianSubmitted[fundId][msg.sender]) {
            custodianSubmitted[fundId][msg.sender] = true;
            f.submittedCount += 1;
        }

        emit AssetSubmitted(fundId, msg.sender, bucket);
    }

    /// @notice Submit (or replace) the fund's total liabilities as an encrypted amount. Manager only.
    /// @param inputAmount Encrypted liabilities, 6-decimal fixed point.
    function setLiabilities(
        uint256 fundId,
        externalEuint64 inputAmount,
        bytes calldata inputProof
    ) external {
        Fund storage f = _funds[fundId];
        require(msg.sender == f.manager, "Only manager");
        require(!f.attested, "Already attested");

        euint64 amount = FHE.fromExternal(inputAmount, inputProof);
        f.totalLiabilities = amount;
        f.liabilitiesSet = true;

        FHE.allowThis(amount);
        FHE.allow(amount, msg.sender);

        emit LiabilitiesSet(fundId);
    }

    // ---------------------------------------------------------------------
    // Attestation
    // ---------------------------------------------------------------------

    /// @notice Compute the three policy checks and the overall check entirely under FHE.
    /// @dev Inputs are frozen afterwards. Grants ACL access on aggregates and checks to the
    ///      manager and (if set) the auditor. Individual custodian lines stay private.
    function attest(uint256 fundId) external {
        Fund storage f = _funds[fundId];
        require(msg.sender == f.manager, "Only manager");
        require(!f.attested, "Already attested");
        require(f.submittedCount >= MIN_SUBMITTED_CUSTODIANS, "Not enough submissions");
        require(f.liabilitiesSet, "Liabilities not set");

        euint64 totalAssets = FHE.add(FHE.add(f.bucketTotals[0], f.bucketTotals[1]), f.bucketTotals[2]);
        euint64 liquidAssets = FHE.add(f.bucketTotals[0], f.bucketTotals[1]);

        ebool solvencyOk = FHE.ge(totalAssets, f.totalLiabilities);
        ebool liquidityOk = FHE.ge(
            FHE.mul(liquidAssets, uint64(BPS_DENOMINATOR)),
            FHE.mul(f.totalLiabilities, uint64(f.minLiquidityBps))
        );
        ebool concentrationOk = _concentrationCheck(fundId, f, totalAssets);
        ebool overallOk = FHE.and(FHE.and(solvencyOk, liquidityOk), concentrationOk);

        f.totalAssets = totalAssets;
        f.liquidAssets = liquidAssets;
        f.solvencyOk = solvencyOk;
        f.liquidityOk = liquidityOk;
        f.concentrationOk = concentrationOk;
        f.overallOk = overallOk;
        f.attested = true;
        f.attestedAt = uint64(block.timestamp);

        // Aggregates and checks: contract + manager + auditor.
        for (uint8 b = 0; b < BUCKET_COUNT; b++) {
            if (FHE.isInitialized(f.bucketTotals[b])) {
                _grantAggregate(f, f.bucketTotals[b]);
            }
        }
        _grantAggregate(f, totalAssets);
        _grantAggregate(f, liquidAssets);
        _grantAggregate(f, f.totalLiabilities);
        _grantCheck(f, solvencyOk);
        _grantCheck(f, liquidityOk);
        _grantCheck(f, concentrationOk);
        _grantCheck(f, overallOk);

        emit Attested(fundId, f.attestedAt);
    }

    /// @dev For every custodian that submitted, check `custodianTotal * 10_000 <= totalAssets * maxConcentrationBps`.
    function _concentrationCheck(
        uint256 fundId,
        Fund storage f,
        euint64 totalAssets
    ) private returns (ebool concentrationOk) {
        uint256 custodiansLength = f.custodians.length;
        for (uint256 i = 0; i < custodiansLength; i++) {
            address custodian = f.custodians[i];
            if (!custodianSubmitted[fundId][custodian]) {
                continue;
            }
            euint64 custodianTotal = _custodianTotals[fundId][custodian];
            ebool withinCap = FHE.le(
                FHE.mul(custodianTotal, uint64(BPS_DENOMINATOR)),
                FHE.mul(totalAssets, uint64(f.maxConcentrationBps))
            );
            concentrationOk = FHE.isInitialized(concentrationOk)
                ? FHE.and(concentrationOk, withinCap)
                : withinCap;
        }
    }

    // ---------------------------------------------------------------------
    // Selective public disclosure (exactly one bit)
    // ---------------------------------------------------------------------

    /// @notice Mark the overall verdict as publicly decryptable. Manager only, once, after attest().
    /// @dev Off-chain clients fetch the cleartext + KMS proof from the Zama relayer and call
    ///      `finalizePublish` with them.
    function publish(uint256 fundId) external {
        Fund storage f = _funds[fundId];
        require(msg.sender == f.manager, "Only manager");
        require(f.attested, "Not attested");
        require(!f.publishRequested, "Publish already requested");

        f.publishRequested = true;
        FHE.makePubliclyDecryptable(f.overallOk);

        emit PublishRequested(fundId, FHE.toBytes32(f.overallOk));
    }

    /// @notice Verify the KMS signature for the overall verdict and store it publicly.
    /// @dev Permissionless: anyone holding the relayer's decryption proof can finalize.
    function finalizePublish(
        uint256 fundId,
        bool compliant,
        bytes calldata decryptionProof
    ) external {
        Fund storage f = _funds[fundId];
        require(f.publishRequested, "Publish not requested");
        require(!f.published, "Already published");

        bytes32[] memory handles = new bytes32[](1);
        handles[0] = FHE.toBytes32(f.overallOk);

        FHE.checkSignatures(handles, abi.encode(compliant), decryptionProof);

        f.compliant = compliant;
        f.published = true;
        f.publishedAt = uint64(block.timestamp);

        emit AttestationPublished(fundId, compliant, f.publishedAt);
    }

    // ---------------------------------------------------------------------
    // Views
    // ---------------------------------------------------------------------

    function getFundCount() external view returns (uint256) {
        return _fundCount;
    }

    function getFund(uint256 fundId) external view returns (FundView memory v) {
        Fund storage f = _funds[fundId];
        require(f.manager != address(0), "Unknown fund");
        v = FundView({
            manager: f.manager,
            auditor: f.auditor,
            name: f.name,
            minLiquidityBps: f.minLiquidityBps,
            maxConcentrationBps: f.maxConcentrationBps,
            createdAt: f.createdAt,
            attestedAt: f.attestedAt,
            publishedAt: f.publishedAt,
            attested: f.attested,
            publishRequested: f.publishRequested,
            published: f.published,
            compliant: f.compliant,
            liabilitiesSet: f.liabilitiesSet,
            custodianCount: f.custodianCount,
            submittedCount: f.submittedCount
        });
    }

    function getCustodians(uint256 fundId) external view returns (address[] memory) {
        return _funds[fundId].custodians;
    }

    /// @notice Encrypted asset lines submitted by `custodian` (handles only; decryptable by the custodian).
    function getCustodianLines(
        uint256 fundId,
        address custodian
    ) external view returns (euint64, euint64, euint64) {
        return (
            _lines[fundId][custodian][0],
            _lines[fundId][custodian][1],
            _lines[fundId][custodian][2]
        );
    }

    /// @notice Encrypted asset-class totals (decryptable by manager and auditor after attest()).
    function getBucketTotals(uint256 fundId) external view returns (euint64, euint64, euint64) {
        Fund storage f = _funds[fundId];
        return (f.bucketTotals[0], f.bucketTotals[1], f.bucketTotals[2]);
    }

    /// @notice Encrypted aggregate totals (decryptable by manager and auditor after attest()).
    function getTotals(
        uint256 fundId
    ) external view returns (euint64 totalAssets, euint64 liquidAssets, euint64 totalLiabilities) {
        Fund storage f = _funds[fundId];
        return (f.totalAssets, f.liquidAssets, f.totalLiabilities);
    }

    /// @notice Encrypted policy result bits (decryptable by manager and auditor after attest()).
    ///         overallOk becomes publicly decryptable after publish() and is stored by finalizePublish().
    function getChecks(uint256 fundId) external view returns (ebool, ebool, ebool, ebool) {
        Fund storage f = _funds[fundId];
        return (f.solvencyOk, f.liquidityOk, f.concentrationOk, f.overallOk);
    }

    /// @notice Public, KMS-verified attestation result. Safe for other contracts to consume.
    function getAttestation(
        uint256 fundId
    ) external view returns (bool published, bool compliant, uint64 publishedAt) {
        Fund storage f = _funds[fundId];
        return (f.published, f.compliant, f.publishedAt);
    }

    /// @notice True when the fund published an attestation and all three policy checks passed.
    function isCompliant(uint256 fundId) external view returns (bool) {
        Fund storage f = _funds[fundId];
        return f.published && f.compliant;
    }

    // ---------------------------------------------------------------------
    // Internal ACL helpers
    // ---------------------------------------------------------------------

    /// @dev Persistent access on an aggregate value: contract, manager, and auditor (if set).
    function _grantAggregate(Fund storage f, euint64 value) private {
        FHE.allowThis(value);
        FHE.allow(value, f.manager);
        if (f.auditor != address(0)) {
            FHE.allow(value, f.auditor);
        }
    }

    /// @dev Persistent access on a result bit: contract, manager, and auditor (if set).
    function _grantCheck(Fund storage f, ebool value) private {
        FHE.allowThis(value);
        FHE.allow(value, f.manager);
        if (f.auditor != address(0)) {
            FHE.allow(value, f.auditor);
        }
    }
}
