import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { ethers } from "ethers";
import { compileContracts } from "./compileAll.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");

const FUJI_RPC_URLS = [
  process.env.FUJI_RPC_URL,
  "https://avalanche-fuji-c-chain-rpc.publicnode.com",
  "https://api.avax-test.network/ext/bc/C/rpc",
].filter(Boolean);
const FUJI_CHAIN_ID = 43113;

dotenv.config({ path: path.join(ROOT_DIR, ".env") });

async function connectFujiProvider() {
  const fujiNetwork = ethers.Network.from(FUJI_CHAIN_ID);
  let lastErr;
  for (const rpcUrl of FUJI_RPC_URLS) {
    try {
      const provider = new ethers.JsonRpcProvider(rpcUrl, fujiNetwork, {
        staticNetwork: fujiNetwork,
        batchMaxCount: 1,
      });
      await provider.getBlockNumber();
      return { provider, rpcUrl };
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error("Unable to connect to Avalanche Fuji RPC.");
}

function writeContractConfig({
  poolAddress,
  certAddress,
  oracleAddress,
  poolAbi,
  certAbi,
  legacyV1Address,
}) {
  const configPath = path.join(ROOT_DIR, "src", "contractConfig.js");
  const content = `export const CONTRACT_ADDRESS = "${poolAddress}";
export const CERTIFICATE_CONTRACT_ADDRESS = "${certAddress}";
export const ORACLE_SIGNER_ADDRESS = "${oracleAddress}";
export const LEGACY_V1_CONTRACT_ADDRESS = "${legacyV1Address}";

export const FUJI_NETWORK = {
  chainId: "0xA869",
  chainName: "Avalanche Fuji C-Chain",
  rpcUrls: [
    "https://api.avax-test.network/ext/bc/C/rpc",
    "https://avalanche-fuji-c-chain-rpc.publicnode.com",
  ],
  blockExplorerUrls: ["https://testnet.snowtrace.io"],
  nativeCurrency: {
    name: "Avalanche",
    symbol: "AVAX",
    decimals: 18,
  },
};

export const CONTRACT_ABI = ${JSON.stringify(poolAbi, null, 2)};

export const CERTIFICATE_ABI = ${JSON.stringify(certAbi, null, 2)};
`;
  fs.writeFileSync(configPath, content, "utf8");
}

function updateEnvContractAddresses(poolAddress, certAddress) {
  const envPath = path.join(ROOT_DIR, ".env");
  if (!fs.existsSync(envPath)) return;
  let envContent = fs.readFileSync(envPath, "utf8");

  const setKey = (text, key, val) => {
    const regex = new RegExp(`^${key}=.*$`, "m");
    if (regex.test(text)) {
      return text.replace(regex, `${key}=${val}`);
    }
    return `${text.trimEnd()}\n${key}=${val}\n`;
  };

  envContent = setKey(envContent, "VITE_AVASHIELD_CONTRACT_ADDRESS", poolAddress);
  envContent = setKey(envContent, "VITE_CERTIFICATE_CONTRACT_ADDRESS", certAddress);
  fs.writeFileSync(envPath, envContent, "utf8");
}

function updateFooter(poolAddress, certAddress) {
  const footerPath = path.join(ROOT_DIR, "src", "components", "Footer.jsx");
  if (!fs.existsSync(footerPath)) return;
  const snowtraceUrl = `https://testnet.snowtrace.io/address/${poolAddress}`;
  let content = fs.readFileSync(footerPath, "utf8");
  content = content.replace(
    /const SNOWTRACE_ADDRESS_URL =\s*"https:\/\/testnet\.snowtrace\.io\/address\/0x[a-fA-F0-9]{40}";/,
    `const SNOWTRACE_ADDRESS_URL =\n  "${snowtraceUrl}";`
  );
  content = content.replace(
    /const SNOWTRACE_CERT_URL =\s*"https:\/\/testnet\.snowtrace\.io\/address\/0x[a-fA-F0-9]{40}";/,
    `const SNOWTRACE_CERT_URL =\n  "https://testnet.snowtrace.io/address/${certAddress}";`
  );
  fs.writeFileSync(footerPath, content, "utf8");
}

function updateReadme({ poolAddress, certAddress, oracleAddress }) {
  const readmePath = path.join(ROOT_DIR, "README.md");
  const poolUrl = `https://testnet.snowtrace.io/address/${poolAddress}`;
  const certUrl = `https://testnet.snowtrace.io/address/${certAddress}`;
  const block = [
    "<!-- DEPLOYED_CONTRACT_START -->",
    "## Deployed Contracts (Avalanche Fuji Testnet)",
    "",
    `- **AvaShieldV2 Risk Pool:** \`${poolAddress}\` ([Snowtrace](${poolUrl}))`,
    `- **AvaShieldCertificate (ERC-721 NFT):** \`${certAddress}\` ([Snowtrace](${certUrl}))`,
    `- **Authorized Oracle Signer:** \`${oracleAddress}\``,
    "<!-- DEPLOYED_CONTRACT_END -->",
  ].join("\n");

  const content = fs.readFileSync(readmePath, "utf8");
  const markerRegex =
    /<!-- DEPLOYED_CONTRACT_START -->[\s\S]*?<!-- DEPLOYED_CONTRACT_END -->/;

  const updated = markerRegex.test(content)
    ? content.replace(markerRegex, block)
    : `${content.trimEnd()}\n\n${block}\n`;

  fs.writeFileSync(readmePath, updated, "utf8");
}

async function main() {
  const privateKey = process.env.PRIVATE_KEY?.trim();
  const oracleKey = (process.env.ORACLE_PRIVATE_KEY || privateKey)?.trim();
  if (!privateKey || !oracleKey) {
    throw new Error("PRIVATE_KEY and ORACLE_PRIVATE_KEY must be set in .env");
  }

  const oracleWallet = new ethers.Wallet(oracleKey);
  console.log("1. Compiling AvaShieldV2 and AvaShieldCertificate...");
  const compiled = compileContracts(false);
  console.log("   Compilation successful.");

  console.log("2. Connecting to Avalanche Fuji C-Chain...");
  const { provider, rpcUrl } = await connectFujiProvider();
  console.log(`   RPC Connected:       ${rpcUrl}`);

  const wallet = new ethers.Wallet(privateKey, provider);
  const initialBalance = await provider.getBalance(wallet.address);
  console.log(`   Deployer Address:    ${wallet.address}`);
  console.log(`   Oracle Signer:       ${oracleWallet.address}`);
  console.log(`   Deployer Balance:    ${ethers.formatEther(initialBalance)} AVAX`);

  const minRequired = ethers.parseEther("0.07");
  if (initialBalance < minRequired) {
    throw new Error(
      `Insufficient Fuji AVAX balance (${ethers.formatEther(initialBalance)} AVAX). ` +
        `Please send at least 0.10 Fuji test AVAX to ${wallet.address}.`
    );
  }

  console.log("3. Deploying AvaShieldCertificate (ERC-721)...");
  const certFactory = new ethers.ContractFactory(
    compiled.AvaShieldCertificate.abi,
    compiled.AvaShieldCertificate.bytecode,
    wallet
  );
  const cert = await certFactory.deploy();
  console.log(`   Cert Deploy Tx:      ${cert.deploymentTransaction().hash}`);
  await cert.waitForDeployment();
  const certAddress = await cert.getAddress();
  console.log(`   Cert Address:        ${certAddress}`);

  console.log("4. Deploying AvaShieldV2...");
  const poolFactory = new ethers.ContractFactory(
    compiled.AvaShieldV2.abi,
    compiled.AvaShieldV2.bytecode,
    wallet
  );
  const pool = await poolFactory.deploy(oracleWallet.address, certAddress);
  console.log(`   Pool Deploy Tx:      ${pool.deploymentTransaction().hash}`);
  await pool.waitForDeployment();
  const poolAddress = await pool.getAddress();
  console.log(`   Pool Address:        ${poolAddress}`);

  console.log("5. Linking AvaShieldCertificate -> AvaShieldV2...");
  const linkTx = await cert.setPoolContract(poolAddress);
  console.log(`   Link Tx:             ${linkTx.hash}`);
  await linkTx.wait();

  const balAfterDeploy = await provider.getBalance(wallet.address);
  let fundAmountAvax = "0.08";
  if (balAfterDeploy > ethers.parseEther("0.6")) fundAmountAvax = "0.5";
  else if (balAfterDeploy > ethers.parseEther("0.25")) fundAmountAvax = "0.2";
  else if (balAfterDeploy < ethers.parseEther("0.09")) fundAmountAvax = "0.06";

  console.log(`6. Funding AvaShieldV2 risk pool with ${fundAmountAvax} AVAX...`);
  const fundTx = await pool.fundPool({
    value: ethers.parseEther(fundAmountAvax),
  });
  console.log(`   Fund Pool Tx:        ${fundTx.hash}`);
  await fundTx.wait();

  const stats = await pool.getPoolStats();
  console.log(
    `   Verified Pool Stats: balance=${ethers.formatEther(stats.poolBalance)} AVAX, free=${ethers.formatEther(stats.freeLiquidity)} AVAX`
  );

  console.log("7. Updating src/contractConfig.js, .env, Footer.jsx, and README.md...");
  writeContractConfig({
    poolAddress,
    certAddress,
    oracleAddress: oracleWallet.address,
    poolAbi: compiled.AvaShieldV2.abi,
    certAbi: compiled.AvaShieldCertificate.abi,
    legacyV1Address: "0x5626838154fC39F182FE8B5C4346944F7312d41D",
  });
  updateEnvContractAddresses(poolAddress, certAddress);
  updateFooter(poolAddress, certAddress);
  updateReadme({ poolAddress, certAddress, oracleAddress: oracleWallet.address });

  console.log("\nAvaShieldV2 + AvaShieldCertificate live on Avalanche Fuji Testnet!");
  console.log(`AvaShieldV2:          ${poolAddress}`);
  console.log(`AvaShieldCertificate: ${certAddress}`);
  console.log(`Snowtrace Pool:       https://testnet.snowtrace.io/address/${poolAddress}`);
  console.log(`Snowtrace NFT:        https://testnet.snowtrace.io/address/${certAddress}`);
}

main().catch((err) => {
  console.error("\nDeployment halted:", err.message);
  process.exit(1);
});
