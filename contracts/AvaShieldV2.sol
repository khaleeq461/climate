// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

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
 * @notice Security-hardened parametric climate micro-insurance pool with:
 *         - ECDSA oracle attestation verification
 *         - Attestation replay protection
 *         - Reserved solvency accounting (4x payout backing across all active policies)
 *         - Policy expiration & liquidity release
 *         - ReentrancyGuard & Emergency Pausable controls
 *         - Automated ERC-721 Policy & Claim Receipt certificate issuance
 */
contract AvaShieldV2 {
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
        bool active;
        bool claimed;
        bool expired;
    }

    uint256 public constant COVERAGE_MULTIPLIER = 4;
    uint256 public constant MIN_DURATION = 1 days;
    uint256 public constant MAX_DURATION = 90 days;
    uint256 public constant MAX_ATTESTATION_AGE = 1 hours;
    uint256 private constant _SECP256K1N_HALF =
        0x7FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF5D576E7357A4501DDFE92F46681B20A0;

    address public owner;
    address public oracleSigner;
    IAvaShieldCertificate public certificateContract;

    bool public paused;
    uint256 private _lock = 1;
    uint256 private _nextPolicyId = 1;

    uint256 public totalActivePolicies;
    uint256 public totalReservedLiability;
    uint256 public totalPayoutsDisbursed;

    mapping(uint256 => Policy) public policies;
    mapping(address => uint256[]) private _userPolicyIds;
    mapping(bytes32 => bool) public usedAttestations;

    event PoolFunded(address indexed funder, uint256 amount, uint256 newBalance);
    event ExcessLiquidityWithdrawn(address indexed to, uint256 amount, uint256 remainingBalance);
    event OracleSignerUpdated(address indexed previousSigner, address indexed newSigner);
    event CertificateContractUpdated(address indexed previousCert, address indexed newCert);
    event EmergencyPaused(address indexed account);
    event EmergencyUnpaused(address indexed account);
    event PolicyCreated(
        uint256 indexed policyId,
        address indexed holder,
        string city,
        string hazardType,
        uint256 threshold,
        uint256 premium,
        uint256 payoutAmount,
        uint256 expiresAt,
        uint256 policyNftId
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
    event PolicyExpired(
        uint256 indexed policyId,
        address indexed holder,
        uint256 releasedLiability
    );

    error NotOwner();
    error ContractPaused();
    error ReentrancyBlocked();
    error ZeroAddress();
    error InvalidDuration();
    error InvalidAmount();
    error InvalidParameters();
    error InsufficientFreeLiquidity();
    error PolicyDoesNotExist();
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

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    modifier whenNotPaused() {
        if (paused) revert ContractPaused();
        _;
    }

    modifier nonReentrant() {
        if (_lock != 1) revert ReentrancyBlocked();
        _lock = 2;
        _;
        _lock = 1;
    }

    constructor(address _oracleSigner, address _certificateContract) {
        if (_oracleSigner == address(0) || _certificateContract == address(0)) {
            revert ZeroAddress();
        }
        owner = msg.sender;
        oracleSigner = _oracleSigner;
        certificateContract = IAvaShieldCertificate(_certificateContract);
        emit OracleSignerUpdated(address(0), _oracleSigner);
        emit CertificateContractUpdated(address(0), _certificateContract);
    }

    function pause() external onlyOwner {
        paused = true;
        emit EmergencyPaused(msg.sender);
    }

    function unpause() external onlyOwner {
        paused = false;
        emit EmergencyUnpaused(msg.sender);
    }

    function setOracleSigner(address _newSigner) external onlyOwner {
        if (_newSigner == address(0)) revert ZeroAddress();
        address prev = oracleSigner;
        oracleSigner = _newSigner;
        emit OracleSignerUpdated(prev, _newSigner);
    }

    function setCertificateContract(address _newCert) external onlyOwner {
        if (_newCert == address(0)) revert ZeroAddress();
        address prev = address(certificateContract);
        certificateContract = IAvaShieldCertificate(_newCert);
        emit CertificateContractUpdated(prev, _newCert);
    }

    function transferOwnership(address _newOwner) external onlyOwner {
        if (_newOwner == address(0)) revert ZeroAddress();
        owner = _newOwner;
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

    /**
     * @notice Allows owner to withdraw ONLY unreserved excess liquidity so active policies remain 100% backed.
     */
    function withdrawExcessLiquidity(
        address payable _to,
        uint256 _amount
    ) external onlyOwner nonReentrant {
        if (_to == address(0)) revert ZeroAddress();
        if (_amount == 0) revert InvalidAmount();
        uint256 freeLiquidity = address(this).balance - totalReservedLiability;
        if (_amount > freeLiquidity) revert InsufficientFreeLiquidity();

        (bool sent, ) = _to.call{value: _amount}("");
        if (!sent) revert PayoutTransferFailed();
        emit ExcessLiquidityWithdrawn(_to, _amount, address(this).balance);
    }

    /**
     * @notice Purchase a parametric micro-insurance policy with on-chain 4x solvency reservation and Policy NFT.
     */
    function buyPolicy(
        string calldata _city,
        string calldata _hazardType,
        uint256 _threshold,
        uint256 _durationSeconds
    ) external payable nonReentrant whenNotPaused returns (uint256 policyId) {
        if (msg.value == 0) revert InvalidAmount();
        if (bytes(_city).length == 0 || bytes(_hazardType).length == 0 || _threshold == 0) {
            revert InvalidParameters();
        }
        if (_durationSeconds < MIN_DURATION || _durationSeconds > MAX_DURATION) {
            revert InvalidDuration();
        }

        uint256 payoutAmount = msg.value * COVERAGE_MULTIPLIER;
        // address(this).balance already includes msg.value
        if (address(this).balance < totalReservedLiability + payoutAmount) {
            revert InsufficientFreeLiquidity();
        }

        policyId = _nextPolicyId++;
        uint256 expiresAt = block.timestamp + _durationSeconds;

        totalReservedLiability += payoutAmount;
        totalActivePolicies += 1;

        uint256 nftId = certificateContract.mintPolicyCertificate(
            msg.sender,
            policyId,
            _city,
            _hazardType,
            _threshold,
            payoutAmount,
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
            payoutAmount: payoutAmount,
            createdAt: block.timestamp,
            expiresAt: expiresAt,
            policyNftId: nftId,
            claimNftId: 0,
            active: true,
            claimed: false,
            expired: false
        });

        _userPolicyIds[msg.sender].push(policyId);

        emit PolicyCreated(
            policyId,
            msg.sender,
            _city,
            _hazardType,
            _threshold,
            msg.value,
            payoutAmount,
            expiresAt,
            nftId
        );
    }

    /**
     * @notice Settle an eligible active policy using a cryptographic EIP-191 attestation from `oracleSigner`.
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
        if (!policy.active || policy.claimed || policy.expired) revert PolicyNotActive();
        if (block.timestamp > policy.expiresAt) revert PolicyHasExpired();
        if (_observedTimestamp < policy.createdAt || _observedTimestamp > policy.expiresAt) {
            revert ObservationOutsideWindow();
        }
        if (_observedTimestamp > block.timestamp + 5 minutes) {
            revert ObservationFromFuture();
        }
        if (block.timestamp > _observedTimestamp && block.timestamp - _observedTimestamp > MAX_ATTESTATION_AGE) {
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
        if (_recoverSigner(ethSignedHash, _signature) != oracleSigner) {
            revert InvalidOracleSignature();
        }

        uint256 payoutAmount = policy.payoutAmount;
        if (address(this).balance < payoutAmount) revert InsufficientFreeLiquidity();

        // Effects before external calls
        usedAttestations[ethSignedHash] = true;
        policy.active = false;
        policy.claimed = true;
        totalActivePolicies -= 1;
        totalReservedLiability -= payoutAmount;
        totalPayoutsDisbursed += payoutAmount;

        uint256 receiptId = certificateContract.mintClaimReceipt(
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
        );
        policy.claimNftId = receiptId;

        (bool sent, ) = payable(policy.holder).call{value: payoutAmount}("");
        if (!sent) revert PayoutTransferFailed();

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
     * @notice Releases reserved liability for an expired, unclaimed policy.
     */
    function expirePolicy(uint256 _policyId) external nonReentrant {
        Policy storage policy = policies[_policyId];
        if (policy.id == 0) revert PolicyDoesNotExist();
        if (!policy.active || policy.claimed || policy.expired) revert PolicyNotActive();
        if (block.timestamp <= policy.expiresAt) revert PolicyNotYetExpired();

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
        return keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", messageHash));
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
        isPaused = paused;
    }

    function getUserPolicies(address _user) external view returns (Policy[] memory) {
        uint256[] memory ids = _userPolicyIds[_user];
        Policy[] memory result = new Policy[](ids.length);
        for (uint256 i = 0; i < ids.length; i++) {
            result[i] = policies[ids[i]];
        }
        return result;
    }

    function _recoverSigner(
        bytes32 _ethSignedHash,
        bytes memory _signature
    ) private pure returns (address) {
        if (_signature.length != 65) return address(0);
        bytes32 r;
        bytes32 s;
        uint8 v;
        assembly {
            r := mload(add(_signature, 32))
            s := mload(add(_signature, 64))
            v := byte(0, mload(add(_signature, 96)))
        }
        if (v < 27) v += 27;
        if (v != 27 && v != 28) return address(0);
        if (uint256(s) > _SECP256K1N_HALF) return address(0);
        return ecrecover(_ethSignedHash, v, r, s);
    }
}
