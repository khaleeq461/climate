import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import solc from "solc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");

function findImports(importPath) {
  const candidates = [
    path.join(ROOT_DIR, "node_modules", importPath),
    path.join(ROOT_DIR, "contracts", importPath),
    path.join(ROOT_DIR, importPath),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return { contents: fs.readFileSync(candidate, "utf8") };
    }
  }
  return { error: `File not found: ${importPath}` };
}

export function compileContracts(includeMocks = false) {
  const sources = {
    "AvaShield.sol": {
      content: fs.readFileSync(
        path.join(ROOT_DIR, "contracts", "AvaShield.sol"),
        "utf8"
      ),
    },
    "AvaShieldCertificate.sol": {
      content: fs.readFileSync(
        path.join(ROOT_DIR, "contracts", "AvaShieldCertificate.sol"),
        "utf8"
      ),
    },
    "AvaShieldV2.sol": {
      content: fs.readFileSync(
        path.join(ROOT_DIR, "contracts", "AvaShieldV2.sol"),
        "utf8"
      ),
    },
  };

  if (includeMocks) {
    sources["mocks/ReentrantAttacker.sol"] = {
      content: fs.readFileSync(
        path.join(ROOT_DIR, "contracts", "mocks", "ReentrantAttacker.sol"),
        "utf8"
      ),
    };
  }

  const input = {
    language: "Solidity",
    sources,
    settings: {
      viaIR: true,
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

  const output = JSON.parse(
    solc.compile(JSON.stringify(input), { import: findImports })
  );
  if (output.errors) {
    const fatal = output.errors.filter((e) => e.severity === "error");
    for (const err of output.errors) {
      if (err.severity === "error") {
        console.error(err.formattedMessage);
      } else {
        console.warn(err.formattedMessage);
      }
    }
    if (fatal.length > 0) {
      throw new Error("Solidity compilation failed.");
    }
  }

  return {
    AvaShield: {
      abi: output.contracts["AvaShield.sol"]["AvaShield"].abi,
      bytecode: `0x${output.contracts["AvaShield.sol"]["AvaShield"].evm.bytecode.object}`,
    },
    AvaShieldCertificate: {
      abi: output.contracts["AvaShieldCertificate.sol"]["AvaShieldCertificate"].abi,
      bytecode: `0x${output.contracts["AvaShieldCertificate.sol"]["AvaShieldCertificate"].evm.bytecode.object}`,
    },
    AvaShieldV2: {
      abi: output.contracts["AvaShieldV2.sol"]["AvaShieldV2"].abi,
      bytecode: `0x${output.contracts["AvaShieldV2.sol"]["AvaShieldV2"].evm.bytecode.object}`,
    },
    ...(includeMocks
      ? {
          ReentrantAttacker: {
            abi: output.contracts["mocks/ReentrantAttacker.sol"]["ReentrantAttacker"].abi,
            bytecode: `0x${output.contracts["mocks/ReentrantAttacker.sol"]["ReentrantAttacker"].evm.bytecode.object}`,
          },
        }
      : {}),
  };
}
