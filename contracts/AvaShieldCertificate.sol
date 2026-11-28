// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {Base64} from "@openzeppelin/contracts/utils/Base64.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";

interface IAvaShieldPoolStatus {
    function getPolicyStatus(uint256 _policyId) external view returns (uint8);
}

/**
 * @title AvaShieldCertificate
 * @notice OpenZeppelin ERC-721 Soulbound Certificates for AvaShield Parametric Micro-Insurance.
 * @dev Issues non-transferable Policy NFTs upon purchase and verifiable Claim Receipt NFTs upon payout.
 *      Zero personal identifying information (PII) is stored on-chain.
 */
contract AvaShieldCertificate is ERC721, AccessControl {
    using Strings for uint256;

    bytes32 public constant POOL_ROLE = keccak256("POOL_ROLE");

    enum CertificateType {
        PolicyCertificate,
        ClaimReceipt
    }

    struct CertificateData {
        uint256 tokenId;
        uint256 policyId;
        CertificateType certType;
        string city;
        string hazardType;
        uint256 threshold;
        uint256 amountWei;
        uint256 issuedAt;
        uint256 expiresAt;
        uint256 observedValue;
        bytes32 attestationHash;
        bool soulbound;
        bool isSimulated;
    }

    address public poolContract;
    uint256 private _nextTokenId = 1;

    mapping(uint256 => CertificateData) private _certificates;
    mapping(address => uint256[]) private _ownerTokenIds;
    mapping(uint256 => uint256) public policyCertTokenId;
    mapping(uint256 => uint256) public claimReceiptTokenId;
    mapping(uint256 => string) public ipfsTokenURIs;

    event PoolContractUpdated(address indexed previousPool, address indexed newPool);
    event CertificateMinted(
        uint256 indexed tokenId,
        uint256 indexed policyId,
        address indexed recipient,
        CertificateType certType,
        bool soulbound,
        bool isSimulated
    );
    event IpfsUriUpdated(uint256 indexed tokenId, string ipfsUri);

    error ZeroAddress();
    error NonexistentToken();
    error SoulboundCertificateNonTransferable();
    error DuplicateCertificate();
    error UnsafeMetadataCharacters();

    constructor() ERC721("AvaShield Climate Certificate", "AVACERT") {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
    }

    function setPoolContract(address _poolContract) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (_poolContract == address(0)) revert ZeroAddress();
        address prev = poolContract;
        if (prev != address(0)) {
            _revokeRole(POOL_ROLE, prev);
        }
        poolContract = _poolContract;
        _grantRole(POOL_ROLE, _poolContract);
        emit PoolContractUpdated(prev, _poolContract);
    }

    function setIpfsTokenURI(
        uint256 _tokenId,
        string calldata _ipfsUri
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (_ownerOf(_tokenId) == address(0)) revert NonexistentToken();
        if (!_isSafeText(_ipfsUri, 256) || !_hasValidUriPrefix(_ipfsUri)) {
            revert UnsafeMetadataCharacters();
        }
        ipfsTokenURIs[_tokenId] = _ipfsUri;
        emit IpfsUriUpdated(_tokenId, _ipfsUri);
    }

    function mintPolicyCertificate(
        address _recipient,
        uint256 _policyId,
        string calldata _city,
        string calldata _hazardType,
        uint256 _threshold,
        uint256 _coverageWei,
        uint256 _issuedAt,
        uint256 _expiresAt
    ) external onlyRole(POOL_ROLE) returns (uint256 tokenId) {
        if (_recipient == address(0)) revert ZeroAddress();
        if (policyCertTokenId[_policyId] != 0) revert DuplicateCertificate();
        if (!_isSafeText(_city, 64) || !_isSafeText(_hazardType, 48)) {
            revert UnsafeMetadataCharacters();
        }

        tokenId = _nextTokenId++;
        policyCertTokenId[_policyId] = tokenId;

        _certificates[tokenId] = CertificateData({
            tokenId: tokenId,
            policyId: _policyId,
            certType: CertificateType.PolicyCertificate,
            city: _city,
            hazardType: _hazardType,
            threshold: _threshold,
            amountWei: _coverageWei,
            issuedAt: _issuedAt,
            expiresAt: _expiresAt,
            observedValue: 0,
            attestationHash: bytes32(0),
            soulbound: true,
            isSimulated: false
        });

        _ownerTokenIds[_recipient].push(tokenId);
        _safeMint(_recipient, tokenId);

        emit CertificateMinted(
            tokenId,
            _policyId,
            _recipient,
            CertificateType.PolicyCertificate,
            true,
            false
        );
    }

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
    ) external onlyRole(POOL_ROLE) returns (uint256 tokenId) {
        if (_recipient == address(0)) revert ZeroAddress();
        if (claimReceiptTokenId[_policyId] != 0) revert DuplicateCertificate();
        if (!_isSafeText(_city, 64) || !_isSafeText(_hazardType, 48)) {
            revert UnsafeMetadataCharacters();
        }

        tokenId = _nextTokenId++;
        claimReceiptTokenId[_policyId] = tokenId;

        _certificates[tokenId] = CertificateData({
            tokenId: tokenId,
            policyId: _policyId,
            certType: CertificateType.ClaimReceipt,
            city: _city,
            hazardType: _hazardType,
            threshold: _threshold,
            amountWei: _payoutWei,
            issuedAt: _claimedAt,
            expiresAt: 0,
            observedValue: _observedValue,
            attestationHash: _attestationHash,
            soulbound: true,
            isSimulated: _isSimulated
        });

        _ownerTokenIds[_recipient].push(tokenId);
        _safeMint(_recipient, tokenId);

        emit CertificateMinted(
            tokenId,
            _policyId,
            _recipient,
            CertificateType.ClaimReceipt,
            true,
            _isSimulated
        );
    }

    function approve(address to, uint256 tokenId) public override {
        if (_certificates[tokenId].soulbound) revert SoulboundCertificateNonTransferable();
        super.approve(to, tokenId);
    }

    function setApprovalForAll(address operator, bool approved) public override {
        if (approved) revert SoulboundCertificateNonTransferable();
        super.setApprovalForAll(operator, approved);
    }

    function isTransferable(uint256 _tokenId) external view returns (bool) {
        if (_ownerOf(_tokenId) == address(0)) revert NonexistentToken();
        return !_certificates[_tokenId].soulbound;
    }

    function totalSupply() external view returns (uint256) {
        return _nextTokenId - 1;
    }

    function verifyCertificate(
        uint256 _tokenId
    )
        external
        view
        returns (bool valid, address currentOwner, CertificateData memory data)
    {
        currentOwner = _ownerOf(_tokenId);
        if (currentOwner == address(0)) {
            return (false, address(0), data);
        }
        return (true, currentOwner, _certificates[_tokenId]);
    }

    function getCertificatesOfOwner(
        address _owner
    ) external view returns (CertificateData[] memory) {
        uint256[] memory ids = _ownerTokenIds[_owner];
        uint256 count = 0;
        for (uint256 i = 0; i < ids.length; i++) {
            if (_ownerOf(ids[i]) == _owner) {
                count += 1;
            }
        }
        CertificateData[] memory list = new CertificateData[](count);
        uint256 idx = 0;
        for (uint256 i = 0; i < ids.length; i++) {
            if (_ownerOf(ids[i]) == _owner) {
                list[idx++] = _certificates[ids[i]];
            }
        }
        return list;
    }

    function tokenURI(uint256 _tokenId) public view override returns (string memory) {
        if (_ownerOf(_tokenId) == address(0)) revert NonexistentToken();
        string memory custom = ipfsTokenURIs[_tokenId];
        if (bytes(custom).length > 0) {
            return custom;
        }
        CertificateData memory d = _certificates[_tokenId];
        string memory kind = d.certType == CertificateType.PolicyCertificate
            ? "Policy Certificate"
            : "Claim Receipt";
        string memory svgB64 = Base64.encode(bytes(_buildSvg(d, kind)));
        string memory json = string(
            abi.encodePacked(
                '{"name":"AvaShield ',
                kind,
                " #",
                _tokenId.toString(),
                '","description":"Non-transferable parametric climate protection certificate on Avalanche Fuji.","image":"data:image/svg+xml;base64,',
                svgB64,
                '","attributes":[',
                _buildAttributes(d, kind),
                "]}"
            )
        );
        return string(abi.encodePacked("data:application/json;base64,", Base64.encode(bytes(json))));
    }

    function supportsInterface(
        bytes4 interfaceId
    ) public view override(ERC721, AccessControl) returns (bool) {
        return super.supportsInterface(interfaceId);
    }

    function _update(
        address to,
        uint256 tokenId,
        address auth
    ) internal override returns (address) {
        address from = _ownerOf(tokenId);
        if (from != address(0) && to != address(0) && _certificates[tokenId].soulbound) {
            revert SoulboundCertificateNonTransferable();
        }
        return super._update(to, tokenId, auth);
    }

    function _resolvePolicyStatus(
        uint256 _policyId,
        uint256 _expiresAt
    ) private view returns (string memory) {
        if (poolContract != address(0)) {
            try IAvaShieldPoolStatus(poolContract).getPolicyStatus(_policyId) returns (uint8 status) {
                if (status == 1) return "Claimed";
                if (status == 2 || (_expiresAt != 0 && block.timestamp > _expiresAt)) {
                    return "Expired";
                }
                return "Active";
            } catch {}
        }
        return (_expiresAt != 0 && block.timestamp > _expiresAt) ? "Expired" : "Issued";
    }

    function _buildSvg(
        CertificateData memory d,
        string memory kind
    ) private view returns (string memory) {
        string memory accent = d.certType == CertificateType.PolicyCertificate
            ? "#E84142"
            : "#10B981";
        string memory statusStr = _resolvePolicyStatus(d.policyId, d.expiresAt);
        return string(
            abi.encodePacked(
                '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="280" viewBox="0 0 480 280">',
                '<rect width="480" height="280" rx="20" fill="#0B0F19"/>',
                '<rect x="12" y="12" width="456" height="256" rx="14" fill="#111827" stroke="',
                accent,
                '" stroke-width="2"/>',
                '<text x="28" y="48" fill="',
                accent,
                '" font-family="sans-serif" font-size="14" font-weight="bold">AVASHIELD | ',
                kind,
                '</text><text x="28" y="88" fill="#FFFFFF" font-family="sans-serif" font-size="22" font-weight="bold">',
                d.city,
                '</text><text x="28" y="122" fill="#94A3B8" font-family="sans-serif" font-size="14">',
                d.hazardType,
                " | Policy #",
                d.policyId.toString(),
                " | ",
                statusStr,
                '</text><text x="28" y="230" fill="#6EE7B7" font-family="monospace" font-size="13">Certificate #',
                d.tokenId.toString(),
                d.soulbound ? " | Soulbound</text></svg>" : " | ERC-721</text></svg>"
            )
        );
    }

    function _buildCoreAttributes(
        CertificateData memory d,
        string memory kind
    ) private view returns (string memory) {
        return string(
            abi.encodePacked(
                '{"trait_type":"Certificate Type","value":"',
                kind,
                '"},{"trait_type":"Policy ID","value":',
                d.policyId.toString(),
                '},{"trait_type":"Coverage Type","value":"',
                d.hazardType,
                '"},{"trait_type":"Hub","value":"',
                d.city,
                '"},{"trait_type":"Amount (Wei)","value":"',
                d.amountWei.toString(),
                '"},{"trait_type":"Trigger Threshold","value":',
                d.threshold.toString(),
                '},{"trait_type":"Policy Status","value":"',
                _resolvePolicyStatus(d.policyId, d.expiresAt),
                '"}'
            )
        );
    }

    function _buildDetailAttributes(
        CertificateData memory d
    ) private view returns (string memory) {
        if (d.certType == CertificateType.PolicyCertificate) {
            return string(
                abi.encodePacked(
                    ',{"trait_type":"Purchase Date (Unix)","value":',
                    d.issuedAt.toString(),
                    '},{"trait_type":"Expiration Date (Unix)","value":',
                    d.expiresAt.toString(),
                    '},{"trait_type":"Pool Contract","value":"',
                    Strings.toHexString(poolContract),
                    '"},{"trait_type":"Certificate Contract","value":"',
                    Strings.toHexString(address(this)),
                    '"},{"trait_type":"Soulbound","value":"',
                    d.soulbound ? "true" : "false",
                    '"}'
                )
            );
        }
        return string(
            abi.encodePacked(
                ',{"trait_type":"Claim Timestamp (Unix)","value":',
                d.issuedAt.toString(),
                '},{"trait_type":"Claim Reference","value":"',
                Strings.toHexString(uint256(d.attestationHash), 32),
                '"},{"trait_type":"Observed Trigger","value":',
                d.observedValue.toString(),
                '},{"trait_type":"Pool Contract","value":"',
                Strings.toHexString(poolContract),
                '"},{"trait_type":"Verification","value":"',
                d.isSimulated ? "TEST SIMULATION" : "Live Weather Oracle",
                '"},{"trait_type":"Soulbound","value":"',
                d.soulbound ? "true" : "false",
                '"}'
            )
        );
    }

    function _buildAttributes(
        CertificateData memory d,
        string memory kind
    ) private view returns (string memory) {
        return string(abi.encodePacked(_buildCoreAttributes(d, kind), _buildDetailAttributes(d)));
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

    function _hasValidUriPrefix(string memory _uri) private pure returns (bool) {
        bytes memory b = bytes(_uri);
        if (b.length >= 7) {
            if (
                b[0] == "i" &&
                b[1] == "p" &&
                b[2] == "f" &&
                b[3] == "s" &&
                b[4] == ":" &&
                b[5] == "/" &&
                b[6] == "/"
            ) {
                return true;
            }
        }
        if (b.length >= 8) {
            if (
                b[0] == "h" &&
                b[1] == "t" &&
                b[2] == "t" &&
                b[3] == "p" &&
                b[4] == "s" &&
                b[5] == ":" &&
                b[6] == "/" &&
                b[7] == "/"
            ) {
                return true;
            }
        }
        return false;
    }
}
