import { useCallback, useEffect, useRef, useState } from "react";
import { ethers } from "ethers";
import { Info, FlaskConical, AlertTriangle } from "lucide-react";
import {
  CONTRACT_ABI,
  CONTRACT_ADDRESS,
  FUJI_NETWORK,
} from "./contractConfig";
import { HAZARD_TYPES, PAKISTAN_CITIES } from "./constants/climateData";
import {
  analyzeCityWeather,
  fetchCityForecast,
  resolveUserLocationDetails,
} from "./utils/weatherAnalyzer";
import Navbar from "./components/Navbar";
import LandingHome from "./components/LandingHome";
import StepGuideBar from "./components/StepGuideBar";
import ArchitectureView from "./components/ArchitectureView";
import HeroStats from "./components/HeroStats";
import BuyPolicyForm from "./components/BuyPolicyForm";
import PoliciesPanel from "./components/PoliciesPanel";
import ToastNotification from "./components/ToastNotification";
import Footer from "./components/Footer";

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";
const FUJI_CHAIN_ID_NUM = 43113;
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

function parseEthersError(err) {
  if (!err) return "Transaction failed.";
  if (isUserRejection(err)) {
    return "Request rejected in MetaMask.";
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

  const lower = String(nestedMessage).toLowerCase();
  if (
    lower.includes("could not coalesce error") ||
    err?.code === -32603 ||
    err?.error?.code === -32603 ||
    lower.includes("429") ||
    lower.includes("1015")
  ) {
    return "MetaMask's Avalanche Fuji RPC (api.avax-test.network) is rate-limited (-32603). In MetaMask → Networks → Avalanche Fuji, switch the RPC URL to https://avalanche-fuji-c-chain-rpc.publicnode.com and retry.";
  }

  return nestedMessage || "Transaction failed.";
}

const LIVE_LOCATION_STORAGE_KEY = "avashield_live_location";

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

  // Startup page navigation ("home" | "app" | "architecture")
  const [activeTab, setActiveTab] = useState("home");

  const [account, setAccount] = useState("");
  const [walletBalance, setWalletBalance] = useState("0");
  const [walletLabel, setWalletLabel] = useState("MetaMask");
  const [chainId, setChainId] = useState("");
  const [poolBalance, setPoolBalance] = useState("0");
  const [totalActivePolicies, setTotalActivePolicies] = useState(0);
  const [policies, setPolicies] = useState([]);

  const activeProviderRef = useRef(null);
  const metamaskProviderRef = useRef(null);

  // Interactive Judge Demo Sandbox state (for pre-deployment rehearsal)
  const [sandboxMode, setSandboxMode] = useState(false);
  const [sandboxPoolBalance, setSandboxPoolBalance] = useState(0.8);
  const [sandboxPolicies, setSandboxPolicies] = useState([]);
  const [sandboxNextId, setSandboxNextId] = useState(1);
  const [activityLog, setActivityLog] = useState([]);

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
  const [premium, setPremium] = useState("0.05");

  // Live weather state
  const [weatherByCity, setWeatherByCity] = useState({});
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState("");
  const [lastWeatherSync, setLastWeatherSync] = useState("");

  // Loading & toast state
  const [isConnecting, setIsConnecting] = useState(false);
  const [isFunding, setIsFunding] = useState(false);
  const [isBuying, setIsBuying] = useState(false);
  const [triggeringPolicyId, setTriggeringPolicyId] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((nextToast) => {
    setToast(nextToast);
  }, []);

  const appendActivity = useCallback((entry) => {
    setActivityLog((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(16).slice(2, 7)}`,
        time: formatClockTime(),
        ...entry,
      },
      ...prev.slice(0, 7),
    ]);
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 9000);
    return () => clearTimeout(timer);
  }, [toast]);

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
          nextWeather[item.value.name] = {
            temperature: item.value.temperature,
            humidity: item.value.humidity,
            precipitation: item.value.precipitation,
            windSpeed: item.value.windSpeed,
            daily: item.value.daily,
          };
        }
      }

      if (successCount > 0) {
        setWeatherByCity((prev) => ({ ...prev, ...nextWeather }));
        setLastWeatherSync(formatClockTime());
      }
      if (successCount === 0) {
        setWeatherError(
          "Open-Meteo weather feed is temporarily unreachable. Policy actions remain available."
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
  }, [detectedCity]);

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
          const weatherEntry = {
            temperature: weatherData.temperature,
            humidity: weatherData.humidity,
            precipitation: weatherData.precipitation,
            windSpeed: weatherData.windSpeed,
            daily: weatherData.daily,
          };
          const analysis = analyzeCityWeather(cityObj, weatherEntry);

          try {
            localStorage.setItem(
              LIVE_LOCATION_STORAGE_KEY,
              JSON.stringify(cityObj)
            );
          } catch {
            // Ignore storage quota errors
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
            message: `${weatherEntry.temperature ?? "--"}°C · Risk ${analysis.riskScore}/100 (${analysis.riskLevel}) · Recommended: ${analysis.suggestedHazard}`,
          });
        } catch (err) {
          showToast({
            type: "error",
            title: "Location Weather Failed",
            message:
              err?.message || "Could not load Open-Meteo data for your coordinates.",
          });
        } finally {
          setIsLocating(false);
        }
      },
      (geoErr) => {
        setIsLocating(false);
        const msg =
          geoErr.code === 1
            ? "Location permission denied. Allow location access in your browser or select a city manually."
            : "Unable to acquire your current GPS position. Please try again or pick a city.";
        showToast({
          type: "error",
          title: "Location Detection Failed",
          message: msg,
        });
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }, [showToast]);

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
        setPoolBalance("0");
        setTotalActivePolicies(0);
        setPolicies([]);
        return;
      }

      try {
        await queryFujiWithFallback(async (readProvider) => {
          const contract = new ethers.Contract(
            CONTRACT_ADDRESS,
            CONTRACT_ABI,
            readProvider
          );

          const [balanceWei, activeCount] = await Promise.all([
            contract.getPoolBalance(),
            contract.totalActivePolicies(),
          ]);

          setPoolBalance(ethers.formatEther(balanceWei));
          setTotalActivePolicies(Number(activeCount));

          const targetUser = userAddress || account;
          if (targetUser) {
            const [rawPolicies, userBalWei] = await Promise.all([
              contract.getUserPolicies(targetUser),
              readProvider.getBalance(targetUser),
            ]);
            setWalletBalance(ethers.formatEther(userBalWei));
            const formatted = rawPolicies
              .map((p) => ({
                id: Number(p.id),
                holder: String(p.holder),
                city: String(p.city),
                hazardType: String(p.hazardType),
                threshold: Number(p.threshold),
                premium: ethers.formatEther(p.premium),
                payoutAmount: ethers.formatEther(p.payoutAmount),
                active: Boolean(p.active),
                claimed: Boolean(p.claimed),
              }))
              .sort((a, b) => b.id - a.id);
            setPolicies(formatted);
          } else {
            setWalletBalance("0");
            setPolicies([]);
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

  // Initial weather + contract load + 60s live weather auto-sync
  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      await Promise.resolve();
      if (!active) return;
      await Promise.all([fetchAllWeather(), refreshContractData()]);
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
  }, [fetchAllWeather, refreshContractData]);

  // EIP-6963 discovery + MetaMask / Core Wallet listeners
  useEffect(() => {
    let attachedProvider = null;

    const handleAccountsChanged = (accounts) => {
      const next = accounts[0] || "";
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
        const [accounts, currentChain] = await Promise.all([
          targetProvider.request({ method: "eth_accounts" }),
          targetProvider.request({ method: "eth_chainId" }),
        ]);
        setChainId(currentChain);
        if (accounts.length > 0) {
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

  const sendContractTx = async (methodName, args, valueWei = 0n) => {
    if (!isContractConfigured) {
      throw new Error(
        "CONTRACT_ADDRESS is still the placeholder. Deploy contracts/AvaShield.sol to Avalanche Fuji or toggle Demo Sandbox to preview."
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

    // Estimate gas & catch contract reverts via reliable Fuji RPC before opening MetaMask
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
        gasLimit: (estimated * 125n) / 100n,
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

    const receipt = await queryFujiWithFallback((readProvider) =>
      readProvider.waitForTransaction(txHash, 1, 60000)
    );
    if (receipt && receipt.status === 0) {
      throw new Error("Transaction reverted on Avalanche Fuji.");
    }

    return { hash: txHash };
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
          ? "You can now test Pool Funding, Policy Creation, and Parametric Payouts locally."
          : "Transactions will route directly to your Avalanche Fuji smart contract.",
        isSandbox: next,
      });
      return next;
    });
  };

  const handleFundPool = async () => {
    setIsFunding(true);
    try {
      if (sandboxMode) {
        await new Promise((r) => setTimeout(r, 450));
        setSandboxPoolBalance((prev) => Number((prev + 0.2).toFixed(4)));
        appendActivity({
          type: "PoolFunded",
          summary: "+0.200 AVAX added to Risk Pool",
        });
        showToast({
          type: "success",
          title: "Risk Pool Funded (+0.2 AVAX)",
          message: "Sandbox liquidity increased for live pitch demonstration.",
          isSandbox: true,
        });
        return;
      }

      const tx = await sendContractTx(
        "fundPool",
        [],
        ethers.parseEther("0.2")
      );
      await refreshContractData();
      appendActivity({
        type: "PoolFunded",
        summary: "+0.200 AVAX deposited to Risk Pool",
        txHash: tx.hash,
      });
      showToast({
        type: "success",
        title: "Risk Pool Funded (+0.2 AVAX)",
        message: "Liquidity added to the AvaShield parametric pool.",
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

  const handlePurchasePolicy = async (e) => {
    e.preventDefault();
    const thresholdNum = Number(threshold);
    const premiumNum = Number(premium);

    if (!Number.isInteger(thresholdNum) || thresholdNum <= 0) {
      showToast({
        type: "error",
        title: "Invalid Threshold",
        message: "Please enter a positive integer trigger threshold.",
      });
      return;
    }

    let premiumWei;
    try {
      const normalizedPremium = String(premium).trim();
      if (!normalizedPremium || Number.isNaN(premiumNum) || premiumNum <= 0) {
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
        message: "Please enter a valid AVAX premium greater than 0.",
      });
      return;
    }

    setIsBuying(true);
    try {
      if (sandboxMode) {
        const payoutNum = premiumNum * 4;
        if (sandboxPoolBalance + premiumNum < payoutNum) {
          throw new Error(
            "Insufficient risk pool liquidity for 4x coverage. Fund the pool first."
          );
        }
        await new Promise((r) => setTimeout(r, 550));
        const newId = sandboxNextId;
        const createdPolicy = {
          id: newId,
          holder: account || "0xSandbox...Demo",
          city: selectedCity,
          hazardType: selectedHazard,
          threshold: thresholdNum,
          premium: premiumNum.toString(),
          payoutAmount: payoutNum.toString(),
          active: true,
          claimed: false,
        };
        setSandboxNextId((n) => n + 1);
        setSandboxPoolBalance((p) => Number((p + premiumNum).toFixed(4)));
        setSandboxPolicies((prev) => [createdPolicy, ...prev]);
        appendActivity({
          type: "PolicyCreated",
          summary: `Policy #${newId} · ${selectedCity} (${payoutNum.toFixed(2)} AVAX cover)`,
        });
        showToast({
          type: "success",
          title: `Policy #${newId} Purchased!`,
          message: `4x coverage active for ${selectedCity} (${selectedHazard}).`,
          isSandbox: true,
        });
        return;
      }

      const tx = await sendContractTx(
        "buyPolicy",
        [selectedCity, selectedHazard, BigInt(thresholdNum)],
        premiumWei
      );
      await refreshContractData();
      appendActivity({
        type: "PolicyCreated",
        summary: `${selectedCity} · ${selectedHazard} (≥ ${thresholdNum})`,
        txHash: tx.hash,
      });
      showToast({
        type: "success",
        title: "Policy Purchased!",
        message: `4x coverage active for ${selectedCity} (${selectedHazard}).`,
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

  const handleTriggerPayout = async (policy, customObservedValue) => {
    setTriggeringPolicyId(policy.id);
    try {
      const observedValue =
        customObservedValue ?? Number(policy.threshold) + 10;

      if (sandboxMode) {
        await new Promise((r) => setTimeout(r, 550));
        const payoutNum = Number(policy.payoutAmount);
        if (sandboxPoolBalance < payoutNum) {
          throw new Error("Insufficient sandbox risk pool balance.");
        }
        setSandboxPoolBalance((p) =>
          Math.max(0, Number((p - payoutNum).toFixed(4)))
        );
        setSandboxPolicies((prev) =>
          prev.map((item) =>
            item.id === policy.id
              ? { ...item, active: false, claimed: true }
              : item
          )
        );
        appendActivity({
          type: "PayoutExecuted",
          summary: `Policy #${policy.id} settled (${payoutNum.toFixed(3)} AVAX @ ${observedValue})`,
        });
        showToast({
          type: "success",
          title: `Payout Executed for Policy #${policy.id}`,
          message: `${payoutNum.toFixed(3)} AVAX settled in Demo Sandbox.`,
          isSandbox: true,
        });
        return;
      }

      const tx = await sendContractTx("triggerPayout", [
        BigInt(policy.id),
        BigInt(observedValue),
      ]);
      await refreshContractData();
      appendActivity({
        type: "PayoutExecuted",
        summary: `Policy #${policy.id} · ${Number(policy.payoutAmount).toFixed(3)} AVAX paid`,
        txHash: tx.hash,
      });
      showToast({
        type: "success",
        title: `Payout Executed for Policy #${policy.id}`,
        message: `${Number(policy.payoutAmount).toFixed(3)} AVAX sent to your wallet.`,
        txHash: tx.hash,
      });
    } catch (err) {
      showToast({
        type: "error",
        title: "Payout Trigger Failed",
        message: parseEthersError(err),
      });
    } finally {
      setTriggeringPolicyId(null);
    }
  };

  const handleSelectTab = useCallback((tabId) => {
    setActiveTab(tabId);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const effectivePoolBalance = sandboxMode
    ? String(sandboxPoolBalance)
    : poolBalance;
  const effectivePolicies = sandboxMode ? sandboxPolicies : policies;
  const effectiveActiveCount = sandboxMode
    ? sandboxPolicies.filter((p) => p.active && !p.claimed).length
    : totalActivePolicies;

  return (
    <div className="bg-cyber-grid relative min-h-screen overflow-x-hidden bg-[#0B0F19] text-slate-100">
      {/* Subtle Ambient Glows */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 -left-32 h-[440px] w-[440px] rounded-full bg-[#E84142]/14 blur-[130px]" />
        <div className="absolute top-1/3 -right-32 h-[420px] w-[420px] rounded-full bg-[#10B981]/12 blur-[140px]" />
      </div>

      <div className="relative z-10 flex min-h-screen flex-col">
        <Navbar
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          account={account}
          walletBalance={walletBalance}
          walletLabel={walletLabel}
          chainId={chainId}
          poolBalance={effectivePoolBalance}
          isConnecting={isConnecting}
          sandboxMode={sandboxMode}
          isContractConfigured={isContractConfigured}
          onToggleSandbox={handleToggleSandbox}
          onConnectWallet={() => connectWallet(false)}
          onSwitchAccount={() => connectWallet(true)}
          onSwitchNetwork={handleSwitchNetwork}
        />

        <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8">
          {account && !sandboxMode && Number(walletBalance) === 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <div>
                  <span className="font-semibold">
                    Connected wallet ({account.slice(0, 6)}...{account.slice(-4)} via {walletLabel}) has 0.000 AVAX:
                  </span>{" "}
                  Switch to your funded MetaMask account (e.g.{" "}
                  <code className="rounded bg-black/30 px-1.5 py-0.5 font-mono">
                    0xeE45...078D
                  </code>
                  ) to send live transactions.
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
                  <strong>Interactive Judge Demo Sandbox Active:</strong> Live
                  Open-Meteo weather telemetry is real; contract actions simulate
                  Avalanche Fuji settlement locally without spending AVAX.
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

          {activeTab === "home" && (
            <LandingHome
              cities={monitoredCities}
              weatherByCity={weatherByCity}
              poolBalance={effectivePoolBalance}
              activePoliciesCount={effectiveActiveCount}
              onLaunchApp={() => handleSelectTab("app")}
              onLaunchSandbox={() => {
                if (!sandboxMode) handleToggleSandbox();
                handleSelectTab("app");
              }}
              onViewArchitecture={() => handleSelectTab("architecture")}
              onSelectCityAndOpenApp={(cityName) => {
                setSelectedCity(cityName);
                handleSelectTab("app");
              }}
            />
          )}

          {activeTab === "architecture" && (
            <ArchitectureView
              poolBalance={effectivePoolBalance}
              onLaunchApp={() => handleSelectTab("app")}
            />
          )}

          {activeTab === "app" && (
            <>
              {!isContractConfigured && !sandboxMode && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
                  <div className="flex items-start gap-2.5">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                    <div>
                      <span className="font-semibold">Awaiting Fuji Deployment:</span>{" "}
                      Fund deployer wallet and run{" "}
                      <code className="rounded bg-black/30 px-1.5 py-0.5 font-mono">
                        node scripts/deploy.mjs
                      </code>{" "}
                      for live transactions—or try the full UX right now in Demo Sandbox.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleSandbox}
                    className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-violet-400/40 bg-violet-500/20 px-3 py-1.5 font-semibold text-violet-100 transition hover:bg-violet-500/30"
                  >
                    <FlaskConical className="h-3.5 w-3.5" />
                    <span>Launch Judge Demo Sandbox</span>
                  </button>
                </div>
              )}

              <StepGuideBar
                hasWallet={Boolean(account)}
                hasLocationOrWeather={Object.keys(weatherByCity).length > 0}
                hasPolicy={effectivePolicies.length > 0}
                hasSettledPolicy={effectivePolicies.some((p) => p.claimed)}
                sandboxMode={sandboxMode}
              />

              <HeroStats
                poolBalance={effectivePoolBalance}
                activePoliciesCount={effectiveActiveCount}
                isFunding={isFunding}
                onFundPool={handleFundPool}
              />

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="lg:col-span-5">
                  <BuyPolicyForm
                    cities={monitoredCities}
                    selectedCity={selectedCity}
                    onSelectCity={setSelectedCity}
                    selectedHazard={selectedHazard}
                    onSelectHazard={handleSelectHazard}
                    threshold={threshold}
                    onChangeThreshold={setThreshold}
                    premium={premium}
                    onChangePremium={setPremium}
                    poolBalance={effectivePoolBalance}
                    weatherByCity={weatherByCity}
                    weatherLoading={weatherLoading}
                    isLocating={isLocating}
                    isBuying={isBuying}
                    sandboxMode={sandboxMode}
                    onDetectLocation={handleDetectLocation}
                    onApplyPreset={handleApplyPreset}
                    onPurchasePolicy={handlePurchasePolicy}
                  />
                </div>

                <div className="lg:col-span-7">
                  <PoliciesPanel
                    cities={monitoredCities}
                    account={account}
                    sandboxMode={sandboxMode}
                    selectedCity={selectedCity}
                    onSelectCity={setSelectedCity}
                    onApplyRecommendation={(cityName, hazardLabel, recThreshold) => {
                      setSelectedCity(cityName);
                      setSelectedHazard(hazardLabel);
                      setThreshold(String(recThreshold));
                    }}
                    policies={effectivePolicies}
                    weatherByCity={weatherByCity}
                    weatherLoading={weatherLoading}
                    weatherError={weatherError}
                    lastWeatherSync={lastWeatherSync}
                    isLocating={isLocating}
                    triggeringPolicyId={triggeringPolicyId}
                    activityLog={activityLog}
                    onDetectLocation={handleDetectLocation}
                    onRefreshWeather={fetchAllWeather}
                    onTriggerPayout={handleTriggerPayout}
                  />
                </div>
              </div>
            </>
          )}
        </main>

        <Footer />
      </div>

      <ToastNotification toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
