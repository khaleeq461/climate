// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IAvaShieldV2Target {
    function buyPolicy(
        string calldata _city,
        string calldata _hazardType,
        uint256 _threshold,
        uint256 _durationSeconds
    ) external payable returns (uint256);

    function claimWithAttestation(
        uint256 _policyId,
        uint256 _observedValue,
        uint256 _observedTimestamp,
        bytes32 _dataSourceHash,
        bool _isSimulated,
        bytes calldata _signature
    ) external;
}

/**
 * @title ReentrantAttacker
 * @notice Test-only contract verifying AvaShieldV2 blocks reentrancy during claim payouts.
 */
contract ReentrantAttacker {
    IAvaShieldV2Target public immutable target;
    uint256 public attackPolicyId;
    uint256 public observedValue;
    uint256 public observedTimestamp;
    bytes32 public dataSourceHash;
    bytes public signature;
    bool public reentrancyAttempted;
    bool public reentrancySucceeded;

    constructor(address _target) {
        target = IAvaShieldV2Target(_target);
    }

    function buy(
        string calldata _city,
        string calldata _hazardType,
        uint256 _threshold,
        uint256 _durationSeconds
    ) external payable returns (uint256) {
        attackPolicyId = target.buyPolicy{value: msg.value}(
            _city,
            _hazardType,
            _threshold,
            _durationSeconds
        );
        return attackPolicyId;
    }

    function attack(
        uint256 _observedValue,
        uint256 _observedTimestamp,
        bytes32 _dataSourceHash,
        bytes calldata _signature
    ) external {
        observedValue = _observedValue;
        observedTimestamp = _observedTimestamp;
        dataSourceHash = _dataSourceHash;
        signature = _signature;
        target.claimWithAttestation(
            attackPolicyId,
            _observedValue,
            _observedTimestamp,
            _dataSourceHash,
            false,
            _signature
        );
    }

    function onERC721Received(
        address,
        address,
        uint256,
        bytes calldata
    ) external pure returns (bytes4) {
        return this.onERC721Received.selector;
    }

    receive() external payable {
        if (!reentrancyAttempted) {
            reentrancyAttempted = true;
            try
                target.claimWithAttestation(
                    attackPolicyId,
                    observedValue,
                    observedTimestamp,
                    dataSourceHash,
                    false,
                    signature
                )
            {
                reentrancySucceeded = true;
            } catch {
                reentrancySucceeded = false;
            }
        }
    }
}
