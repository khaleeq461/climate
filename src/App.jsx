import { useCallback, useEffect, useRef, useState } from "react";
import { ethers } from "ethers";
import { Info, FlaskConical, AlertTriangle } from "lucide-react";
import {
  CERTIFICATE_ABI,
  CERTIFICATE_CONTRACT_ADDRESS,
  CONTRACT_ABI,
  CONTRACT_ADDRESS,
  FUJI_NETWORK,
} from "./contractConfig";
import {
  ACTUARIAL_LIMITS,
  HAZARD_TYPES,
  PAKISTAN_CITIES,
  getActuarialTerms,
} from "./constants/climateData";
import {
  analyzeCityWeather,
  fetchCityForecast,
  resolveUserLocationDetails,
} from "./utils/weatherAnalyzer";
import Navbar from "./components/Navbar";
import LandingHome from "./components/LandingHome";
import MarketplaceView from "./components/MarketplaceView";
import DashboardView from "./components/DashboardView";
import TelemetryPoolView from "./components/TelemetryPoolView";
import ArchitectureView from "./components/ArchitectureView";
import JudgeGuideView from "./components/JudgeGuideView";
import RiskPoolView from "./components/RiskPoolView";
import ToastNotification from "./components/ToastNotification";
import Footer from "./components/Footer";

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";
const FUJI_CHAIN_ID_NUM = 43113;
const ONE_DAY_SEC = 86400;
const FUJI_NETWORK_CONFIG = ethers.Network.from(FUJI_CHAIN_ID_NUM);
const FUJI_READ_RPCS = [
  "https://avalanche-fuji-c-chain-rpc.publicnode.com",
  ...FUJI_NETWORK.rpcUrls,
  "https://avalanche-fuji.drpc.org",
];

function createReadProvider(rpcUrl) {
  return new ethers.JsonRpcProvider(rpcUrl, FUJI_NETWORK_CONFIG, {
    staticNetwork: FUJI_NETWORK_CONFIG,
    batchMaxCount: 1,
  });
}

