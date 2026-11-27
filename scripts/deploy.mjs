import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import solc from "solc";
import { ethers } from "ethers";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");

const FUJI_RPC_URLS = [
  "https://api.avax-test.network/ext/bc/C/rpc",
  "https://avalanche-fuji-c-chain-rpc.publicnode.com",
];
const FUJI_CHAIN_ID = 43113;

dotenv.config({ path: path.join(ROOT_DIR, ".env") });

function compileContract() {
  const contractPath = path.join(ROOT_DIR, "contracts", "AvaShield.sol");
  const source = fs.readFileSync(contractPath, "utf8");

  const input = {
    language: "Solidity",
    sources: {
      "AvaShield.sol": {
        content: source,
      },
    },
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
      evmVersion: "paris",
      outputSelection: {
        "*": {
          "*": ["abi", "evm.bytecode"],
        },
      },
    },
  };

  const output = JSON.parse(solc.compile(JSON.stringify(input)));
  if (output.errors) {
    const fatalErrors = output.errors.filter((e) => e.severity === "error");
    for (const err of output.errors) {
      console.log(err.formattedMessage);
    }
    if (fatalErrors.length > 0) {
      throw new Error("Solidity compilation failed.");
    }
  }

  const compiled = output.contracts["AvaShield.sol"]["AvaShield"];
  return {
    abi: compiled.abi,
    bytecode: `0x${compiled.evm.bytecode.object}`,
  };
}

function updateContractConfig(contractAddress) {
  const configPath = path.join(ROOT_DIR, "src", "contractConfig.js");
  const content = fs.readFileSync(configPath, "utf8");
  const updated = content.replace(
    /export const CONTRACT_ADDRESS = "0x[a-fA-F0-9]{40}";/,
    `export const CONTRACT_ADDRESS = "${contractAddress}";`
  );
  if (updated === content && !content.includes(contractAddress)) {
    throw new Error("Could not find CONTRACT_ADDRESS in src/contractConfig.js");
  }
  fs.writeFileSync(configPath, updated, "utf8");
}

function updateFooter(contractAddress) {
  const footerPath = path.join(ROOT_DIR, "src", "components", "Footer.jsx");
  if (!fs.existsSync(footerPath)) return;
  const snowtraceUrl = `https://testnet.snowtrace.io/address/${contractAddress}`;
  const content = fs.readFileSync(footerPath, "utf8");
  const updated = content.replace(
    /const SNOWTRACE_ADDRESS_URL =\s*"https:\/\/testnet\.snowtrace\.io\/address\/0x[a-fA-F0-9]{40}";/,
    `const SNOWTRACE_ADDRESS_URL =\n  "${snowtraceUrl}";`
  );
  fs.writeFileSync(footerPath, updated, "utf8");
}

function updateReadme(contractAddress) {
  const readmePath = path.join(ROOT_DIR, "README.md");
  const snowtraceUrl = `https://testnet.snowtrace.io/address/${contractAddress}`;
  const block = [
    "<!-- DEPLOYED_CONTRACT_START -->",
    "## Deployed Contract (Avalanche Fuji Testnet)",
    "",
    `- **Contract Address:** \`${contractAddress}\``,
    `- **Snowtrace Explorer:** [${snowtraceUrl}](${snowtraceUrl})`,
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

async function main() {
  const privateKey = process.env.PRIVATE_KEY?.trim();
  if (!privateKey) {
    throw new Error("PRIVATE_KEY is missing in .env");
  }

  console.log("1. Compiling contracts/AvaShield.sol with solc...");
  const { abi, bytecode } = compileContract();
  console.log("   Compilation successful.");

  console.log("2. Connecting to Avalanche Fuji C-Chain...");
  const { provider, rpcUrl } = await connectFujiProvider();
  console.log(`   RPC Connected:    ${rpcUrl}`);

  const wallet = new ethers.Wallet(privateKey, provider);
  const initialBalance = await provider.getBalance(wallet.address);
  console.log(`   Deployer Address: ${wallet.address}`);
  console.log(`   Wallet Balance:   ${ethers.formatEther(initialBalance)} AVAX`);

  const minRequired = ethers.parseEther("0.22");
  if (initialBalance < minRequired) {
    throw new Error(
      `Insufficient Fuji AVAX balance (${ethers.formatEther(initialBalance)} AVAX). ` +
        `Please send at least 0.25 Fuji test AVAX to ${wallet.address} from https://core.app/tools/testnet-faucet/ and re-run node scripts/deploy.mjs.`
    );
  }

  console.log("3. Deploying AvaShield contract...");
  const factory = new ethers.ContractFactory(abi, bytecode, wallet);
  const contract = await factory.deploy();
  const deployTx = contract.deploymentTransaction();
  console.log(`   Deployment Tx:    ${deployTx.hash}`);

  await contract.waitForDeployment();
  const contractAddress = await contract.getAddress();
  console.log(`   Deployed Address: ${contractAddress}`);

  const balanceAfterDeploy = await provider.getBalance(wallet.address);
  const fundAmountAvax =
    balanceAfterDeploy > ethers.parseEther("0.6") ? "0.5" : "0.2";

  console.log(`4. Funding risk pool with ${fundAmountAvax} AVAX...`);
  const fundTx = await contract.fundPool({
    value: ethers.parseEther(fundAmountAvax),
  });
  console.log(`   Fund Pool Tx:     ${fundTx.hash}`);
  await fundTx.wait();

  const poolBalance = await contract.getPoolBalance();
  const deployedCode = await provider.getCode(contractAddress);
  if (deployedCode === "0x") {
    throw new Error("Contract bytecode not found on Fuji after deployment.");
  }

  console.log(`   Verified On-Chain Pool Balance: ${ethers.formatEther(poolBalance)} AVAX`);

  console.log("5. Updating src/contractConfig.js, Footer.jsx, and README.md...");
  updateContractConfig(contractAddress);
  updateFooter(contractAddress);
  updateReadme(contractAddress);

  console.log("\nAvaShield is live on Avalanche Fuji Testnet!");
  console.log(`Contract:  ${contractAddress}`);
  console.log(`Snowtrace: https://testnet.snowtrace.io/address/${contractAddress}`);
}

main().catch((err) => {
  console.error("\nDeployment halted:", err.message);
  process.exit(1);
});
