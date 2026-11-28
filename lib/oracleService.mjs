import { ethers } from "ethers";
import { PAKISTAN_CITIES } from "../src/constants/climateData.js";
import {
  CONTRACT_ADDRESS,
  CONTRACT_ABI,
  FUJI_NETWORK,
} from "../src/contractConfig.js";
import {
  buildOracleRequestMessage,
  verifyWalletChallenge,
} from "./apiSecurity.mjs";

const FUJI_CHAIN_ID = 43113;
const MAX_ATTESTATION_VALIDITY_SEC = 3600; // Matches AvaShieldV2.MAX_ATTESTATION_AGE
const MAX_CLOCK_SKEW_SEC = 300; // Matches AvaShieldV2 +5m tolerance
const RECENT_INTERVAL_GRACE_SEC = 1800; // Bridges Open-Meteo 15m interval vs fresh policy creation

const FUJI_RPCS = [
  process.env.FUJI_RPC_URL,
  "https://avalanche-fuji-c-chain-rpc.publicnode.com",
  ...FUJI_NETWORK.rpcUrls,
  "https://avalanche-fuji.drpc.org",
].filter(Boolean);

function createHttpError(message, statusCode, details) {
  const err = new Error(message);
  err.statusCode = statusCode;
  if (details) err.details = details;
  return err;
}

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

function isValidCoordinatePair(lat, lon) {
  return (
    typeof lat === "number" &&
    typeof lon === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  );
}

function assertCoordinatesMatchClient(resolvedLat, resolvedLon, clientLat, clientLon) {
  if (typeof clientLat === "number" && typeof clientLon === "number") {
    if (!isValidCoordinatePair(clientLat, clientLon)) {
      throw createHttpError("Client-supplied coordinates are outside Earth bounds.", 400);
    }
    if (
      Math.abs(clientLat - resolvedLat) > 0.15 ||
      Math.abs(clientLon - resolvedLon) > 0.15
    ) {
      throw createHttpError(
        `Requested coordinates (${clientLat}, ${clientLon}) do not match policy's insured coordinates (${resolvedLat}, ${resolvedLon}).`,
        400
      );
    }
  }
}

