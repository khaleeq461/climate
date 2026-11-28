// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IERC721Receiver {
    function onERC721Received(
        address operator,
        address from,
        uint256 tokenId,
        bytes calldata data
    ) external returns (bytes4);
}

/**
 * @title AvaShieldCertificate
 * @notice ERC-721 certificates for AvaShield parametric climate micro-insurance.
 * @dev Issues non-transferable Policy NFTs upon purchase and verifiable Claim Receipt NFTs upon payout.
 *      No personal identifying information (PII) is stored on-chain.
 */
contract AvaShieldCertificate {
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

    string public constant name = "AvaShield Climate Certificate";
    string public constant symbol = "AVACERT";

    address public owner;
    address public poolContract;
    uint256 private _nextTokenId = 1;

    mapping(uint256 => address) private _owners;
    mapping(address => uint256) private _balances;
    mapping(uint256 => address) private _tokenApprovals;
    mapping(address => mapping(address => bool)) private _operatorApprovals;

    mapping(uint256 => CertificateData) private _certificates;
    mapping(address => uint256[]) private _ownerTokenIds;
    mapping(uint256 => uint256) public policyCertTokenId;
    mapping(uint256 => uint256) public claimReceiptTokenId;
    mapping(uint256 => string) public ipfsTokenURIs;

    event Transfer(address indexed from, address indexed to, uint256 indexed tokenId);
    event Approval(address indexed owner, address indexed approved, uint256 indexed tokenId);
    event ApprovalForAll(address indexed owner, address indexed operator, bool approved);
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

    error NotOwner();
    error NotPoolContract();
    error ZeroAddress();
    error NonexistentToken();
    error SoulboundCertificateNonTransferable();
    error DuplicateCertificate();
    error NotApprovedOrOwner();
    error UnsafeERC721Receiver();

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    modifier onlyPool() {
        if (msg.sender != poolContract) revert NotPoolContract();
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    function setPoolContract(address _poolContract) external onlyOwner {
        if (_poolContract == address(0)) revert ZeroAddress();
        address prev = poolContract;
        poolContract = _poolContract;
        emit PoolContractUpdated(prev, _poolContract);
    }

    function transferOwnership(address _newOwner) external onlyOwner {
        if (_newOwner == address(0)) revert ZeroAddress();
        owner = _newOwner;
    }

    /**
     * @notice Optional IPFS URI setter when off-chain Pinata pinning is configured.
     */
    function setIpfsTokenURI(uint256 _tokenId, string calldata _ipfsUri) external onlyOwner {
        if (_owners[_tokenId] == address(0)) revert NonexistentToken();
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
    ) external onlyPool returns (uint256 tokenId) {
        if (_recipient == address(0)) revert ZeroAddress();
        if (policyCertTokenId[_policyId] != 0) revert DuplicateCertificate();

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

        _mint(_recipient, tokenId);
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
    ) external onlyPool returns (uint256 tokenId) {
        if (_recipient == address(0)) revert ZeroAddress();
        if (claimReceiptTokenId[_policyId] != 0) revert DuplicateCertificate();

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

        _mint(_recipient, tokenId);
        emit CertificateMinted(
            tokenId,
            _policyId,
            _recipient,
            CertificateType.ClaimReceipt,
            true,
            _isSimulated
        );
    }

    function supportsInterface(bytes4 interfaceId) external pure returns (bool) {
        return
            interfaceId == 0x01ffc9a7 || // ERC-165
            interfaceId == 0x80ac58cd || // ERC-721
            interfaceId == 0x5b5e139f;   // ERC-721Metadata
    }

    function balanceOf(address _owner) external view returns (uint256) {
        if (_owner == address(0)) revert ZeroAddress();
        return _balances[_owner];
    }

    function ownerOf(uint256 _tokenId) public view returns (address) {
        address tokenOwner = _owners[_tokenId];
        if (tokenOwner == address(0)) revert NonexistentToken();
        return tokenOwner;
    }

    function getApproved(uint256 _tokenId) external view returns (address) {
        if (_owners[_tokenId] == address(0)) revert NonexistentToken();
        return _tokenApprovals[_tokenId];
    }

    function isApprovedForAll(address _owner, address _operator) external view returns (bool) {
        return _operatorApprovals[_owner][_operator];
    }

    function approve(address _to, uint256 _tokenId) external {
        address tokenOwner = ownerOf(_tokenId);
        if (_certificates[_tokenId].soulbound) revert SoulboundCertificateNonTransferable();
        if (msg.sender != tokenOwner && !_operatorApprovals[tokenOwner][msg.sender]) {
            revert NotApprovedOrOwner();
        }
        _tokenApprovals[_tokenId] = _to;
        emit Approval(tokenOwner, _to, _tokenId);
    }

    function setApprovalForAll(address _operator, bool _approved) external {
        _operatorApprovals[msg.sender][_operator] = _approved;
        emit ApprovalForAll(msg.sender, _operator, _approved);
    }

    function transferFrom(address _from, address _to, uint256 _tokenId) public {
        if (_certificates[_tokenId].soulbound) revert SoulboundCertificateNonTransferable();
        if (_to == address(0)) revert ZeroAddress();
        address tokenOwner = ownerOf(_tokenId);
        if (tokenOwner != _from) revert NotApprovedOrOwner();
        if (
            msg.sender != tokenOwner &&
            _tokenApprovals[_tokenId] != msg.sender &&
            !_operatorApprovals[tokenOwner][msg.sender]
        ) {
            revert NotApprovedOrOwner();
        }
        delete _tokenApprovals[_tokenId];
        _balances[_from] -= 1;
        _balances[_to] += 1;
        _owners[_tokenId] = _to;
        emit Transfer(_from, _to, _tokenId);
    }

    function safeTransferFrom(address _from, address _to, uint256 _tokenId) external {
        safeTransferFrom(_from, _to, _tokenId, "");
    }

    function safeTransferFrom(
        address _from,
        address _to,
        uint256 _tokenId,
        bytes memory _data
    ) public {
        transferFrom(_from, _to, _tokenId);
        if (_to.code.length > 0) {
            try IERC721Receiver(_to).onERC721Received(msg.sender, _from, _tokenId, _data) returns (
                bytes4 retval
            ) {
                if (retval != IERC721Receiver.onERC721Received.selector) {
                    revert UnsafeERC721Receiver();
                }
            } catch {
                revert UnsafeERC721Receiver();
            }
        }
    }

    function isTransferable(uint256 _tokenId) external view returns (bool) {
        if (_owners[_tokenId] == address(0)) revert NonexistentToken();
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
        currentOwner = _owners[_tokenId];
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
            if (_owners[ids[i]] == _owner) {
                count += 1;
            }
        }
        CertificateData[] memory list = new CertificateData[](count);
        uint256 idx = 0;
        for (uint256 i = 0; i < ids.length; i++) {
            if (_owners[ids[i]] == _owner) {
                list[idx++] = _certificates[ids[i]];
            }
        }
        return list;
    }

    function tokenURI(uint256 _tokenId) external view returns (string memory) {
        if (_owners[_tokenId] == address(0)) revert NonexistentToken();
        string memory custom = ipfsTokenURIs[_tokenId];
        if (bytes(custom).length > 0) {
            return custom;
        }
        CertificateData memory d = _certificates[_tokenId];
        string memory kind = d.certType == CertificateType.PolicyCertificate
            ? "Policy Certificate"
            : "Claim Receipt";
        string memory svgB64 = _base64(bytes(_buildSvg(d, kind)));
        string memory json = string(
            abi.encodePacked(
                '{"name":"AvaShield ',
                kind,
                " #",
                _toString(_tokenId),
                '","description":"Non-transferable parametric climate protection certificate on Avalanche Fuji.","image":"data:image/svg+xml;base64,',
                svgB64,
                '","attributes":[',
                _buildAttributes(d, kind),
                "]}"
            )
        );
        return string(abi.encodePacked("data:application/json;base64,", _base64(bytes(json))));
    }

    function _mint(address _to, uint256 _tokenId) internal {
        _owners[_tokenId] = _to;
        _balances[_to] += 1;
        _ownerTokenIds[_to].push(_tokenId);
        emit Transfer(address(0), _to, _tokenId);
    }

    function _buildSvg(
        CertificateData memory d,
        string memory kind
    ) private pure returns (string memory) {
        string memory accent = d.certType == CertificateType.PolicyCertificate
            ? "#E84142"
            : "#10B981";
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
                _toString(d.policyId),
                '</text><text x="28" y="230" fill="#6EE7B7" font-family="monospace" font-size="13">Certificate #',
                _toString(d.tokenId),
                " | Soulbound</text></svg>"
            )
        );
    }

    function _buildAttributes(
        CertificateData memory d,
        string memory kind
    ) private pure returns (string memory) {
        return string(
            abi.encodePacked(
                '{"trait_type":"Certificate Type","value":"',
                kind,
                '"},{"trait_type":"Policy ID","value":',
                _toString(d.policyId),
                '},{"trait_type":"Hub","value":"',
                d.city,
                '"},{"trait_type":"Hazard","value":"',
                d.hazardType,
                '"},{"trait_type":"Threshold","value":',
                _toString(d.threshold),
                '},{"trait_type":"Soulbound","value":"',
                d.soulbound ? "true" : "false",
                '"},{"trait_type":"Verification","value":"',
                d.isSimulated ? "Controlled Test Simulation" : "Live Weather Oracle",
                '"}'
            )
        );
    }

    function _toString(uint256 value) private pure returns (string memory) {
        if (value == 0) return "0";
        uint256 temp = value;
        uint256 digits;
        while (temp != 0) {
            digits++;
            temp /= 10;
        }
        bytes memory buffer = new bytes(digits);
        while (value != 0) {
            digits -= 1;
            buffer[digits] = bytes1(uint8(48 + (value % 10)));
            value /= 10;
        }
        return string(buffer);
    }

    function _base64(bytes memory data) private pure returns (string memory) {
        bytes memory table = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        uint256 len = data.length;
        if (len == 0) return "";
        uint256 encodedLen = 4 * ((len + 2) / 3);
        bytes memory result = new bytes(encodedLen);
        uint256 i = 0;
        uint256 j = 0;
        while (i < len) {
            uint256 a = i < len ? uint8(data[i++]) : 0;
            uint256 b = i < len ? uint8(data[i++]) : 0;
            uint256 c = i < len ? uint8(data[i++]) : 0;
            uint256 triple = (a << 16) + (b << 8) + c;
            result[j++] = table[(triple >> 18) & 0x3F];
            result[j++] = table[(triple >> 12) & 0x3F];
            result[j++] = table[(triple >> 6) & 0x3F];
            result[j++] = table[triple & 0x3F];
        }
        uint256 mod = len % 3;
        if (mod > 0) {
            result[encodedLen - 1] = "=";
            if (mod == 1) result[encodedLen - 2] = "=";
        }
        return string(result);
    }
}
