export const CONTRACT_ADDRESS = "0x5626838154fC39F182FE8B5C4346944F7312d41D";

export const FUJI_NETWORK = {
  chainId: "0xA869",
  chainName: "Avalanche Fuji C-Chain",
  rpcUrls: ["https://api.avax-test.network/ext/bc/C/rpc"],
  blockExplorerUrls: ["https://testnet.snowtrace.io"],
  nativeCurrency: {
    name: "Avalanche",
    symbol: "AVAX",
    decimals: 18,
  },
};

export const CONTRACT_ABI = [
  {
    type: "receive",
    stateMutability: "payable",
  },
  {
    type: "function",
    name: "fundPool",
    inputs: [],
    outputs: [],
    stateMutability: "payable",
  },
  {
    type: "function",
    name: "buyPolicy",
    inputs: [
      { name: "_city", type: "string", internalType: "string" },
      { name: "_hazardType", type: "string", internalType: "string" },
      { name: "_threshold", type: "uint256", internalType: "uint256" },
    ],
    outputs: [{ name: "policyId", type: "uint256", internalType: "uint256" }],
    stateMutability: "payable",
  },
  {
    type: "function",
    name: "triggerPayout",
    inputs: [
      { name: "_policyId", type: "uint256", internalType: "uint256" },
      { name: "_observedValue", type: "uint256", internalType: "uint256" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "getPoolBalance",
    inputs: [],
    outputs: [{ name: "", type: "uint256", internalType: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getUserPolicies",
    inputs: [{ name: "_user", type: "address", internalType: "address" }],
    outputs: [
      {
        name: "",
        type: "tuple[]",
        internalType: "struct AvaShield.Policy[]",
        components: [
          { name: "id", type: "uint256", internalType: "uint256" },
          { name: "holder", type: "address", internalType: "address" },
          { name: "city", type: "string", internalType: "string" },
          { name: "hazardType", type: "string", internalType: "string" },
          { name: "threshold", type: "uint256", internalType: "uint256" },
          { name: "premium", type: "uint256", internalType: "uint256" },
          { name: "payoutAmount", type: "uint256", internalType: "uint256" },
          { name: "active", type: "bool", internalType: "bool" },
          { name: "claimed", type: "bool", internalType: "bool" },
        ],
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "totalActivePolicies",
    inputs: [],
    outputs: [{ name: "", type: "uint256", internalType: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "policies",
    inputs: [{ name: "", type: "uint256", internalType: "uint256" }],
    outputs: [
      { name: "id", type: "uint256", internalType: "uint256" },
      { name: "holder", type: "address", internalType: "address" },
      { name: "city", type: "string", internalType: "string" },
      { name: "hazardType", type: "string", internalType: "string" },
      { name: "threshold", type: "uint256", internalType: "uint256" },
      { name: "premium", type: "uint256", internalType: "uint256" },
      { name: "payoutAmount", type: "uint256", internalType: "uint256" },
      { name: "active", type: "bool", internalType: "bool" },
      { name: "claimed", type: "bool", internalType: "bool" },
    ],
    stateMutability: "view",
  },
  {
    type: "event",
    name: "PoolFunded",
    inputs: [
      { name: "funder", type: "address", indexed: true, internalType: "address" },
      { name: "amount", type: "uint256", indexed: false, internalType: "uint256" },
      { name: "newBalance", type: "uint256", indexed: false, internalType: "uint256" },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "PolicyCreated",
    inputs: [
      { name: "policyId", type: "uint256", indexed: true, internalType: "uint256" },
      { name: "holder", type: "address", indexed: true, internalType: "address" },
      { name: "city", type: "string", internalType: "string", indexed: false },
      { name: "hazardType", type: "string", internalType: "string", indexed: false },
      { name: "threshold", type: "uint256", internalType: "uint256", indexed: false },
      { name: "premium", type: "uint256", internalType: "uint256", indexed: false },
      { name: "payoutAmount", type: "uint256", internalType: "uint256", indexed: false },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "PayoutExecuted",
    inputs: [
      { name: "policyId", type: "uint256", indexed: true, internalType: "uint256" },
      { name: "holder", type: "address", indexed: true, internalType: "address" },
      { name: "observedValue", type: "uint256", indexed: false, internalType: "uint256" },
      { name: "payoutAmount", type: "uint256", internalType: "uint256", indexed: false },
    ],
    anonymous: false,
  },
];
