// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {MessageHashUtils} from "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";

interface IAvaShieldCertificate {
    function mintPolicyCertificate(
        address _recipient,
        uint256 _policyId,
        string calldata _city,
        string calldata _hazardType,
        uint256 _threshold,
        uint256 _coverageWei,
        uint256 _issuedAt,
        uint256 _expiresAt
    ) external returns (uint256 tokenId);

    function mintClaimReceipt(
        address _recipient,
        uint256 _policyId,
        string calldata _city,
        string calldata _hazardType,
        uint256 _threshold,
        uint256 _payoutWei,
        uint256 _observedValue,
        uint256 _claimedAt,
        bytes32 _attestationHash,
        bool _isSimulated
    ) external returns (uint256 tokenId);
}

/**
 * @title AvaShieldV2
 * @notice OpenZeppelin-hardened Parametric Climate Micro-Insurance Pool on Avalanche Fuji.
 * @dev Features:
 *      - OpenZeppelin AccessControl (DEFAULT_ADMIN_ROLE, ORACLE_ROLE, PAUSER_ROLE), Pausable, ReentrancyGuard, ECDSA
 *      - Actuarial tiered coverage calculation (4.0x strictly for severe tail triggers, 2.5x for moderate triggers)
 *      - Pool utilization & single-policy exposure limits to preserve solvency across correlated events
 *      - Strict policy-owner-only claiming (msg.sender == policy.holder), expiration enforcement, and replay protection
 *      - Automated Soulbound ERC-721 Policy & Claim Receipt issuance
 */
