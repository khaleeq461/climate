// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title AvaShield (LEGACY V1 ARCHIVE — DO NOT USE IN PRODUCTION)
 * @custom:deprecated Superseded by AvaShieldV2.sol and AvaShieldCertificate.sol.
 * @dev Preserved only for historical reference. Lacks oracle authentication,
 *      reentrancy guards, solvency reserves, and expiration controls.
 */
contract AvaShield {
    struct Policy {
        uint256 id;
        address holder;
        string city;
        string hazardType;
        uint256 threshold;
        uint256 premium;
        uint256 payoutAmount;
        bool active;
        bool claimed;
    }

    uint256 private _nextPolicyId = 1;
    uint256 public totalActivePolicies;

    mapping(uint256 => Policy) public policies;
    mapping(address => uint256[]) private _userPolicyIds;

    event PoolFunded(address indexed funder, uint256 amount, uint256 newBalance);
    event PolicyCreated(
        uint256 indexed policyId,
        address indexed holder,
        string city,
        string hazardType,
        uint256 threshold,
        uint256 premium,
        uint256 payoutAmount
    );
    event PayoutExecuted(
        uint256 indexed policyId,
        address indexed holder,
        uint256 observedValue,
        uint256 payoutAmount
    );

    /**
     * @notice Fund the parametric insurance risk pool.
     */
    function fundPool() external payable {
        require(msg.value > 0, "Must send AVAX to fund pool");
        emit PoolFunded(msg.sender, msg.value, address(this).balance);
    }

    /**
     * @notice Accept direct AVAX transfers into the risk pool.
     */
    receive() external payable {
        if (msg.value > 0) {
            emit PoolFunded(msg.sender, msg.value, address(this).balance);
        }
    }

    /**
     * @notice Purchase a new parametric climate micro-insurance policy.
     * @param _city Target city in Pakistan (e.g., "Swabi/Topi", "Lahore", "Multan", "Sukkur", "Karachi").
     * @param _hazardType Hazard type (e.g., "Extreme Heat (C)", "Heavy Rainfall (mm)").
     * @param _threshold Parametric trigger threshold (e.g., 40 for 40C, 50 for 50mm).
     */
    function buyPolicy(
        string calldata _city,
        string calldata _hazardType,
        uint256 _threshold
    ) external payable returns (uint256 policyId) {
        require(msg.value > 0, "Premium must be greater than zero");
        require(bytes(_city).length > 0, "City is required");
        require(bytes(_hazardType).length > 0, "Hazard type is required");
        require(_threshold > 0, "Threshold must be greater than zero");

        uint256 payoutAmount = msg.value * 4;
        require(
            address(this).balance >= payoutAmount,
            "Insufficient risk pool liquidity for 4x coverage"
        );

        policyId = _nextPolicyId++;
        policies[policyId] = Policy({
            id: policyId,
            holder: msg.sender,
            city: _city,
            hazardType: _hazardType,
            threshold: _threshold,
            premium: msg.value,
            payoutAmount: payoutAmount,
            active: true,
            claimed: false
        });

        _userPolicyIds[msg.sender].push(policyId);
        totalActivePolicies += 1;

        emit PolicyCreated(
            policyId,
            msg.sender,
            _city,
            _hazardType,
            _threshold,
            msg.value,
            payoutAmount
        );
    }

    /**
     * @notice Trigger an instant parametric payout when observed weather breaches the threshold.
     * @param _policyId Policy ID to settle.
     * @param _observedValue Observed temperature or precipitation reading.
     */
    function triggerPayout(uint256 _policyId, uint256 _observedValue) external {
        Policy storage policy = policies[_policyId];
        require(policy.id != 0, "Policy does not exist");
        require(policy.active && !policy.claimed, "Policy is not active");
        require(_observedValue >= policy.threshold, "Observed value did not breach threshold");
        require(
            address(this).balance >= policy.payoutAmount,
            "Insufficient risk pool balance"
        );

        policy.active = false;
        policy.claimed = true;
        if (totalActivePolicies > 0) {
            totalActivePolicies -= 1;
        }

        (bool sent, ) = payable(policy.holder).call{value: policy.payoutAmount}("");
        require(sent, "AVAX payout transfer failed");

        emit PayoutExecuted(_policyId, policy.holder, _observedValue, policy.payoutAmount);
    }

    /**
     * @notice Returns the current AVAX balance held by the risk pool contract.
     */
    function getPoolBalance() external view returns (uint256) {
        return address(this).balance;
    }

    /**
     * @notice Returns all Policy structs owned by `_user`.
     */
    function getUserPolicies(address _user) external view returns (Policy[] memory) {
        uint256[] memory ids = _userPolicyIds[_user];
        Policy[] memory result = new Policy[](ids.length);
        for (uint256 i = 0; i < ids.length; i++) {
            result[i] = policies[ids[i]];
        }
        return result;
    }
}