export async function verifyPolicyCoordinates(
  cityName,
  fallbackLat,
  fallbackLon,
  fetchFn = fetch
) {
  const cleanName = String(cityName || "").trim();
  const matched = PAKISTAN_CITIES.find(
    (c) => c.name.toLowerCase() === cleanName.toLowerCase()
  );
  if (matched) {
    assertCoordinatesMatchClient(matched.lat, matched.lon, fallbackLat, fallbackLon);
    return {
      lat: matched.lat,
      lon: matched.lon,
      matchedCity: matched.name,
      coordSource: "oracle-region-registry",
    };
  }

  const coordMatch = cleanName.match(
    /[([]\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*[)\]]/
  );
  if (coordMatch) {
    const lat = Number(coordMatch[1]);
    const lon = Number(coordMatch[2]);
    if (!isValidCoordinatePair(lat, lon)) {
      throw createHttpError(
        `On-chain policy coordinates out of bounds in "${cleanName}".`,
        400
      );
    }
    assertCoordinatesMatchClient(lat, lon, fallbackLat, fallbackLon);
    return {
      lat,
      lon,
      matchedCity: cleanName,
      coordSource: "onchain-policy-coordinates",
    };
  }

  const strippedPlace = cleanName.replace(/\s*\(GPS\)\s*$/i, "").trim();
  if (strippedPlace && !strippedPlace.toLowerCase().includes("location")) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(strippedPlace)}&count=1&language=en&format=json`;
      const res = await fetchFn(url, { signal: controller.signal });
      clearTimeout(timer);
      if (res.ok) {
        const geo = await res.json();
        const top = Array.isArray(geo?.results) ? geo.results[0] : null;
        if (top && isValidCoordinatePair(top.latitude, top.longitude)) {
          assertCoordinatesMatchClient(top.latitude, top.longitude, fallbackLat, fallbackLon);
          return {
            lat: Number(top.latitude.toFixed(4)),
            lon: Number(top.longitude.toFixed(4)),
            matchedCity: `${top.name} (${top.country_code || "Global"})`,
            coordSource: "open-meteo-geocoding-verified",
          };
        }
      }
    } catch {
      // Fall through cleanly if geocoder times out
    }
  }

  throw createHttpError(
    `Policy location "${cityName}" lacks verifiable on-chain coordinates or a geocodable hub; unverified client coordinate overrides are rejected.`,
    400
  );
}

export function parseOpenMeteoUtcTimestamp(timeStr) {
  if (!timeStr || typeof timeStr !== "string") return NaN;
  const hasZone = /[Zz]|[+-]\d{2}:?\d{2}$/.test(timeStr);
  const iso = hasZone ? timeStr : `${timeStr}:00Z`.replace(/:00:00Z$/, ":00Z");
  const normalized = hasZone ? timeStr : timeStr.length === 16 ? `${timeStr}:00Z` : `${timeStr}Z`;
  const ms = Date.parse(hasZone ? iso : normalized);
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : NaN;
}

async function fetchLiveOpenMeteoObservation(lat, lon, fetchFn = fetch) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);
  try {
    const url = new URL("https://api.open-meteo.com/v1/forecast");
    url.searchParams.set("latitude", String(lat));
    url.searchParams.set("longitude", String(lon));
    url.searchParams.set("current", "temperature_2m,precipitation,relative_humidity_2m,wind_speed_10m");
    url.searchParams.set("hourly", "temperature_2m,precipitation");
    url.searchParams.set("past_days", "2");
    url.searchParams.set("forecast_days", "1");
    url.searchParams.set("timezone", "GMT");

    const res = await fetchFn(url.toString(), { signal: controller.signal });
    if (!res.ok) {
      throw createHttpError(`Open-Meteo HTTP ${res.status}`, 502);
    }
    const data = await res.json();
    const current = data?.current;
    if (!current || typeof current.time !== "string") {
      throw createHttpError("Open-Meteo returned invalid or empty current observation.", 502);
    }

    if (
      typeof data.latitude !== "number" ||
      typeof data.longitude !== "number" ||
      Math.abs(data.latitude - lat) > 0.5 ||
      Math.abs(data.longitude - lon) > 0.5
    ) {
      throw createHttpError(
        `Upstream weather coordinates (${data.latitude}, ${data.longitude}) diverged from requested site (${lat}, ${lon}).`,
        502
      );
    }

    const feedObservedTimestamp = parseOpenMeteoUtcTimestamp(current.time);
    if (!Number.isFinite(feedObservedTimestamp)) {
      throw createHttpError(`Malformed Open-Meteo timestamp: "${current.time}"`, 502);
    }

    const hourlyTimes = Array.isArray(data?.hourly?.time) ? data.hourly.time : [];
    const hourlyRain = Array.isArray(data?.hourly?.precipitation) ? data.hourly.precipitation : [];
    const hourlyTemp = Array.isArray(data?.hourly?.temperature_2m) ? data.hourly.temperature_2m : [];
    const hourlyObservations = [];
    for (let i = 0; i < hourlyTimes.length; i++) {
      const ts = parseOpenMeteoUtcTimestamp(hourlyTimes[i]);
      if (Number.isFinite(ts) && ts <= feedObservedTimestamp) {
        hourlyObservations.push({
          timestamp: ts,
          precipitation: typeof hourlyRain[i] === "number" ? hourlyRain[i] : 0,
          temperature: typeof hourlyTemp[i] === "number" ? hourlyTemp[i] : null,
        });
      }
    }

    return {
      temperature: current.temperature_2m,
      precipitation: current.precipitation,
      hourlyObservations,
      humidity: current.relative_humidity_2m,
      windSpeed: current.wind_speed_10m,
      feedObservedAtIso: current.time.endsWith("Z") ? current.time : `${current.time}Z`,
      feedObservedTimestamp,
      gridLat: data.latitude,
      gridLon: data.longitude,
      elevation: data.elevation,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function getOracleHealthStatus({
  contractAddress = process.env.VITE_AVASHIELD_CONTRACT_ADDRESS || CONTRACT_ADDRESS,
  oraclePrivateKey = process.env.ORACLE_PRIVATE_KEY,
  allowSimulation = process.env.ALLOW_TEST_SIMULATION === "true",
} = {}) {
  let signerAddress = "";
  if (oraclePrivateKey) {
    try {
      signerAddress = new ethers.Wallet(oraclePrivateKey.trim()).address;
    } catch {
      signerAddress = "";
    }
  }

  const simAllowlist = (process.env.SIMULATION_ALLOWED_ADDRESSES || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  return {
    status: signerAddress ? "operational" : "misconfigured",
    oracleSigner: signerAddress,
    chainId: FUJI_CHAIN_ID,
    contractAddress,
    attestationValiditySeconds: MAX_ATTESTATION_VALIDITY_SEC,
    allowSimulation,
    simulationRestrictedToAllowlist: simAllowlist.length > 0,
    sourceProvider: "https://api.open-meteo.com",
    supportedRegions: PAKISTAN_CITIES.map((c) => ({
      name: c.name,
      lat: c.lat,
      lon: c.lon,
      region: c.region,
    })),
    keyExposureGuard: "ORACLE_PRIVATE_KEY stays strictly server-side",
    checkedAtIso: new Date().toISOString(),
  };
}

export async function generateOracleAttestationPayload({
  policyId,
  mode = "live",
  simulatedObservedValue,
  lat,
  lon,
  authSignature,
  authTimestamp,
  requireAuth = false,
  chainId = FUJI_CHAIN_ID,
  contractAddress = process.env.VITE_AVASHIELD_CONTRACT_ADDRESS || CONTRACT_ADDRESS,
  oraclePrivateKey = process.env.ORACLE_PRIVATE_KEY,
  allowSimulation = process.env.ALLOW_TEST_SIMULATION === "true",
  weatherFetchFn = fetch,
  geocodeFetchFn = fetch,
  rpcQueryFn,
  nowFn = () => Math.floor(Date.now() / 1000),
}) {
  if (!oraclePrivateKey) {
    throw createHttpError(
      "Oracle signer key is not configured on the server (ORACLE_PRIVATE_KEY).",
      503
    );
  }

  if (mode !== "live" && mode !== "simulate") {
    throw createHttpError("Invalid oracle mode. Expected 'live' or 'simulate'.", 400);
  }

  if (simulatedObservedValue !== undefined && simulatedObservedValue !== null) {
    const numSim = Number(simulatedObservedValue);
    if (!Number.isFinite(numSim) || numSim < 0 || numSim > 500) {
      throw createHttpError(
        "simulatedObservedValue must be a finite number between 0 and 500.",
        400
      );
    }
  }

  if (
    !contractAddress ||
    contractAddress === "0x0000000000000000000000000000000000000000"
  ) {
    throw createHttpError("AvaShieldV2 contract address is not configured.", 503);
  }

  const parsedPolicyId = Number(policyId);
  if (!Number.isInteger(parsedPolicyId) || parsedPolicyId <= 0) {
    throw createHttpError("Valid positive integer policyId is required.", 400);
  }

  const queryChain = rpcQueryFn || withFujiProvider;
  const { policy, checkUsedDigest } = await queryChain(async (provider) => {
    const contract = new ethers.Contract(contractAddress, CONTRACT_ABI, provider);
    const pol = await contract.policies(BigInt(parsedPolicyId));
    return {
      policy: pol,
      checkUsedDigest: (digest) => contract.usedAttestations(digest),
    };
  });

  if (!policy || Number(policy.id) === 0) {
    throw createHttpError(`Policy #${parsedPolicyId} does not exist on-chain.`, 404);
  }
  if (!policy.active || policy.claimed || policy.expired) {
    throw createHttpError(`Policy #${parsedPolicyId} is no longer active.`, 409);
  }

  const nowSec = nowFn();
  const createdAt = Number(policy.createdAt);
  const expiresAt = Number(policy.expiresAt);
  if (nowSec > expiresAt) {
    throw createHttpError(`Policy #${parsedPolicyId} has expired.`, 409);
  }

  if (requireAuth) {
    verifyWalletChallenge({
      expectedAddress: policy.holder,
      message: buildOracleRequestMessage({
        policyId: parsedPolicyId,
        mode,
        authTimestamp,
      }),
      signature: authSignature,
      authTimestamp,
      nowSec,
    });
  }

  const threshold = Number(policy.threshold);
  const isRain = String(policy.hazardType).toLowerCase().includes("rain");
  const isSimulated = mode === "simulate";

  const coords = await verifyPolicyCoordinates(
    policy.city,
    typeof lat === "number" ? lat : undefined,
    typeof lon === "number" ? lon : undefined,
    geocodeFetchFn
  );

  let observedValue;
  let observedTimestamp = nowSec;
  let feedObservedTimestamp = nowSec;
  let feedObservedAtIso = new Date(nowSec * 1000).toISOString();
  let source;
  let dataSourceHash;
  let readingDetails = null;

  if (isSimulated) {
    if (!allowSimulation) {
      throw createHttpError("Controlled TEST SIMULATION mode is disabled.", 403);
    }
    const simAllowlist = (process.env.SIMULATION_ALLOWED_ADDRESSES || "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (
      simAllowlist.length > 0 &&
      !simAllowlist.includes(String(policy.holder || "").toLowerCase())
    ) {
      throw createHttpError(
        "Wallet is not authorized on SIMULATION_ALLOWED_ADDRESSES.",
        403
      );
    }
    const requestedVal = Number(simulatedObservedValue);
    observedValue =
      Number.isFinite(requestedVal) && requestedVal >= threshold
        ? Math.ceil(requestedVal)
        : threshold + 10;
    source =
      "TEST SIMULATION (Controlled Fuji Judge Demo — NOT Genuine Open-Meteo Weather)";
    dataSourceHash = ethers.keccak256(
      ethers.toUtf8Bytes(
        `AVASHIELD_TEST_SIMULATION:${parsedPolicyId}:${coords.lat},${coords.lon}:${observedValue}:${observedTimestamp}`
      )
    );
  } else {
    const reading = await fetchLiveOpenMeteoObservation(
      coords.lat,
      coords.lon,
      weatherFetchFn
    );
    feedObservedTimestamp = reading.feedObservedTimestamp;
    feedObservedAtIso = reading.feedObservedAtIso;

    if (feedObservedTimestamp > nowSec + MAX_CLOCK_SKEW_SEC) {
      throw createHttpError(
        `Upstream Open-Meteo timestamp (${feedObservedAtIso}) lies in the future relative to oracle clock.`,
        502
      );
    }
    if (nowSec - feedObservedTimestamp > MAX_ATTESTATION_VALIDITY_SEC) {
      throw createHttpError(
        `Upstream Open-Meteo observation (${feedObservedAtIso}) is stale (> ${MAX_ATTESTATION_VALIDITY_SEC}s old).`,
        502
      );
    }

    if (feedObservedTimestamp < createdAt) {
      if (createdAt - feedObservedTimestamp <= RECENT_INTERVAL_GRACE_SEC && nowSec >= createdAt) {
        observedTimestamp = Math.min(nowSec, expiresAt);
      } else {
        throw createHttpError(
          `Latest Open-Meteo reading (${feedObservedAtIso}) precedes policy activation timestamp.`,
          409
        );
      }
    } else {
      observedTimestamp = Math.min(feedObservedTimestamp, nowSec, expiresAt);
    }

    let rawValue = isRain ? reading.precipitation : reading.temperature;
    let observationMetric = isRain ? "current-observed-mm" : "current-observed-C";

    // For Heavy Rainfall policies, evaluate 24h cumulative observed rainfall strictly inside [createdAt, feedObservedTimestamp]
    if (isRain && Array.isArray(reading.hourlyObservations) && reading.hourlyObservations.length > 0) {
      const windowStart = Math.max(createdAt, feedObservedTimestamp - 86400);
      const rain24h = reading.hourlyObservations
        .filter((h) => h.timestamp >= windowStart && h.timestamp <= feedObservedTimestamp)
        .reduce((sum, h) => sum + (Number(h.precipitation) || 0), 0);
      const rounded24h = Number(rain24h.toFixed(2));
      if (typeof rawValue !== "number" || rounded24h >= rawValue) {
        rawValue = rounded24h;
        observationMetric = "24h-cumulative-observed-mm";
      }
    }

    if (typeof rawValue !== "number" || Number.isNaN(rawValue)) {
      throw createHttpError("Open-Meteo returned invalid numeric observation.", 502);
    }

    observedValue = Math.floor(rawValue);
    readingDetails = {
      observedValue: rawValue,
      integerAttestedValue: observedValue,
      observationMetric,
      threshold,
      feedObservedAtIso,
      coordinates: { lat: coords.lat, lon: coords.lon, gridLat: reading.gridLat, gridLon: reading.gridLon },
      coordSource: coords.coordSource,
      source: "Open-Meteo Weather API (UTC Verified)",
    };

    if (observedValue < threshold) {
      throw createHttpError(
        `Live Open-Meteo observation (${rawValue}${isRain ? " mm (24h observed)" : "°C"} at ${feedObservedAtIso}) has not breached policy threshold (${threshold}${isRain ? " mm" : "°C"}).`,
        422,
        readingDetails
      );
    }

    source = `Open-Meteo Weather API · UTC ${feedObservedAtIso} (Grid ${reading.gridLat}, ${reading.gridLon})`;
    dataSourceHash = ethers.keccak256(
      ethers.toUtf8Bytes(
        `OPEN_METEO_VERIFIED:${coords.lat},${coords.lon}:${reading.gridLat},${reading.gridLon}:${feedObservedAtIso}:${rawValue}`
      )
    );
  }

  const signed = await signOracleAttestation(oraclePrivateKey.trim(), {
    chainId,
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

  if (typeof checkUsedDigest === "function") {
    const alreadyUsed = await checkUsedDigest(signed.ethSignedHash);
    if (alreadyUsed) {
      throw createHttpError(
        `Duplicate attestation prevented: digest ${signed.ethSignedHash} already settled on-chain.`,
        409
      );
    }
  }

  const validUntil = observedTimestamp + MAX_ATTESTATION_VALIDITY_SEC;

  return {
    policyId: parsedPolicyId,
    eventType: isSimulated ? "TEST_SIMULATION" : "VERIFIED_LIVE_OBSERVATION",
    simulationNotice: isSimulated
      ? "TEST SIMULATION — Controlled synthetic event for evaluation only, NOT a genuine meteorological measurement."
      : null,
    observedValue,
    observedTimestamp,
    feedObservedTimestamp,
    feedObservedAtIso,
    validityWindow: {
      issuedAt: nowSec,
      observedTimestamp,
      validUntil,
      validUntilIso: new Date(validUntil * 1000).toISOString(),
      maxAgeSeconds: MAX_ATTESTATION_VALIDITY_SEC,
    },
    coordinates: coords,
    dataSourceHash,
    isSimulated,
    source,
    ...signed,
  };
}
