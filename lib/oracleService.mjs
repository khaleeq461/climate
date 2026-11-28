import { ethers } from "ethers";
import { PAKISTAN_CITIES } from "../src/constants/climateData.js";
import {
  CONTRACT_ADDRESS,
  CONTRACT_ABI,
  FUJI_NETWORK,
} from "../src/contractConfig.js";

const FUJI_CHAIN_ID = 43113;
const FUJI_RPCS = [
  process.env.FUJI_RPC_URL,
  "https://avalanche-fuji-c-chain-rpc.publicnode.com",
  ...FUJI_NETWORK.rpcUrls,
  "https://avalanche-fuji.drpc.org",
].filter(Boolean);

async function withFujiProvider(fn) {
  const net = ethers.Network.from(FUJI_CHAIN_ID);
  let lastErr;
  for (const url of FUJI_RPCS) {
    try {
      const provider = new ethers.JsonRpcProvider(url, net, {
        staticNetwork: net,
        batchMaxCount: 1,
      });
      return await fn(provider);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error("Unable to reach Avalanche Fuji RPC.");
}

export function buildAttestationMessageHash({
  chainId = FUJI_CHAIN_ID,
  contractAddress,
  policyId,
  holder,
  city,
  hazardType,
  observedValue,
  observedTimestamp,
  dataSourceHash,
  isSimulated,
}) {
  return ethers.solidityPackedKeccak256(
    [
      "uint256",
      "address",
      "uint256",
      "address",
      "string",
      "string",
      "uint256",
      "uint256",
      "bytes32",
      "bool",
    ],
    [
      BigInt(chainId),
      contractAddress,
      BigInt(policyId),
      holder,
      city,
      hazardType,
      BigInt(observedValue),
      BigInt(observedTimestamp),
      dataSourceHash,
      Boolean(isSimulated),
    ]
  );
}

export async function signOracleAttestation(oraclePrivateKey, params) {
  const wallet = new ethers.Wallet(oraclePrivateKey);
  const messageHash = buildAttestationMessageHash(params);
  const signature = await wallet.signMessage(ethers.getBytes(messageHash));
  const ethSignedHash = ethers.hashMessage(ethers.getBytes(messageHash));
  return {
    oracleSigner: wallet.address,
    messageHash,
    ethSignedHash,
    signature,
  };
}

function findCoordinatesForPolicyCity(cityName, fallbackLat, fallbackLon) {
  const matched = PAKISTAN_CITIES.find(
    (c) => c.name.toLowerCase() === String(cityName).toLowerCase()
  );
  if (matched) {
    return { lat: matched.lat, lon: matched.lon, matchedCity: matched.name };
  }
  const coordMatch = String(cityName).match(/\((-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)\)/);
  if (coordMatch) {
    return {
      lat: Number(coordMatch[1]),
      lon: Number(coordMatch[2]),
      matchedCity: cityName,
    };
  }
  if (
    typeof fallbackLat === "number" &&
    typeof fallbackLon === "number" &&
    Number.isFinite(fallbackLat) &&
    Number.isFinite(fallbackLon)
  ) {
    return { lat: fallbackLat, lon: fallbackLon, matchedCity: cityName };
  }
  return null;
}

async function fetchLiveOpenMeteoObservation(lat, lon) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,precipitation&timezone=auto`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);
    const data = await res.json();
    const current = data?.current;
    if (!current) throw new Error("Open-Meteo returned no current reading");
    return {
      temperature: current.temperature_2m,
      precipitation: current.precipitation,
      observedAtIso: current.time || new Date().toISOString(),
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function generateOracleAttestationPayload({
  policyId,
  mode = "live",
  simulatedObservedValue,
  lat,
  lon,
  contractAddress = process.env.VITE_AVASHIELD_CONTRACT_ADDRESS || CONTRACT_ADDRESS,
  oraclePrivateKey = process.env.ORACLE_PRIVATE_KEY || process.env.PRIVATE_KEY,
  allowSimulation = process.env.ALLOW_TEST_SIMULATION !== "false",
}) {
  if (!oraclePrivateKey) {
    const err = new Error(
      "Oracle signer key is not configured on the server (ORACLE_PRIVATE_KEY)."
    );
    err.statusCode = 503;
    throw err;
  }

  if (
    !contractAddress ||
    contractAddress === "0x0000000000000000000000000000000000000000"
  ) {
    const err = new Error("AvaShieldV2 contract address is not configured.");
    err.statusCode = 503;
    throw err;
  }

  const parsedPolicyId = Number(policyId);
  if (!Number.isInteger(parsedPolicyId) || parsedPolicyId <= 0) {
    const err = new Error("Valid positive integer policyId is required.");
    err.statusCode = 400;
    throw err;
  }

  const policy = await withFujiProvider(async (provider) => {
    const contract = new ethers.Contract(contractAddress, CONTRACT_ABI, provider);
    return contract.policies(BigInt(parsedPolicyId));
  });

  if (!policy || Number(policy.id) === 0) {
    const err = new Error(`Policy #${parsedPolicyId} does not exist on-chain.`);
    err.statusCode = 404;
    throw err;
  }
  if (!policy.active || policy.claimed || policy.expired) {
    const err = new Error(`Policy #${parsedPolicyId} is no longer active.`);
    err.statusCode = 409;
    throw err;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (nowSec > Number(policy.expiresAt)) {
    const err = new Error(`Policy #${parsedPolicyId} has expired.`);
    err.statusCode = 409;
    throw err;
  }

  const threshold = Number(policy.threshold);
  const isRain = String(policy.hazardType).toLowerCase().includes("rain");
  const isSimulated = mode === "simulate";

  let observedValue;
  let observedTimestamp = nowSec;
  let source;
  let dataSourceHash;

  if (isSimulated) {
    if (!allowSimulation) {
      const err = new Error("Controlled test simulations are disabled.");
      err.statusCode = 403;
      throw err;
    }
    const requestedVal = Number(simulatedObservedValue);
    observedValue =
      Number.isFinite(requestedVal) && requestedVal >= threshold
        ? Math.ceil(requestedVal)
        : threshold + 10;
    source = "Controlled Fuji Test Simulation (Oracle-Signed)";
    dataSourceHash = ethers.keccak256(
      ethers.toUtf8Bytes(
        `AVASHIELD_TEST_SIMULATION:${parsedPolicyId}:${observedValue}:${observedTimestamp}`
      )
    );
  } else {
    const coords = findCoordinatesForPolicyCity(policy.city, lat, lon);
    if (!coords) {
      const err = new Error(
        `Coordinates unavailable for city "${policy.city}". Pass lat/lon for GPS policies.`
      );
      err.statusCode = 400;
      throw err;
    }
    const reading = await fetchLiveOpenMeteoObservation(coords.lat, coords.lon);
    const rawValue = isRain ? reading.precipitation : reading.temperature;
    if (typeof rawValue !== "number" || Number.isNaN(rawValue)) {
      const err = new Error("Open-Meteo returned invalid observation value.");
      err.statusCode = 502;
      throw err;
    }
    observedValue = Math.floor(rawValue);
    if (observedValue < threshold) {
      const err = new Error(
        `Live Open-Meteo observation (${rawValue}${isRain ? " mm" : "°C"}) has not breached policy threshold (${threshold}${isRain ? " mm" : "°C"}).`
      );
      err.statusCode = 422;
      err.details = {
        observedValue: rawValue,
        threshold,
        observedAtIso: reading.observedAtIso,
        source: "Open-Meteo Live Weather API",
      };
      throw err;
    }
    source = `Open-Meteo Live Weather API (${reading.observedAtIso})`;
    dataSourceHash = ethers.keccak256(
      ethers.toUtf8Bytes(
        `OPEN_METEO_VERIFIED:${coords.lat},${coords.lon}:${reading.observedAtIso}:${rawValue}`
      )
    );
  }

  const signed = await signOracleAttestation(oraclePrivateKey.trim(), {
    chainId: FUJI_CHAIN_ID,
    contractAddress,
    policyId: parsedPolicyId,
    holder: policy.holder,
    city: policy.city,
    hazardType: policy.hazardType,
    observedValue,
    observedTimestamp,
    dataSourceHash,
    isSimulated,
  });

  return {
    policyId: parsedPolicyId,
    observedValue,
    observedTimestamp,
    dataSourceHash,
    isSimulated,
    source,
    ...signed,
  };
}