contract AvaShieldV2 is AccessControl, Pausable, ReentrancyGuard {
    using ECDSA for bytes32;
    using MessageHashUtils for bytes32;

    bytes32 public constant ORACLE_ROLE = keccak256("ORACLE_ROLE");
    bytes32 public constant PAUSER_ROLE = keccak256("PAUSER_ROLE");

    uint256 public constant BPS_DENOMINATOR = 10_000;
    uint256 public constant TAIL_MULTIPLIER_BPS = 40_000;     // 4.0x for severe tail-risk triggers
    uint256 public constant MODERATE_MULTIPLIER_BPS = 25_000; // 2.5x for moderate risk triggers

    uint256 public constant MIN_HEAT_THRESHOLD = 35;
    uint256 public constant TAIL_HEAT_THRESHOLD = 40;
    uint256 public constant MIN_RAIN_THRESHOLD = 30;
    uint256 public constant TAIL_RAIN_THRESHOLD = 50;

    uint256 public constant MIN_PREMIUM = 0.005 ether;
    uint256 public constant MAX_PREMIUM = 10 ether;
    uint256 public constant MIN_DURATION = 1 days;
    uint256 public constant MAX_DURATION = 90 days;
    uint256 public constant MAX_ATTESTATION_AGE = 1 hours;

    enum PolicyStatus {
        Active,
        Claimed,
        Expired
    }

    struct Policy {
        uint256 id;
        address holder;
        string city;
        string hazardType;
        uint256 threshold;
        uint256 premium;
        uint256 payoutAmount;
        uint256 createdAt;
        uint256 expiresAt;
        uint256 policyNftId;
        uint256 claimNftId;
        PolicyStatus status;
        bool active;
        bool claimed;
        bool expired;
    }

    address public oracleSigner;
    IAvaShieldCertificate public certificateContract;

    uint256 public maxSinglePolicyBps = 8_000;     // Max 80% of post-premium pool on a single policy
    uint256 public maxPoolUtilizationBps = 9_000;  // Max 90% of pool reserved across all active policies

    uint256 private _nextPolicyId = 1;
    uint256 public totalActivePolicies;
    uint256 public totalReservedLiability;
    uint256 public totalPremiumsCollected;
    uint256 public totalPayoutsDisbursed;

    mapping(uint256 => Policy) public policies;
    mapping(address => uint256[]) private _userPolicyIds;
    mapping(bytes32 => bool) public usedAttestations;

    event PoolFunded(address indexed funder, uint256 amount, uint256 newBalance);
    event ExcessLiquidityWithdrawn(address indexed to, uint256 amount, uint256 remainingBalance);
    event OracleSignerUpdated(address indexed previousSigner, address indexed newSigner);
    event CertificateContractUpdated(address indexed previousCert, address indexed newCert);
    event RiskCapsUpdated(uint256 maxSinglePolicyBps, uint256 maxPoolUtilizationBps);
    event PolicyPurchased(
        uint256 indexed policyId,
        address indexed holder,
        string city,
        string hazardType,
        uint256 threshold,
        uint256 premium,
        uint256 coverageAmount,
        uint256 createdAt,
        uint256 expiresAt,
        uint256 policyNftId
    );
    event OracleObservationRecorded(
        uint256 indexed policyId,
        address indexed oracleSigner,
        uint256 observedValue,
        uint256 observedTimestamp,
        bytes32 dataSourceHash,
        bytes32 attestationDigest,
        bool isSimulated
    );
    event ClaimSubmitted(
        uint256 indexed policyId,
        address indexed claimant,
        uint256 observedValue,
        bytes32 attestationDigest
    );
    event PayoutExecuted(
        uint256 indexed policyId,
        address indexed holder,
        uint256 observedValue,
        uint256 payoutAmount,
        uint256 observedTimestamp,
        bytes32 attestationHash,
        uint256 claimNftId,
        bool isSimulated
    );
    event ClaimReceiptMintFailed(uint256 indexed policyId, address indexed holder);
    event PolicyExpired(
        uint256 indexed policyId,
        address indexed holder,
        uint256 releasedLiability
    );

    error ZeroAddress();
    error InvalidDuration();
    error InvalidAmount();
    error InvalidParameters();
    error ThresholdBelowActuarialFloor();
    error MaxSinglePolicyExposureExceeded();
    error MaxPoolUtilizationExceeded();
    error InsufficientFreeLiquidity();
    error PolicyDoesNotExist();
    error NotPolicyOwner();
    error PolicyNotActive();
    error PolicyHasExpired();
    error PolicyNotYetExpired();
    error ThresholdNotBreached();
    error OracleNotConfigured();
    error ObservationOutsideWindow();
    error ObservationFromFuture();
    error AttestationExpired();
    error AttestationAlreadyUsed();
    error InvalidOracleSignature();
    error PayoutTransferFailed();

    constructor(address _oracleSigner, address _certificateContract) {
        if (_oracleSigner == address(0) || _certificateContract == address(0)) {
            revert ZeroAddress();
        }
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(PAUSER_ROLE, msg.sender);
        _grantRole(ORACLE_ROLE, _oracleSigner);

        oracleSigner = _oracleSigner;
        certificateContract = IAvaShieldCertificate(_certificateContract);

        emit OracleSignerUpdated(address(0), _oracleSigner);
        emit CertificateContractUpdated(address(0), _certificateContract);
    }

    function pause() external onlyRole(PAUSER_ROLE) {
        _pause();
    }

    function unpause() external onlyRole(DEFAULT_ADMIN_ROLE) {
        _unpause();
    }

    function setOracleSigner(address _newSigner) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (_newSigner == address(0)) revert ZeroAddress();
        address prev = oracleSigner;
        if (prev != address(0)) {
            _revokeRole(ORACLE_ROLE, prev);
        }
        oracleSigner = _newSigner;
        _grantRole(ORACLE_ROLE, _newSigner);
        emit OracleSignerUpdated(prev, _newSigner);
    }

    function setCertificateContract(address _newCert) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (_newCert == address(0)) revert ZeroAddress();
        address prev = address(certificateContract);
        certificateContract = IAvaShieldCertificate(_newCert);
        emit CertificateContractUpdated(prev, _newCert);
    }

    function setRiskCaps(
        uint256 _maxSinglePolicyBps,
        uint256 _maxPoolUtilizationBps
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (
            _maxSinglePolicyBps == 0 ||
            _maxSinglePolicyBps > BPS_DENOMINATOR ||
            _maxPoolUtilizationBps == 0 ||
            _maxPoolUtilizationBps > BPS_DENOMINATOR
        ) {
            revert InvalidParameters();
        }
        maxSinglePolicyBps = _maxSinglePolicyBps;
        maxPoolUtilizationBps = _maxPoolUtilizationBps;
        emit RiskCapsUpdated(_maxSinglePolicyBps, _maxPoolUtilizationBps);
    }

    function fundPool() external payable {
        if (msg.value == 0) revert InvalidAmount();
        emit PoolFunded(msg.sender, msg.value, address(this).balance);
    }

    receive() external payable {
        if (msg.value > 0) {
            emit PoolFunded(msg.sender, msg.value, address(this).balance);
        }
    }

    function withdrawExcessLiquidity(
        address payable _to,
        uint256 _amount
    ) external onlyRole(DEFAULT_ADMIN_ROLE) nonReentrant {
        if (_to == address(0)) revert ZeroAddress();
        if (_amount == 0) revert InvalidAmount();
        uint256 freeLiquidity = address(this).balance - totalReservedLiability;
        if (_amount > freeLiquidity) revert InsufficientFreeLiquidity();

        (bool sent, ) = _to.call{value: _amount}("");
        if (!sent) revert PayoutTransferFailed();
        emit ExcessLiquidityWithdrawn(_to, _amount, address(this).balance);
    }

    /**
     * @notice Actuarial coverage formula preventing adverse selection.
     * @dev Severe tail thresholds (>= 40C heat or >= 50mm rain) qualify for 4.0x;
     *      moderate thresholds (35-39C heat or 30-49mm rain) receive 2.5x.
     */
    function calculateCoverage(
        string memory _hazardType,
        uint256 _threshold,
        uint256 _premium
    ) public pure returns (uint256 coverageAmount, uint256 multiplierBps) {
        if (_isRainHazard(_hazardType)) {
            if (_threshold < MIN_RAIN_THRESHOLD) revert ThresholdBelowActuarialFloor();
            multiplierBps = _threshold >= TAIL_RAIN_THRESHOLD
                ? TAIL_MULTIPLIER_BPS
                : MODERATE_MULTIPLIER_BPS;
        } else {
            if (_threshold < MIN_HEAT_THRESHOLD) revert ThresholdBelowActuarialFloor();
            multiplierBps = _threshold >= TAIL_HEAT_THRESHOLD
                ? TAIL_MULTIPLIER_BPS
                : MODERATE_MULTIPLIER_BPS;
        }
        coverageAmount = (_premium * multiplierBps) / BPS_DENOMINATOR;
    }

    /**
     * @notice Purchase a parametric micro-insurance policy with actuarial risk caps and Policy NFT minting.
     */
    function buyPolicy(
        string calldata _city,
        string calldata _hazardType,
        uint256 _threshold,
        uint256 _durationSeconds
    ) external payable nonReentrant whenNotPaused returns (uint256 policyId) {
        if (msg.value < MIN_PREMIUM || msg.value > MAX_PREMIUM) revert InvalidAmount();
        if (
            !_isSafeText(_city, 64) ||
            !_isSafeText(_hazardType, 48) ||
            _threshold == 0
        ) {
            revert InvalidParameters();
        }
        if (_durationSeconds < MIN_DURATION || _durationSeconds > MAX_DURATION) {
            revert InvalidDuration();
        }

        (uint256 coverageAmount, ) = calculateCoverage(_hazardType, _threshold, msg.value);

        uint256 poolBal = address(this).balance; // already includes msg.value
        if (poolBal < totalReservedLiability + coverageAmount) {
            revert InsufficientFreeLiquidity();
        }
        if (coverageAmount * BPS_DENOMINATOR > poolBal * maxSinglePolicyBps) {
            revert MaxSinglePolicyExposureExceeded();
        }
        if ((totalReservedLiability + coverageAmount) * BPS_DENOMINATOR > poolBal * maxPoolUtilizationBps) {
            revert MaxPoolUtilizationExceeded();
        }

        policyId = _nextPolicyId++;
        uint256 expiresAt = block.timestamp + _durationSeconds;

        totalReservedLiability += coverageAmount;
        totalActivePolicies += 1;
        totalPremiumsCollected += msg.value;

        uint256 nftId = certificateContract.mintPolicyCertificate(
            msg.sender,
            policyId,
            _city,
            _hazardType,
            _threshold,
            coverageAmount,
            block.timestamp,
            expiresAt
        );

        policies[policyId] = Policy({
            id: policyId,
            holder: msg.sender,
            city: _city,
            hazardType: _hazardType,
            threshold: _threshold,
            premium: msg.value,
            payoutAmount: coverageAmount,
            createdAt: block.timestamp,
            expiresAt: expiresAt,
            policyNftId: nftId,
            claimNftId: 0,
            status: PolicyStatus.Active,
            active: true,
            claimed: false,
            expired: false
        });

        _userPolicyIds[msg.sender].push(policyId);

        emit PolicyPurchased(
            policyId,
            msg.sender,
            _city,
            _hazardType,
            _threshold,
            msg.value,
            coverageAmount,
            block.timestamp,
            expiresAt,
            nftId
        );
    }

    /**
     * @notice Claim an eligible active policy owned by `msg.sender` using an ORACLE_ROLE attestation.
     */
    function claimWithAttestation(
        uint256 _policyId,
        uint256 _observedValue,
        uint256 _observedTimestamp,
        bytes32 _dataSourceHash,
        bool _isSimulated,
        bytes calldata _signature
    ) external nonReentrant whenNotPaused {
        Policy storage policy = policies[_policyId];
        if (policy.id == 0) revert PolicyDoesNotExist();
        if (msg.sender != policy.holder) revert NotPolicyOwner();
        if (policy.status != PolicyStatus.Active || !policy.active || policy.claimed || policy.expired) {
            revert PolicyNotActive();
        }
        if (block.timestamp > policy.expiresAt) revert PolicyHasExpired();
        if (_observedTimestamp < policy.createdAt || _observedTimestamp > policy.expiresAt) {
            revert ObservationOutsideWindow();
        }
        if (_observedTimestamp > block.timestamp + 5 minutes) {
            revert ObservationFromFuture();
        }
        if (
            block.timestamp > _observedTimestamp &&
            block.timestamp - _observedTimestamp > MAX_ATTESTATION_AGE
        ) {
            revert AttestationExpired();
        }
        if (_observedValue < policy.threshold) revert ThresholdNotBreached();
        if (oracleSigner == address(0)) revert OracleNotConfigured();

        bytes32 ethSignedHash = computeAttestationDigest(
            _policyId,
            policy.holder,
            policy.city,
            policy.hazardType,
            _observedValue,
            _observedTimestamp,
            _dataSourceHash,
            _isSimulated
        );

        if (usedAttestations[ethSignedHash]) revert AttestationAlreadyUsed();

        address recovered = ethSignedHash.recover(_signature);
        if (!hasRole(ORACLE_ROLE, recovered)) {
            revert InvalidOracleSignature();
        }

        uint256 payoutAmount = policy.payoutAmount;
        if (address(this).balance < payoutAmount) revert InsufficientFreeLiquidity();

        emit ClaimSubmitted(_policyId, msg.sender, _observedValue, ethSignedHash);
        emit OracleObservationRecorded(
            _policyId,
            recovered,
            _observedValue,
            _observedTimestamp,
            _dataSourceHash,
            ethSignedHash,
            _isSimulated
        );

        // Effects before external interactions
        usedAttestations[ethSignedHash] = true;
        policy.status = PolicyStatus.Claimed;
        policy.active = false;
        policy.claimed = true;
        totalActivePolicies -= 1;
        totalReservedLiability -= payoutAmount;
        totalPayoutsDisbursed += payoutAmount;

        // Execute AVAX payout first so NFT receiver callbacks cannot block core settlement
        (bool sent, ) = payable(policy.holder).call{value: payoutAmount}("");
        if (!sent) revert PayoutTransferFailed();

        uint256 receiptId = 0;
        try certificateContract.mintClaimReceipt(
            policy.holder,
            _policyId,
            policy.city,
            policy.hazardType,
            policy.threshold,
            payoutAmount,
            _observedValue,
            block.timestamp,
            ethSignedHash,
            _isSimulated
        ) returns (uint256 mintedReceiptId) {
            receiptId = mintedReceiptId;
            policy.claimNftId = receiptId;
        } catch {
            emit ClaimReceiptMintFailed(_policyId, policy.holder);
        }

        emit PayoutExecuted(
            _policyId,
            policy.holder,
            _observedValue,
            payoutAmount,
            _observedTimestamp,
            ethSignedHash,
            receiptId,
            _isSimulated
        );
    }

    /**
     * @notice Marks an expired policy as Expired and releases its reserved liability back to the pool.
     */
    function expirePolicy(uint256 _policyId) external nonReentrant {
        Policy storage policy = policies[_policyId];
        if (policy.id == 0) revert PolicyDoesNotExist();
        if (policy.status != PolicyStatus.Active || !policy.active || policy.claimed || policy.expired) {
            revert PolicyNotActive();
        }
        if (block.timestamp <= policy.expiresAt) revert PolicyNotYetExpired();

        policy.status = PolicyStatus.Expired;
        policy.active = false;
        policy.expired = true;
        totalActivePolicies -= 1;
        totalReservedLiability -= policy.payoutAmount;

        emit PolicyExpired(_policyId, policy.holder, policy.payoutAmount);
    }

    function computeAttestationDigest(
        uint256 _policyId,
        address _holder,
        string memory _city,
        string memory _hazardType,
        uint256 _observedValue,
        uint256 _observedTimestamp,
        bytes32 _dataSourceHash,
        bool _isSimulated
    ) public view returns (bytes32) {
        bytes32 messageHash = keccak256(
            abi.encodePacked(
                block.chainid,
                address(this),
                _policyId,
                _holder,
                _city,
                _hazardType,
                _observedValue,
                _observedTimestamp,
                _dataSourceHash,
                _isSimulated
            )
        );
        return messageHash.toEthSignedMessageHash();
    }

    function getPoolBalance() external view returns (uint256) {
        return address(this).balance;
    }

    function getPoolStats()
        external
        view
        returns (
            uint256 poolBalance,
            uint256 reservedLiability,
            uint256 freeLiquidity,
            uint256 activePolicies,
            uint256 payoutsDisbursed,
            bool isPaused
        )
    {
        poolBalance = address(this).balance;
        reservedLiability = totalReservedLiability;
        freeLiquidity = poolBalance > reservedLiability ? poolBalance - reservedLiability : 0;
        activePolicies = totalActivePolicies;
        payoutsDisbursed = totalPayoutsDisbursed;
        isPaused = paused();
    }

    function getPolicyStatus(uint256 _policyId) external view returns (uint8) {
        Policy storage policy = policies[_policyId];
        if (policy.id == 0) revert PolicyDoesNotExist();
        if (policy.status == PolicyStatus.Active && block.timestamp > policy.expiresAt) {
            return uint8(PolicyStatus.Expired);
        }
        return uint8(policy.status);
    }

    function getUserPolicies(address _user) external view returns (Policy[] memory) {
        uint256[] memory ids = _userPolicyIds[_user];
        Policy[] memory result = new Policy[](ids.length);
        for (uint256 i = 0; i < ids.length; i++) {
            result[i] = policies[ids[i]];
        }
        return result;
    }

    function _isSafeText(string memory _str, uint256 _maxLen) private pure returns (bool) {
        bytes memory b = bytes(_str);
        if (b.length == 0 || b.length > _maxLen) return false;
        for (uint256 i = 0; i < b.length; i++) {
            uint8 ch = uint8(b[i]);
            if (ch < 0x20 || ch == 0x7f) return false;
            if (ch == 0x22 || ch == 0x5c || ch == 0x3c || ch == 0x3e || ch == 0x26) {
                return false;
            }
        }
        return true;
    }

    function _isRainHazard(string memory _hazardType) private pure returns (bool) {
        bytes memory b = bytes(_hazardType);
        if (b.length < 4) return false;
        for (uint256 i = 0; i <= b.length - 4; i++) {
            if (
                (b[i] == "r" || b[i] == "R") &&
                (b[i + 1] == "a" || b[i + 1] == "A") &&
                (b[i + 2] == "i" || b[i + 2] == "I") &&
                (b[i + 3] == "n" || b[i + 3] == "N")
            ) {
                return true;
            }
        }
        return false;
    }
}