async function queryFujiWithFallback(fn) {
  let lastErr;
  for (const rpcUrl of FUJI_READ_RPCS) {
    try {
      const provider = createReadProvider(rpcUrl);
      return await fn(provider);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error("Unable to reach Avalanche Fuji RPC.");
}

function isUserRejection(err) {
  return (
    err?.code === 4001 ||
    err?.code === "ACTION_REJECTED" ||
    err?.info?.error?.code === 4001 ||
    err?.cause?.code === 4001
  );
}

function isChainNotAddedError(err) {
  return (
    err?.code === 4902 ||
    err?.data?.originalError?.code === 4902 ||
    err?.cause?.code === 4902 ||
    err?.info?.error?.code === 4902
  );
}

const CONTRACT_ERROR_MESSAGES = {
  NotPolicyOwner: "Only the policy owner wallet can claim this policy payout.",
  ThresholdBelowActuarialFloor:
    "Trigger threshold is below the actuarial minimum (35°C for Heat, 30mm for Rain).",
  MaxSinglePolicyExposureExceeded:
    "Coverage exceeds the 80% single-policy exposure cap relative to the pool.",
  MaxPoolUtilizationExceeded:
    "Pool utilization exceeds the 90% solvency reserve cap. Lower premium or fund the pool.",
  InsufficientFreeLiquidity:
    "Insufficient unreserved pool liquidity for this policy payout.",
  PolicyHasExpired: "This policy has passed its expiration timestamp.",
  PolicyNotActive: "This policy is no longer active.",
  AttestationAlreadyUsed:
    "This oracle attestation digest has already been used.",
  AttestationExpired: "Oracle attestation has expired (older than 1 hour).",
  InvalidOracleSignature:
    "Oracle signature rejected (signer missing ORACLE_ROLE on-chain).",
  EnforcedPause: "Protocol is emergency-paused by contract governance.",
  SoulboundCertificateNonTransferable:
    "Soulbound Policy & Claim NFTs cannot be transferred.",
};

function parseEthersError(err) {
  if (!err) return "Transaction failed.";
  if (isUserRejection(err)) {
    return "Request rejected in MetaMask.";
  }

  const revertName = err?.revert?.name || err?.info?.errorName;
  if (revertName && CONTRACT_ERROR_MESSAGES[revertName]) {
    return CONTRACT_ERROR_MESSAGES[revertName];
  }

  const nestedMessage =
    err?.reason ||
    err?.data?.message ||
    err?.error?.data?.message ||
    err?.error?.message ||
    err?.info?.error?.data?.message ||
    err?.info?.error?.message ||
    err?.shortMessage ||
    err?.message ||
    "";

  for (const [errName, friendlyMsg] of Object.entries(CONTRACT_ERROR_MESSAGES)) {
    if (String(nestedMessage).includes(errName)) {
      return friendlyMsg;
    }
  }

  const lower = String(nestedMessage).toLowerCase();
  if (
    lower.includes("could not coalesce error") ||
    err?.code === -32603 ||
    err?.error?.code === -32603 ||
    lower.includes("429") ||
    lower.includes("1015")
  ) {
    return "MetaMask's Avalanche Fuji RPC (api.avax-test.network) is rate-limited (-32603). In MetaMask → Networks → Avalanche Fuji, switch RPC URL to https://avalanche-fuji-c-chain-rpc.publicnode.com and retry.";
  }

  return nestedMessage || "Transaction failed.";
}

const LIVE_LOCATION_STORAGE_KEY = "avashield_live_location";
const WALLET_DISCONNECTED_KEY = "avashield_wallet_disconnected";

function loadSavedLocation() {
  try {
    const raw = localStorage.getItem(LIVE_LOCATION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed.name === "string" &&
      typeof parsed.lat === "number" &&
      typeof parsed.lon === "number"
    ) {
      return parsed;
    }
  } catch {
    return null;
  }
  return null;
}

function formatClockTime() {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export default function App() {
  const isContractConfigured =
    Boolean(CONTRACT_ADDRESS) &&
    CONTRACT_ADDRESS.toLowerCase() !== ZERO_ADDRESS.toLowerCase();

  const [activeTab, setActiveTab] = useState("home");

  const [account, setAccount] = useState("");
  const [walletBalance, setWalletBalance] = useState("0");
  const [walletLabel, setWalletLabel] = useState("MetaMask");
  const [chainId, setChainId] = useState("");

  const [poolStats, setPoolStats] = useState({
    poolBalance: "0",
    reservedLiability: "0",
    freeLiquidity: "0",
    activePolicies: 0,
    payoutsDisbursed: "0",
    isPaused: false,
  });
  const [policies, setPolicies] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [onChainEvents, setOnChainEvents] = useState([]);

  const activeProviderRef = useRef(null);
  const metamaskProviderRef = useRef(null);
  const txLockRef = useRef(false);

  // Interactive Demo Sandbox state
  const [sandboxMode, setSandboxMode] = useState(false);
  const [sandboxPoolBalance, setSandboxPoolBalance] = useState(0.5);
  const [sandboxPolicies, setSandboxPolicies] = useState([]);
  const [sandboxCerts, setSandboxCerts] = useState([]);
  const [sandboxNextId, setSandboxNextId] = useState(1);
  const [sandboxEvents, setSandboxEvents] = useState([]);

  // Live detected GPS city state
  const [detectedCity, setDetectedCity] = useState(() => loadSavedLocation());
  const [isLocating, setIsLocating] = useState(false);
  const monitoredCities = detectedCity
    ? [detectedCity, ...PAKISTAN_CITIES]
    : PAKISTAN_CITIES;

  // Buy form state
  const [selectedCity, setSelectedCity] = useState(
    () => loadSavedLocation()?.name || PAKISTAN_CITIES[0].name
  );
  const [selectedHazard, setSelectedHazard] = useState(HAZARD_TYPES[0].label);
  const [threshold, setThreshold] = useState(
    String(HAZARD_TYPES[0].defaultThreshold)
  );
  const [premium, setPremium] = useState("0.01");
  const [durationDays, setDurationDays] = useState(30);

  // Live weather state
  const [weatherByCity, setWeatherByCity] = useState({});
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState("");
  const [lastWeatherSync, setLastWeatherSync] = useState("");
  const [oracleStatus, setOracleStatus] = useState(null);

  // Transaction & UI loading state
  const [isConnecting, setIsConnecting] = useState(false);
  const [isFunding, setIsFunding] = useState(false);
  const [isBuying, setIsBuying] = useState(false);
  const [triggeringPolicyId, setTriggeringPolicyId] = useState(null);
  const [expiringPolicyId, setExpiringPolicyId] = useState(null);
  const [pinningTokenId, setPinningTokenId] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((nextToast) => {
    setToast(nextToast);
  }, []);

  useEffect(() => {
    if (!toast || toast.type === "pending") return undefined;
    const timer = setTimeout(() => setToast(null), 9000);
    return () => clearTimeout(timer);
  }, [toast]);

  const appendSandboxEvent = useCallback((entry) => {
    setSandboxEvents((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(16).slice(2, 7)}`,
        time: formatClockTime(),
        ...entry,
      },
      ...prev.slice(0, 15),
    ]);
  }, []);

  const formatWeatherEntry = useCallback(
    (w) => ({
      lat: w.lat,
      lon: w.lon,
      elevation: w.elevation,
      temperature: w.temperature,
      apparentTemperature: w.apparentTemperature,
      humidity: w.humidity,
      precipitation: w.precipitation,
      precipitation24h: w.precipitation24h,
      rain: w.rain,
      windSpeed: w.windSpeed,
      pressure: w.pressure,
      observedAtIso: w.observedAtIso,
      observedAtUnix: w.observedAtUnix,
      timezone: w.timezone,
      sourceAttribution: w.sourceAttribution,
      historical: w.historical,
      historicalHourly: w.historicalHourly,
      daily: w.daily,
      dataBoundary: w.dataBoundary,
    }),
    []
  );

  const fetchOracleHealth = useCallback(async () => {
    try {
      const res = await fetch("/api/oracle-attest");
      const ct = res.headers.get("content-type") || "";
      if (res.ok && ct.includes("application/json")) {
        const data = await res.json();
        setOracleStatus(data);
      }
    } catch {
      // Optional serverless status in pure static builds
    }
  }, []);

  const fetchAllWeather = useCallback(async () => {
    setWeatherLoading(true);
    setWeatherError("");
    const citiesToFetch = detectedCity
      ? [detectedCity, ...PAKISTAN_CITIES]
      : PAKISTAN_CITIES;
    try {
      const results = await Promise.allSettled(
        citiesToFetch.map((city) => fetchCityForecast(city))
      );

      const nextWeather = {};
      let successCount = 0;
      for (const item of results) {
        if (item.status === "fulfilled") {
          successCount += 1;
          nextWeather[item.value.name] = formatWeatherEntry(item.value);
        }
      }

      if (successCount > 0) {
        setWeatherByCity((prev) => ({ ...prev, ...nextWeather }));
        setLastWeatherSync(formatClockTime());
      }
      if (successCount === 0) {
        setWeatherError(
          "Open-Meteo weather feed is temporarily unreachable. On-chain read features remain active."
        );
      } else if (successCount < citiesToFetch.length) {
        setWeatherError(
          "Some city weather stations failed to respond; showing available readings."
        );
      }
    } catch (err) {
      console.error("Failed to fetch Open-Meteo weather:", err);
      setWeatherError(
        "Unable to reach Open-Meteo weather telemetry right now."
      );
    } finally {
      setWeatherLoading(false);
    }
  }, [detectedCity, formatWeatherEntry]);

  const handleDetectLocation = useCallback(() => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      showToast({
        type: "error",
        title: "Geolocation Unsupported",
        message: "Your browser does not support live GPS location detection.",
      });
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          const cityObj = await resolveUserLocationDetails(latitude, longitude);
          const weatherData = await fetchCityForecast(cityObj);
          const weatherEntry = formatWeatherEntry(weatherData);
          const analysis = analyzeCityWeather(cityObj, weatherEntry);

          try {
            localStorage.setItem(
              LIVE_LOCATION_STORAGE_KEY,
              JSON.stringify(cityObj)
            );
          } catch {
            // Ignore storage errors
          }

          setDetectedCity(cityObj);
          setWeatherByCity((prev) => ({
            ...prev,
            [cityObj.name]: weatherEntry,
          }));
          setLastWeatherSync(formatClockTime());
          setSelectedCity(cityObj.name);
          setSelectedHazard(analysis.suggestedHazard);
          setThreshold(String(analysis.suggestedThreshold));

          showToast({
            type: "success",
            title: `Live Location Detected: ${cityObj.name}`,
            message: `${weatherEntry.temperature ?? "--"}°C · Risk ${analysis.riskScore}/100 (${analysis.riskLevel})`,
          });
        } catch (err) {
          showToast({
            type: "error",
            title: "Location Weather Failed",
            message:
              err?.message ||
              "Could not load Open-Meteo telemetry for your coordinates.",
          });
        } finally {
          setIsLocating(false);
        }
      },
      (geoErr) => {
        setIsLocating(false);
        const msg =
          geoErr.code === 1
            ? "Location permission denied. Allow location access or select a city manually."
            : "Unable to acquire your current GPS position.";
        showToast({
          type: "error",
          title: "Location Detection Failed",
          message: msg,
        });
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }, [formatWeatherEntry, showToast]);

  const resolveInjectedProvider = useCallback(() => {
    if (metamaskProviderRef.current) {
      return { provider: metamaskProviderRef.current, label: "MetaMask" };
    }
    if (activeProviderRef.current) {
      return { provider: activeProviderRef.current, label: walletLabel };
    }
    const eth = window.ethereum;
    if (!eth) return { provider: null, label: "" };

    if (Array.isArray(eth.providers) && eth.providers.length > 0) {
      const mm = eth.providers.find(
        (p) => p.isMetaMask && !p.isAvalanche && !p.isCoreWallet
      );
      if (mm) {
        metamaskProviderRef.current = mm;
        return { provider: mm, label: "MetaMask" };
      }
      return { provider: eth.providers[0], label: "Browser Wallet" };
    }

    const label =
      eth.isAvalanche || eth.isCoreWallet
        ? "Core Wallet"
        : eth.isMetaMask
          ? "MetaMask"
          : "Browser Wallet";
    return { provider: eth, label };
  }, [walletLabel]);

  const refreshContractData = useCallback(
    async (userAddress) => {
      if (!isContractConfigured) {
        setPolicies([]);
        setCertificates([]);
        setOnChainEvents([]);
        return;
      }

      try {
        await queryFujiWithFallback(async (readProvider) => {
          const poolContract = new ethers.Contract(
            CONTRACT_ADDRESS,
            CONTRACT_ABI,
            readProvider
          );

          const [stats, latestBlock] = await Promise.all([
            poolContract.getPoolStats(),
            readProvider.getBlockNumber(),
          ]);

          setPoolStats({
            poolBalance: ethers.formatEther(stats.poolBalance),
            reservedLiability: ethers.formatEther(stats.reservedLiability),
            freeLiquidity: ethers.formatEther(stats.freeLiquidity),
            activePolicies: Number(stats.activePolicies),
            payoutsDisbursed: ethers.formatEther(stats.payoutsDisbursed),
            isPaused: Boolean(stats.isPaused),
          });

          // Chunk-scan last 10,000 blocks (~5.5h on Fuji) within RPC 2048-block per-query limit
          const queryLogsChunked = async (contract, filter, span = 10000, chunkSize = 2000) => {
            const startBlock = Math.max(0, latestBlock - span);
            const ranges = [];
            for (let b = startBlock; b <= latestBlock; b += chunkSize + 1) {
              ranges.push([b, Math.min(latestBlock, b + chunkSize)]);
            }
            const chunkResults = await Promise.all(
              ranges.map(([fromB, toB]) =>
                contract.queryFilter(filter, fromB, toB).catch(() => [])
              )
            );
            return chunkResults.flat();
          };

          const [fundedLogs, purchasedLogs, observationLogs, payoutLogs, expiredLogs] =
            await Promise.all([
              queryLogsChunked(poolContract, poolContract.filters.PoolFunded()),
              queryLogsChunked(poolContract, poolContract.filters.PolicyPurchased()),
              queryLogsChunked(poolContract, poolContract.filters.OracleObservationRecorded()),
              queryLogsChunked(poolContract, poolContract.filters.PayoutExecuted()),
              queryLogsChunked(poolContract, poolContract.filters.PolicyExpired()),
            ]);

          const mergedLogs = [
            ...fundedLogs.map((l) => ({
              id: `${l.transactionHash}-${l.index}`,
              type: "PoolFunded",
              blockNumber: l.blockNumber,
              txHash: l.transactionHash,
              summary: `+${ethers.formatEther(l.args.amount)} AVAX funded`,
            })),
            ...purchasedLogs.map((l) => ({
              id: `${l.transactionHash}-${l.index}`,
              type: "PolicyPurchased",
              blockNumber: l.blockNumber,
              txHash: l.transactionHash,
              summary: `Policy #${Number(l.args.policyId)} · ${l.args.city} (${ethers.formatEther(l.args.coverageAmount)} AVAX cover)`,
            })),
            ...observationLogs.map((l) => ({
              id: `${l.transactionHash}-${l.index}`,
              type: "OracleObservationRecorded",
              blockNumber: l.blockNumber,
              txHash: l.transactionHash,
              isSimulated: Boolean(l.args.isSimulated),
              summary: `Oracle Verified #${Number(l.args.policyId)} · Reading ${Number(l.args.observedValue)} (${l.args.isSimulated ? "Sim" : "Live"})`,
            })),
            ...payoutLogs.map((l) => ({
              id: `${l.transactionHash}-${l.index}`,
              type: "PayoutExecuted",
              blockNumber: l.blockNumber,
              txHash: l.transactionHash,
              holder: String(l.args.holder),
              isSimulated: Boolean(l.args.isSimulated),
              summary: `Policy #${Number(l.args.policyId)} · ${ethers.formatEther(l.args.payoutAmount)} AVAX paid (@ ${Number(l.args.observedValue)})`,
            })),
            ...expiredLogs.map((l) => ({
              id: `${l.transactionHash}-${l.index}`,
              type: "PolicyExpired",
              blockNumber: l.blockNumber,
              txHash: l.transactionHash,
              summary: `Policy #${Number(l.args.policyId)} expired · ${ethers.formatEther(l.args.releasedLiability)} AVAX released`,
            })),
          ].sort((a, b) => b.blockNumber - a.blockNumber);

          setOnChainEvents(mergedLogs);

          const targetUser = userAddress || account;
          if (targetUser) {
            const [rawPolicies, userBalWei] = await Promise.all([
              poolContract.getUserPolicies(targetUser),
              readProvider.getBalance(targetUser),
            ]);
            setWalletBalance(ethers.formatEther(userBalWei));

            const formattedPolicies = rawPolicies
              .map((p) => ({
                id: Number(p.id),
                holder: String(p.holder),
                city: String(p.city),
                hazardType: String(p.hazardType),
                threshold: Number(p.threshold),
                premium: ethers.formatEther(p.premium),
                payoutAmount: ethers.formatEther(p.payoutAmount),
                createdAt: Number(p.createdAt),
                expiresAt: Number(p.expiresAt),
                policyNftId: Number(p.policyNftId),
                claimNftId: Number(p.claimNftId),
                status: Number(p.status),
                active: Boolean(p.active),
                claimed: Boolean(p.claimed),
                expired: Boolean(p.expired),
              }))
              .sort((a, b) => b.id - a.id);
            setPolicies(formattedPolicies);

            if (CERTIFICATE_CONTRACT_ADDRESS) {
              const certContract = new ethers.Contract(
                CERTIFICATE_CONTRACT_ADDRESS,
                CERTIFICATE_ABI,
                readProvider
              );
              const [rawCerts, mintLogs] = await Promise.all([
                certContract.getCertificatesOfOwner(targetUser),
                queryLogsChunked(
                  certContract,
                  certContract.filters.CertificateMinted(null, null, targetUser)
                ),
              ]);

              const mintTxByTokenId = {};
              for (const ml of mintLogs) {
                mintTxByTokenId[Number(ml.args.tokenId)] = ml.transactionHash;
              }
              const payoutTxByPolicyId = {};
              for (const pl of payoutLogs) {
                payoutTxByPolicyId[Number(pl.args.policyId)] = pl.transactionHash;
              }

              const enrichedCerts = await Promise.all(
                rawCerts.map(async (c) => {
                  const tokenId = Number(c.tokenId);
                  let tokenUri = "";
                  let verifiedOnChain = false;
                  let currentOwner = targetUser;
                  let resolvedMetadata = null;

                  const [uriRes, verifyRes] = await Promise.allSettled([
                    certContract.tokenURI(BigInt(tokenId)),
                    certContract.verifyCertificate(BigInt(tokenId)),
                  ]);
                  if (uriRes.status === "fulfilled") {
                    tokenUri = uriRes.value;
                    if (tokenUri.startsWith("ipfs://")) {
                      const cidPath = tokenUri.replace("ipfs://", "");
                      for (const gw of [
                        `https://gateway.pinata.cloud/ipfs/${cidPath}`,
                        `https://ipfs.io/ipfs/${cidPath}`,
                      ]) {
                        try {
                          const metaRes = await fetch(gw);
                          if (metaRes.ok) {
                            resolvedMetadata = await metaRes.json();
                            break;
                          }
                        } catch {
                          // Try next gateway
                        }
                      }
                    }
                  }
                  if (verifyRes.status === "fulfilled") {
                    verifiedOnChain = Boolean(verifyRes.value.valid);
                    currentOwner = String(verifyRes.value.currentOwner);
                  }

                  const policyIdNum = Number(c.policyId);
                  const certTypeNum = Number(c.certType);
                  const linkedPolicy = formattedPolicies.find(
                    (p) => p.id === policyIdNum
                  );

                  return {
                    tokenId,
                    policyId: policyIdNum,
                    certType: certTypeNum,
                    city: String(c.city),
                    hazardType: String(c.hazardType),
                    threshold: Number(c.threshold),
                    amountAvax: ethers.formatEther(c.amountWei),
                    issuedAt: Number(c.issuedAt),
                    expiresAt: Number(c.expiresAt),
                    observedValue: Number(c.observedValue),
                    attestationHash: String(c.attestationHash),
                    soulbound: Boolean(c.soulbound),
                    isSimulated: Boolean(c.isSimulated),
                    verifiedOnChain,
                    currentOwner,
                    policyStatus: linkedPolicy
                      ? linkedPolicy.claimed
                        ? "Claimed"
                        : linkedPolicy.expired ||
                            Math.floor(Date.now() / 1000) > linkedPolicy.expiresAt
                          ? "Expired"
                          : "Active"
                      : "Verified",
                    payoutTxHash:
                      certTypeNum === 1
                        ? payoutTxByPolicyId[policyIdNum] || ""
                        : "",
                    tokenUri,
                    resolvedMetadata,
                    mintTxHash: mintTxByTokenId[tokenId] || "",
                  };
                })
              );

              setCertificates(enrichedCerts.sort((a, b) => b.tokenId - a.tokenId));
            }
          } else {
            setWalletBalance("0");
            setPolicies([]);
            setCertificates([]);
          }
        });
      } catch (err) {
        console.error("Contract refresh failed:", err);
      }
    },
    [account, isContractConfigured]
  );

  const switchToFuji = useCallback(
    async (explicitProvider) => {
      const targetProvider =
        explicitProvider || resolveInjectedProvider().provider;
      if (!targetProvider) {
        throw new Error("MetaMask is not installed.");
      }

      const currentChain = await targetProvider.request({
        method: "eth_chainId",
      });
      if (currentChain?.toLowerCase() === FUJI_NETWORK.chainId.toLowerCase()) {
        setChainId(currentChain);
        return;
      }

      try {
        await targetProvider.request({
          method: "wallet_switchEthereumChain",
          params: [{ chainId: FUJI_NETWORK.chainId }],
        });
      } catch (switchErr) {
        if (isChainNotAddedError(switchErr)) {
          await targetProvider.request({
            method: "wallet_addEthereumChain",
            params: [FUJI_NETWORK],
          });
        } else {
          throw switchErr;
        }
      }

      const updatedChainId = await targetProvider.request({
        method: "eth_chainId",
      });
      setChainId(updatedChainId);
    },
    [resolveInjectedProvider]
  );

  const handleSwitchNetwork = useCallback(async () => {
    try {
      await switchToFuji();
      await refreshContractData();
      showToast({
        type: "success",
        title: "Switched to Avalanche Fuji",
        message: "Wallet is now connected to Avalanche Fuji C-Chain.",
      });
    } catch (err) {
      showToast({
        type: "error",
        title: "Network Switch Failed",
        message: parseEthersError(err),
      });
    }
  }, [refreshContractData, showToast, switchToFuji]);

  const disconnectWallet = useCallback(async () => {
    try {
      sessionStorage.setItem(WALLET_DISCONNECTED_KEY, "1");
    } catch {
      // Ignore storage failures
    }

    const injected =
      activeProviderRef.current || metamaskProviderRef.current;
    if (injected?.request) {
      try {
        await injected.request({
          method: "wallet_revokePermissions",
          params: [{ eth_accounts: {} }],
        });
      } catch {
        // Optional EIP-2255 permission revoke
      }
    }

    setAccount("");
    setWalletBalance("0");
    setPolicies([]);
    setCertificates([]);
    showToast({
      type: "success",
      title: "Wallet Disconnected",
      message: "Cleared active session. Reconnect anytime via MetaMask.",
    });
  }, [showToast]);

  const connectWallet = useCallback(
    async (forceSelectAccount = false) => {
      const { provider: injected, label } = resolveInjectedProvider();
      if (!injected) {
        showToast({
          type: "error",
          title: "Wallet Extension Not Detected",
          message:
            "Please install MetaMask or Core Wallet to connect to Avalanche Fuji Testnet.",
        });
        return;
      }

      setIsConnecting(true);
      try {
        try {
          sessionStorage.removeItem(WALLET_DISCONNECTED_KEY);
        } catch {
          // Ignore storage failures
        }
        activeProviderRef.current = injected;
        setWalletLabel(label);

        if (forceSelectAccount) {
          await injected.request({
            method: "wallet_requestPermissions",
            params: [{ eth_accounts: {} }],
          });
        }

        const accounts = await injected.request({
          method: "eth_requestAccounts",
        });
        await switchToFuji(injected);
        const connected = accounts[0] || "";
        setAccount(connected);
        await refreshContractData(connected);
      } catch (err) {
        showToast({
          type: "error",
          title: "Wallet Connection Failed",
          message: parseEthersError(err),
        });
      } finally {
        setIsConnecting(false);
      }
    },
    [refreshContractData, resolveInjectedProvider, showToast, switchToFuji]
  );

  // Initial weather + contract + oracle health load + 60s live weather auto-sync
  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      await Promise.resolve();
      if (!active) return;
      await Promise.all([
        fetchAllWeather(),
        refreshContractData(),
        fetchOracleHealth(),
      ]);
    };
    bootstrap();

    const intervalId = setInterval(() => {
      if (active) {
        fetchAllWeather();
      }
    }, 60000);

    return () => {
      active = false;
      clearInterval(intervalId);
    };
  }, [fetchAllWeather, fetchOracleHealth, refreshContractData]);

  // EIP-6963 discovery + wallet event listeners
  useEffect(() => {
    let attachedProvider = null;

    const handleAccountsChanged = (accounts) => {
      const next = accounts[0] || "";
      if (!next) {
        setAccount("");
        setWalletBalance("0");
        setPolicies([]);
        setCertificates([]);
        return;
      }
      try {
        sessionStorage.removeItem(WALLET_DISCONNECTED_KEY);
      } catch {
        // Ignore storage failures
      }
      setAccount(next);
      refreshContractData(next);
    };

    const handleChainChanged = (nextChainId) => {
      setChainId(nextChainId);
      refreshContractData();
    };

    const attachProvider = async (targetProvider, label) => {
      if (!targetProvider || attachedProvider === targetProvider) return;
      if (attachedProvider?.removeListener) {
        attachedProvider.removeListener("accountsChanged", handleAccountsChanged);
        attachedProvider.removeListener("chainChanged", handleChainChanged);
      }
      attachedProvider = targetProvider;
      activeProviderRef.current = targetProvider;
      setWalletLabel(label);

      targetProvider.on?.("accountsChanged", handleAccountsChanged);
      targetProvider.on?.("chainChanged", handleChainChanged);

      try {
        const manuallyDisconnected =
          typeof sessionStorage !== "undefined" &&
          sessionStorage.getItem(WALLET_DISCONNECTED_KEY) === "1";
        const [accounts, currentChain] = await Promise.all([
          targetProvider.request({ method: "eth_accounts" }),
          targetProvider.request({ method: "eth_chainId" }),
        ]);
        setChainId(currentChain);
        if (!manuallyDisconnected && accounts.length > 0) {
          setAccount(accounts[0]);
          refreshContractData(accounts[0]);
        }
      } catch (err) {
        console.error("Wallet state check failed:", err);
      }
    };

    const handleAnnounceProvider = (event) => {
      const detail = event?.detail;
      if (!detail?.provider) return;
      const rdns = detail.info?.rdns || "";
      const name = detail.info?.name || "";
      const isMetaMask =
        rdns === "io.metamask" ||
        (name.toLowerCase().includes("metamask") &&
          !name.toLowerCase().includes("core"));
      if (isMetaMask) {
        metamaskProviderRef.current = detail.provider;
        attachProvider(detail.provider, "MetaMask");
      } else if (!metamaskProviderRef.current && !attachedProvider) {
        attachProvider(detail.provider, name || "Browser Wallet");
      }
    };

    window.addEventListener("eip6963:announceProvider", handleAnnounceProvider);
    window.dispatchEvent(new Event("eip6963:requestProvider"));

    const initial = resolveInjectedProvider();
    if (initial.provider) {
      attachProvider(initial.provider, initial.label);
    }

    return () => {
      window.removeEventListener(
        "eip6963:announceProvider",
        handleAnnounceProvider
      );
      if (attachedProvider?.removeListener) {
        attachedProvider.removeListener("accountsChanged", handleAccountsChanged);
        attachedProvider.removeListener("chainChanged", handleChainChanged);
      }
    };
  }, [refreshContractData, resolveInjectedProvider]);

  const sendContractTx = async (
    methodName,
    args,
    valueWei = 0n,
    actionLabel = "Contract Transaction"
  ) => {
    if (txLockRef.current) {
      throw new Error(
        "Another blockchain transaction is already pending confirmation. Please wait."
      );
    }
    txLockRef.current = true;
    try {
      if (!isContractConfigured) {
        throw new Error(
          "AvaShieldV2 contract address is not configured. Deploy contracts or enable Sandbox."
        );
      }
      const { provider: injected } = resolveInjectedProvider();
      if (!injected) {
        throw new Error("MetaMask or Core Wallet is not installed.");
      }

      let activeAccount = account;
      if (!activeAccount) {
        const accounts = await injected.request({
          method: "eth_requestAccounts",
        });
        activeAccount = accounts[0];
        if (!activeAccount) {
          throw new Error("No wallet account authorized.");
        }
        setAccount(activeAccount);
      }

      await switchToFuji(injected);
      const provider = new ethers.BrowserProvider(injected);
      const signer = await provider.getSigner();
      const signerAddress = await signer.getAddress();

      const contractInterface = new ethers.Interface(CONTRACT_ABI);
      const data = contractInterface.encodeFunctionData(methodName, args);

      const { gasLimit } = await queryFujiWithFallback(async (readProvider) => {
        const readContract = new ethers.Contract(
          CONTRACT_ADDRESS,
          CONTRACT_ABI,
          readProvider
        );
        const estimated = await readContract[methodName].estimateGas(...args, {
          from: signerAddress,
          value: valueWei,
        });
        return {
          gasLimit: (estimated * 130n) / 100n,
        };
      });

      const txParams = {
        from: signerAddress,
        to: CONTRACT_ADDRESS,
        data,
        gas: ethers.toBeHex(gasLimit),
      };
      if (valueWei > 0n) {
        txParams.value = ethers.toBeHex(valueWei);
      }

      const txHash = await injected.request({
        method: "eth_sendTransaction",
        params: [txParams],
      });

      showToast({
        type: "pending",
        title: `${actionLabel} Broadcast to Fuji`,
        message:
          "Waiting for Avalanche Fuji block confirmation before updating state...",
        txHash,
      });

      const receipt = await queryFujiWithFallback((readProvider) =>
        readProvider.waitForTransaction(txHash, 1, 60000)
      );
      if (!receipt || receipt.status === 0) {
        throw new Error("Transaction reverted on Avalanche Fuji.");
      }

      return { hash: txHash, receipt };
    } finally {
      txLockRef.current = false;
    }
  };

  const handleToggleSandbox = () => {
    setSandboxMode((prev) => {
      const next = !prev;
      showToast({
        type: "success",
        title: next
          ? "Interactive Demo Sandbox Enabled"
          : "Live Avalanche Fuji Mode Restored",
        message: next
          ? "Local sandbox state active (never mislabeled as real on-chain txs)."
          : "All actions route directly to Avalanche Fuji contracts.",
        isSandbox: next,
      });
      return next;
    });
  };

  const handleFundPool = async (amountAvax = "0.05") => {
    setIsFunding(true);
    try {
      const amtNum = Number(amountAvax);
      if (sandboxMode) {
        await new Promise((r) => setTimeout(r, 400));
        setSandboxPoolBalance((prev) => Number((prev + amtNum).toFixed(4)));
        appendSandboxEvent({
          type: "PoolFunded",
          summary: `+${amtNum.toFixed(3)} AVAX funded to Sandbox Pool`,
        });
        showToast({
          type: "success",
          title: `Risk Pool Funded (+${amountAvax} AVAX)`,
          message: "Sandbox liquidity increased.",
          isSandbox: true,
        });
        return;
      }

      const tx = await sendContractTx(
        "fundPool",
        [],
        ethers.parseEther(String(amountAvax))
      );
      await refreshContractData();
      showToast({
        type: "success",
        title: `Risk Pool Funded (+${amountAvax} AVAX)`,
        message: "Confirmed on Avalanche Fuji C-Chain.",
        txHash: tx.hash,
      });
    } catch (err) {
      showToast({
        type: "error",
        title: "Pool Funding Failed",
        message: parseEthersError(err),
      });
    } finally {
      setIsFunding(false);
    }
  };

  const handleSelectHazard = (hazard) => {
    setSelectedHazard(hazard.label);
    setThreshold(String(hazard.defaultThreshold));
  };

  const handleApplyPreset = (preset) => {
    setSelectedCity(preset.city);
    setSelectedHazard(preset.hazardLabel);
    setThreshold(String(preset.threshold));
    setPremium(preset.premium);
  };

  const handleSelectMarketplacePlan = (plan) => {
    setSelectedCity(plan.city);
    setSelectedHazard(plan.hazardLabel);
    setThreshold(String(plan.threshold));
    setDurationDays(plan.durationDays);
    setPremium(plan.premium);
  };

  const handlePurchasePolicy = async (e) => {
    e.preventDefault();
    const thresholdNum = Number(threshold);
    const premiumNum = Number(premium);
    const terms = getActuarialTerms(selectedHazard, thresholdNum, premiumNum);

    if (!Number.isInteger(thresholdNum) || terms.belowFloor) {
      showToast({
        type: "error",
        title: "Invalid Threshold",
        message: `Enter a whole number ≥ ${terms.minThreshold}${terms.isRain ? " mm" : "°C"} (actuarial floor).`,
      });
      return;
    }

    let premiumWei;
    try {
      const normalizedPremium = String(premium).trim();
      if (
        !normalizedPremium ||
        Number.isNaN(premiumNum) ||
        premiumNum < ACTUARIAL_LIMITS.minPremiumAvax ||
        premiumNum > ACTUARIAL_LIMITS.maxPremiumAvax
      ) {
        throw new Error("invalid");
      }
      premiumWei = ethers.parseEther(normalizedPremium);
      if (premiumWei <= 0n) {
        throw new Error("invalid");
      }
    } catch {
      showToast({
        type: "error",
        title: "Invalid Premium",
        message: `Enter a valid AVAX premium between ${ACTUARIAL_LIMITS.minPremiumAvax} and ${ACTUARIAL_LIMITS.maxPremiumAvax} AVAX.`,
      });
      return;
    }

    setIsBuying(true);
    try {
      const durationSec = durationDays * ONE_DAY_SEC;

      if (sandboxMode) {
        const payoutNum = terms.payoutAvax;
        const postPool = sandboxPoolBalance + premiumNum;
        const reserved = sandboxPolicies
          .filter((p) => p.active && !p.claimed)
          .reduce((acc, p) => acc + Number(p.payoutAmount), 0);
        if (postPool < reserved + payoutNum) {
          throw new Error(
            `Insufficient unreserved sandbox liquidity for ${terms.multiplier.toFixed(1)}x coverage.`
          );
        }
        if (payoutNum > postPool * ACTUARIAL_LIMITS.maxSinglePolicyRatio) {
          throw new Error("Exceeds 80% single-policy exposure cap.");
        }
        if (
          reserved + payoutNum >
          postPool * ACTUARIAL_LIMITS.maxPoolUtilizationRatio
        ) {
          throw new Error("Exceeds 90% pool utilization limit.");
        }
        await new Promise((r) => setTimeout(r, 450));
        const newId = sandboxNextId;
        const nftId = sandboxCerts.length + 1;
        const now = Math.floor(Date.now() / 1000);
        const createdPolicy = {
          id: newId,
          holder: account || "0xSandbox...Demo",
          city: selectedCity,
          hazardType: selectedHazard,
          threshold: thresholdNum,
          premium: premiumNum.toString(),
          payoutAmount: payoutNum.toString(),
          createdAt: now,
          expiresAt: now + durationSec,
          policyNftId: nftId,
          claimNftId: 0,
          status: 0,
          active: true,
          claimed: false,
          expired: false,
        };
        setSandboxNextId((n) => n + 1);
        setSandboxPoolBalance((p) => Number((p + premiumNum).toFixed(4)));
        setSandboxPolicies((prev) => [createdPolicy, ...prev]);
        setSandboxCerts((prev) => [
          {
            tokenId: nftId,
            policyId: newId,
            certType: 0,
            city: selectedCity,
            hazardType: selectedHazard,
            threshold: thresholdNum,
            amountAvax: payoutNum.toString(),
            issuedAt: now,
            expiresAt: now + durationSec,
            observedValue: 0,
            soulbound: true,
            isSimulated: false,
            tokenUri: "",
            mintTxHash: "",
          },
          ...prev,
        ]);
        appendSandboxEvent({
          type: "PolicyPurchased",
          summary: `Policy #${newId} · ${selectedCity} (${payoutNum.toFixed(3)} AVAX cover)`,
        });
        showToast({
          type: "success",
          title: `Policy #${newId} & Policy NFT #${nftId} Created`,
          message: `${terms.multiplier.toFixed(1)}x (${terms.tierLabel}) reserved in Sandbox.`,
          isSandbox: true,
        });
        return;
      }

      const tx = await sendContractTx(
        "buyPolicy",
        [selectedCity, selectedHazard, BigInt(thresholdNum), BigInt(durationSec)],
        premiumWei,
        "Policy Purchase & NFT Mint"
      );

      let mintedPolicyId = null;
      const iface = new ethers.Interface(CONTRACT_ABI);
      for (const log of tx.receipt?.logs || []) {
        try {
          const parsed = iface.parseLog(log);
          if (parsed?.name === "PolicyPurchased") {
            mintedPolicyId = Number(parsed.args.policyId);
            break;
          }
        } catch {
          // Skip non-pool logs
        }
      }

      let verifiedPolicy = null;
      if (mintedPolicyId) {
        verifiedPolicy = await queryFujiWithFallback(async (readProvider) => {
          const poolContract = new ethers.Contract(
            CONTRACT_ADDRESS,
            CONTRACT_ABI,
            readProvider
          );
          return poolContract.policies(BigInt(mintedPolicyId));
        }).catch(() => null);
      }

      await refreshContractData();
      const confirmedCover = verifiedPolicy
        ? ethers.formatEther(verifiedPolicy.payoutAmount)
        : terms.payoutAvax.toFixed(3);
      const confirmedNftId = verifiedPolicy
        ? Number(verifiedPolicy.policyNftId)
        : null;

      showToast({
        type: "success",
        title: `Policy ${mintedPolicyId ? `#${mintedPolicyId} ` : ""}Confirmed & Policy NFT${confirmedNftId ? ` #${confirmedNftId}` : ""} Minted!`,
        message: `${Number(confirmedCover).toFixed(3)} AVAX coverage (${terms.multiplier.toFixed(1)}x) verified on-chain for ${selectedCity}.`,
        txHash: tx.hash,
      });
    } catch (err) {
      showToast({
        type: "error",
        title: "Policy Purchase Failed",
        message: parseEthersError(err),
      });
    } finally {
      setIsBuying(false);
    }
  };

  const handleClaimWithOracle = async (policy, mode = "live") => {
    setTriggeringPolicyId(policy.id);
    try {
      if (sandboxMode) {
        await new Promise((r) => setTimeout(r, 450));
        const payoutNum = Number(policy.payoutAmount);
        if (sandboxPoolBalance < payoutNum) {
          throw new Error("Insufficient sandbox pool balance.");
        }
        const receiptId = sandboxCerts.length + 1;
        const obs = Number(policy.threshold) + 10;
        setSandboxPoolBalance((p) =>
          Math.max(0, Number((p - payoutNum).toFixed(4)))
        );
        setSandboxPolicies((prev) =>
          prev.map((item) =>
            item.id === policy.id
              ? {
                  ...item,
                  status: 1,
                  active: false,
                  claimed: true,
                  claimNftId: receiptId,
                }
              : item
          )
        );
        setSandboxCerts((prev) => [
          {
            tokenId: receiptId,
            policyId: policy.id,
            certType: 1,
            city: policy.city,
            hazardType: policy.hazardType,
            threshold: policy.threshold,
            amountAvax: payoutNum.toString(),
            issuedAt: Math.floor(Date.now() / 1000),
            expiresAt: 0,
            observedValue: obs,
            soulbound: true,
            isSimulated: mode === "simulate",
            tokenUri: "",
            mintTxHash: "",
          },
          ...prev,
        ]);
        appendSandboxEvent({
          type: "PayoutExecuted",
          holder: policy.holder,
          isSimulated: mode === "simulate",
          summary: `Policy #${policy.id} settled (${payoutNum.toFixed(3)} AVAX @ ${obs})`,
        });
        showToast({
          type: "success",
          title: `Sandbox ${mode === "simulate" ? "TEST SIMULATION " : ""}Payout Executed (#${policy.id})`,
          message: `${payoutNum.toFixed(3)} AVAX + Claim Receipt NFT #${receiptId}.`,
          isSandbox: true,
        });
        return;
      }

      const { provider: injected } = resolveInjectedProvider();
      if (!injected) {
        throw new Error("MetaMask or Core Wallet is required to sign oracle claim request.");
      }
      let activeAccount = account;
      if (!activeAccount) {
        const accounts = await injected.request({ method: "eth_requestAccounts" });
        activeAccount = accounts[0];
        if (!activeAccount) {
          throw new Error("No wallet account authorized.");
        }
        setAccount(activeAccount);
      }
      await switchToFuji(injected);
      const web3Provider = new ethers.BrowserProvider(injected);
      const authSigner = await web3Provider.getSigner();
      const authTimestamp = Math.floor(Date.now() / 1000);
      const authMessage = `AvaShield Oracle Claim Authorization\nPolicy ID: ${policy.id}\nMode: ${mode}\nTimestamp: ${authTimestamp}`;

      showToast({
        type: "pending",
        title: `Sign Authorization for Policy #${policy.id}`,
        message: "Confirm caller signature in MetaMask to verify policy ownership...",
      });
      const authSignature = await authSigner.signMessage(authMessage);

      showToast({
        type: "pending",
        title:
          mode === "simulate"
            ? `Generating TEST SIMULATION Oracle Attestation (#${policy.id})`
            : `Verifying Live Weather & Oracle Attestation (#${policy.id})`,
        message: "Checking policy eligibility on Fuji and signing EIP-191 payload...",
      });

      const cityObj = monitoredCities.find((c) => c.name === policy.city);
      const res = await fetch("/api/oracle-attest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          policyId: policy.id,
          mode,
          simulatedObservedValue:
            mode === "simulate" ? Number(policy.threshold) + 10 : undefined,
          lat: cityObj?.lat,
          lon: cityObj?.lon,
          authTimestamp,
          authSignature,
        }),
      });

      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        throw new Error(
          "Backend Oracle Signer API (/api/oracle-attest) is active on local dev and Vercel deployments. Static hosting without serverless functions cannot sign attestations."
        );
      }

      const attestation = await res.json();
      if (!res.ok) {
        throw new Error(attestation.error || "Oracle refused attestation.");
      }

      const tx = await sendContractTx(
        "claimWithAttestation",
        [
          BigInt(policy.id),
          BigInt(attestation.observedValue),
          BigInt(attestation.observedTimestamp),
          attestation.dataSourceHash,
          Boolean(attestation.isSimulated),
          attestation.signature,
        ],
        0n,
        attestation.isSimulated ? "TEST SIMULATION Claim" : "Claim Payout"
      );

      let confirmedPayoutAvax = Number(policy.payoutAmount);
      let confirmedReceiptId = null;
      const iface = new ethers.Interface(CONTRACT_ABI);
      for (const log of tx.receipt?.logs || []) {
        try {
          const parsed = iface.parseLog(log);
          if (parsed?.name === "PayoutExecuted") {
            confirmedPayoutAvax = Number(
              ethers.formatEther(parsed.args.payoutAmount)
            );
            confirmedReceiptId = Number(parsed.args.claimNftId);
          }
        } catch {
          // Skip non-pool logs
        }
      }

      const onChainPolicy = await queryFujiWithFallback(async (readProvider) => {
        const poolContract = new ethers.Contract(
          CONTRACT_ADDRESS,
          CONTRACT_ABI,
          readProvider
        );
        return poolContract.policies(BigInt(policy.id));
      }).catch(() => null);

      if (onChainPolicy) {
        confirmedPayoutAvax = Number(
          ethers.formatEther(onChainPolicy.payoutAmount)
        );
        if (Number(onChainPolicy.claimNftId) > 0) {
          confirmedReceiptId = Number(onChainPolicy.claimNftId);
        }
      }

      await refreshContractData();
      showToast({
        type: "success",
        title: `${attestation.isSimulated ? "TEST SIMULATION · " : ""}Payout Confirmed${confirmedReceiptId ? ` & Receipt NFT #${confirmedReceiptId}` : ""}`,
        message: attestation.isSimulated
          ? `TEST SIMULATION: ${confirmedPayoutAvax.toFixed(4)} AVAX transferred (Policy #${policy.id} Status: Claimed) — NOT a genuine weather event.`
          : `${confirmedPayoutAvax.toFixed(4)} AVAX paid out on Fuji (Policy #${policy.id} Status: Claimed) @ ${attestation.observedValue}.`,
        txHash: tx.hash,
      });
    } catch (err) {
      showToast({
        type: "error",
        title: "Claim Execution Failed",
        message: parseEthersError(err),
      });
    } finally {
      setTriggeringPolicyId(null);
    }
  };

  const handleExpirePolicy = async (policy) => {
    setExpiringPolicyId(policy.id);
    try {
      const tx = await sendContractTx("expirePolicy", [BigInt(policy.id)]);
      await refreshContractData();
      showToast({
        type: "success",
        title: `Policy #${policy.id} Expired`,
        message: `Reserved liquidity released back to free pool.`,
        txHash: tx.hash,
      });
    } catch (err) {
      showToast({
        type: "error",
        title: "Expiry Release Failed",
        message: parseEthersError(err),
      });
    } finally {
      setExpiringPolicyId(null);
    }
  };

  const handlePinCertificateToIpfs = async (tokenId, metadata, cert) => {
    setPinningTokenId(tokenId);
    try {
      const safeMetadata = metadata || {
        name: `AvaShield Certificate #${tokenId}`,
        description:
          "Non-transferable parametric climate protection certificate (zero PII).",
        attributes: [
          { trait_type: "Token ID", value: tokenId },
          { trait_type: "Policy ID", value: cert?.policyId || 0 },
          { trait_type: "Coverage Type", value: cert?.hazardType || "Climate" },
          { trait_type: "Hub", value: cert?.city || "Verified" },
          { trait_type: "Soulbound", value: "true" },
        ],
      };

      let authTimestamp;
      let authSignature;
      const { provider: injectedForPin } = resolveInjectedProvider();
      if (injectedForPin && account) {
        await switchToFuji(injectedForPin);
        const pinProvider = new ethers.BrowserProvider(injectedForPin);
        const pinSigner = await pinProvider.getSigner();
        authTimestamp = Math.floor(Date.now() / 1000);
        const pinMsg = `AvaShield Metadata Pin Authorization\nToken ID: ${tokenId}\nTimestamp: ${authTimestamp}`;
        authSignature = await pinSigner.signMessage(pinMsg);
      }

      const res = await fetch("/api/pin-metadata", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tokenId,
          authTimestamp,
          authSignature,
          requireAuth: Boolean(authSignature),
          name: `AvaShield-Cert-${tokenId}`,
          metadata: safeMetadata,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "IPFS pin failed.");

      if (data.pinned && data.ipfsUri && CERTIFICATE_CONTRACT_ADDRESS) {
        try {
          const { provider: injected } = resolveInjectedProvider();
          if (injected && account) {
            await switchToFuji(injected);
            const web3 = new ethers.BrowserProvider(injected);
            const signer = await web3.getSigner();
            const certWriter = new ethers.Contract(
              CERTIFICATE_CONTRACT_ADDRESS,
              CERTIFICATE_ABI,
              signer
            );
            const adminRole = await certWriter.DEFAULT_ADMIN_ROLE();
            if (await certWriter.hasRole(adminRole, account)) {
              const tx = await certWriter.setIpfsTokenURI(
                BigInt(tokenId),
                data.ipfsUri
              );
              await tx.wait();
              await refreshContractData();
            }
          }
        } catch {
          // On-chain URI update is restricted to DEFAULT_ADMIN_ROLE
        }
      }

      showToast({
        type: "success",
        title: data.pinned ? `Pinned to IPFS (${data.cid})` : "On-Chain Base64 Active",
        message: data.pinned
          ? `IPFS URI ready: ${data.ipfsUri}`
          : data.message,
      });
    } catch (err) {
      showToast({
        type: "error",
        title: "IPFS Pin Check Failed",
        message: err?.message || "Could not contact IPFS endpoint.",
      });
    } finally {
      setPinningTokenId(null);
    }
  };

  const handleSelectTab = useCallback((tabId) => {
    setActiveTab(tabId);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const sandboxReserved = sandboxPolicies
    .filter((p) => p.active && !p.claimed)
    .reduce((acc, p) => acc + Number(p.payoutAmount), 0);
  const sandboxDisbursed = sandboxPolicies
    .filter((p) => p.claimed)
    .reduce((acc, p) => acc + Number(p.payoutAmount), 0);

  const effectivePoolStats = sandboxMode
    ? {
        poolBalance: String(sandboxPoolBalance),
        reservedLiability: String(sandboxReserved.toFixed(4)),
        freeLiquidity: String(
          Math.max(0, sandboxPoolBalance - sandboxReserved).toFixed(4)
        ),
        activePolicies: sandboxPolicies.filter((p) => p.active && !p.claimed)
          .length,
        payoutsDisbursed: String(sandboxDisbursed.toFixed(4)),
        isPaused: false,
      }
    : poolStats;

  const effectivePolicies = sandboxMode ? sandboxPolicies : policies;
  const effectiveCertificates = sandboxMode ? sandboxCerts : certificates;
  const effectiveEvents = sandboxMode ? sandboxEvents : onChainEvents;

  return (
    <div className="bg-cyber-grid relative min-h-screen overflow-x-hidden bg-[#050A14] text-slate-100">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 -left-32 h-[440px] w-[440px] rounded-full bg-emerald-500/12 blur-[140px]" />
        <div className="absolute top-1/3 -right-32 h-[420px] w-[420px] rounded-full bg-sky-500/10 blur-[140px]" />
      </div>

      <div className="relative z-10 flex min-h-screen flex-col">
        <Navbar
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          account={account}
          walletBalance={walletBalance}
          walletLabel={walletLabel}
          chainId={chainId}
          poolBalance={effectivePoolStats.poolBalance}
          isConnecting={isConnecting}
          sandboxMode={sandboxMode}
          isContractConfigured={isContractConfigured}
          onToggleSandbox={handleToggleSandbox}
          onConnectWallet={() => connectWallet(false)}
          onDisconnectWallet={disconnectWallet}
          onSwitchAccount={() => connectWallet(true)}
          onSwitchNetwork={handleSwitchNetwork}
        />

        <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8">
          {account &&
            !sandboxMode &&
            chainId &&
            chainId.toLowerCase() !== FUJI_NETWORK.chainId.toLowerCase() && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E84142]/50 bg-[#E84142]/15 px-4 py-3 text-xs text-rose-100">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#E84142]" />
                  <div>
                    <span className="font-semibold">
                      Incorrect Network Detected ({chainId}):
                    </span>{" "}
                    AvaShield contracts operate on Avalanche Fuji Testnet (Chain ID 43113).
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSwitchNetwork}
                  className="cursor-pointer rounded-xl bg-[#E84142] px-3.5 py-1.5 font-semibold text-white transition hover:brightness-110"
                >
                  Switch to Avalanche Fuji
                </button>
              </div>
            )}

          {account && !sandboxMode && Number(walletBalance) === 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <div>
                  <span className="font-semibold">
                    Connected wallet ({account.slice(0, 6)}...{account.slice(-4)}{" "}
                    via {walletLabel}) has 0.000 AVAX:
                  </span>{" "}
                  Switch to your funded MetaMask account to send live
                  transactions.
                </div>
              </div>
              <button
                type="button"
                onClick={() => connectWallet(true)}
                className="cursor-pointer rounded-xl border border-amber-400/40 bg-amber-500/20 px-3 py-1.5 font-semibold text-amber-100 transition hover:bg-amber-500/30"
              >
                Switch Wallet Account
              </button>
            </div>
          )}

          {sandboxMode && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-400/35 bg-violet-500/10 px-4 py-3 text-xs text-violet-200">
              <div className="flex items-center gap-2">
                <FlaskConical className="h-4 w-4 shrink-0 text-violet-300" />
                <span>
                  <strong>Interactive Sandbox Mode Active:</strong> Open-Meteo
                  telemetry is live; contract actions simulate locally and never
                  claim real on-chain settlement.
                </span>
              </div>
              <button
                type="button"
                onClick={handleToggleSandbox}
                className="cursor-pointer rounded-lg border border-white/15 bg-black/30 px-2.5 py-1 font-medium text-white hover:bg-black/50"
              >
                Exit Sandbox
              </button>
            </div>
          )}

          {!isContractConfigured && !sandboxMode && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
              <div className="flex items-start gap-2.5">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <span>
                  Contract not yet deployed. Run{" "}
                  <code className="font-mono">node scripts/deploy.mjs</code> or
                  enable Sandbox mode.
                </span>
              </div>
            </div>
          )}

          {activeTab === "home" && (
            <LandingHome
              cities={monitoredCities}
              weatherByCity={weatherByCity}
              poolStats={effectivePoolStats}
              onLaunchMarketplace={() => handleSelectTab("marketplace")}
              onOpenDashboard={() => handleSelectTab("dashboard")}
              onOpenTelemetry={() => handleSelectTab("telemetry")}
              onOpenRiskPool={() => handleSelectTab("pool")}
              onOpenTransparency={() => handleSelectTab("architecture")}
              onSelectCityAndOpenApp={(cityName) => {
                setSelectedCity(cityName);
                handleSelectTab("marketplace");
              }}
            />
          )}

          {activeTab === "marketplace" && (
            <MarketplaceView
              cities={monitoredCities}
              account={account}
              sandboxMode={sandboxMode}
              policies={effectivePolicies}
              poolStats={effectivePoolStats}
              selectedCity={selectedCity}
              onSelectCity={setSelectedCity}
              selectedHazard={selectedHazard}
              onSelectHazard={handleSelectHazard}
              threshold={threshold}
              onChangeThreshold={setThreshold}
              premium={premium}
              onChangePremium={setPremium}
              durationDays={durationDays}
              onChangeDurationDays={setDurationDays}
              weatherByCity={weatherByCity}
              weatherLoading={weatherLoading}
              isLocating={isLocating}
              isBuying={isBuying}
              onDetectLocation={handleDetectLocation}
              onApplyPreset={handleApplyPreset}
              onSelectMarketplacePlan={handleSelectMarketplacePlan}
              onPurchasePolicy={handlePurchasePolicy}
            />
          )}

          {activeTab === "dashboard" && (
            <DashboardView
              account={account}
              sandboxMode={sandboxMode}
              policies={effectivePolicies}
              certificates={effectiveCertificates}
              onChainEvents={effectiveEvents}
              weatherByCity={weatherByCity}
              weatherLoading={weatherLoading}
              triggeringPolicyId={triggeringPolicyId}
              expiringPolicyId={expiringPolicyId}
              pinningTokenId={pinningTokenId}
              onClaimWithOracle={handleClaimWithOracle}
              onExpirePolicy={handleExpirePolicy}
              onPinCertificateToIpfs={handlePinCertificateToIpfs}
              onGoToMarketplace={() => handleSelectTab("marketplace")}
            />
          )}

          {activeTab === "telemetry" && (
            <TelemetryPoolView
              cities={monitoredCities}
              selectedCity={selectedCity}
              onSelectCity={setSelectedCity}
              weatherByCity={weatherByCity}
              weatherLoading={weatherLoading}
              weatherError={weatherError}
              lastWeatherSync={lastWeatherSync}
              isLocating={isLocating}
              oracleStatus={oracleStatus}
              onDetectLocation={handleDetectLocation}
              onRefreshWeather={fetchAllWeather}
              onApplyRecommendationAndGoMarketplace={(
                cityName,
                hazardLabel,
                recThreshold
              ) => {
                setSelectedCity(cityName);
                setSelectedHazard(hazardLabel);
                setThreshold(String(recThreshold));
                handleSelectTab("marketplace");
              }}
            />
          )}

          {activeTab === "pool" && (
            <RiskPoolView
              poolStats={effectivePoolStats}
              onChainEvents={effectiveEvents}
              isFunding={isFunding}
              sandboxMode={sandboxMode}
              onFundPool={handleFundPool}
            />
          )}

          {activeTab === "architecture" && (
            <ArchitectureView
              poolStats={effectivePoolStats}
              onLaunchMarketplace={() => handleSelectTab("marketplace")}
            />
          )}

          {activeTab === "judge" && (
            <JudgeGuideView
              account={account}
              chainId={chainId}
              walletBalance={walletBalance}
              cities={monitoredCities}
              weatherByCity={weatherByCity}
              policies={effectivePolicies}
              certificates={effectiveCertificates}
              poolStats={effectivePoolStats}
              livePoolStats={poolStats}
              oracleStatus={oracleStatus}
              sandboxMode={sandboxMode}
              onSetSandboxMode={(nextMode) => {
                setSandboxMode(nextMode);
                showToast({
                  type: "success",
                  title: nextMode
                    ? "Controlled Simulation Mode Enabled"
                    : "Live Avalanche Fuji Testnet Mode Active",
                  message: nextMode
                    ? "Isolated local sandbox active — zero on-chain AVAX spent or counted as real payouts."
                    : "Connected to verified Avalanche Fuji (43113) smart contracts.",
                  isSandbox: nextMode,
                });
              }}
              onConnectWallet={() => connectWallet(false)}
              onSwitchNetwork={handleSwitchNetwork}
              onRefreshWeather={fetchAllWeather}
              onNavigate={handleSelectTab}
            />
          )}
        </main>

        <Footer />
      </div>

      <ToastNotification toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
