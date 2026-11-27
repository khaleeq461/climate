import { useCallback, useEffect, useState } from "react";
import { ethers } from "ethers";
import { Info } from "lucide-react";
import {
  CONTRACT_ABI,
  CONTRACT_ADDRESS,
  FUJI_NETWORK,
} from "./contractConfig";
import { HAZARD_TYPES, PAKISTAN_CITIES } from "./constants/climateData";
import Navbar from "./components/Navbar";
import HeroStats from "./components/HeroStats";
import BuyPolicyForm from "./components/BuyPolicyForm";
import PoliciesPanel from "./components/PoliciesPanel";
import ToastNotification from "./components/ToastNotification";
import Footer from "./components/Footer";

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";
const FUJI_CHAIN_ID_NUM = 43113;
const FUJI_NETWORK_CONFIG = ethers.Network.from(FUJI_CHAIN_ID_NUM);

let cachedReadProvider = null;
function getFujiReadProvider() {
  if (!cachedReadProvider) {
    cachedReadProvider = new ethers.JsonRpcProvider(
      FUJI_NETWORK.rpcUrls[0],
      FUJI_NETWORK_CONFIG,
      {
        staticNetwork: FUJI_NETWORK_CONFIG,
        batchMaxCount: 1,
      }
    );
  }
  return cachedReadProvider;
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
  return (
    err.reason ||
    err.shortMessage ||
    err?.info?.error?.message ||
    err.message ||
    "Transaction failed."
  );
}

export default function App() {
  const [account, setAccount] = useState("");
  const [chainId, setChainId] = useState("");
  const [poolBalance, setPoolBalance] = useState("0");
  const [totalActivePolicies, setTotalActivePolicies] = useState(0);
  const [policies, setPolicies] = useState([]);

  // Buy form state
  const [selectedCity, setSelectedCity] = useState(PAKISTAN_CITIES[0].name);
  const [selectedHazard, setSelectedHazard] = useState(HAZARD_TYPES[0].label);
  const [threshold, setThreshold] = useState(
    String(HAZARD_TYPES[0].defaultThreshold)
  );
  const [premium, setPremium] = useState("0.05");

  // Live weather state
  const [weatherByCity, setWeatherByCity] = useState({});
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState("");

  // Loading & toast state
  const [isConnecting, setIsConnecting] = useState(false);
  const [isFunding, setIsFunding] = useState(false);
  const [isBuying, setIsBuying] = useState(false);
  const [triggeringPolicyId, setTriggeringPolicyId] = useState(null);
  const [toast, setToast] = useState(null);

  const isContractConfigured =
    CONTRACT_ADDRESS &&
    CONTRACT_ADDRESS.toLowerCase() !== ZERO_ADDRESS.toLowerCase();

  const showToast = useCallback((nextToast) => {
    setToast(nextToast);
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 9000);
    return () => clearTimeout(timer);
  }, [toast]);

  const fetchAllWeather = useCallback(async () => {
    setWeatherLoading(true);
    setWeatherError("");
    try {
      const results = await Promise.allSettled(
        PAKISTAN_CITIES.map(async (city) => {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 8000);
          try {
            const url = `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&current=temperature_2m,precipitation`;
            const res = await fetch(url, { signal: controller.signal });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            const current = data?.current;
            return {
              name: city.name,
              temperature:
                typeof current?.temperature_2m === "number"
                  ? current.temperature_2m
                  : null,
              precipitation:
                typeof current?.precipitation === "number"
                  ? current.precipitation
                  : null,
            };
          } finally {
            clearTimeout(timeoutId);
          }
        })
      );

      const nextWeather = {};
      let successCount = 0;
      for (const item of results) {
        if (item.status === "fulfilled") {
          successCount += 1;
          nextWeather[item.value.name] = {
            temperature: item.value.temperature,
            precipitation: item.value.precipitation,
          };
        }
      }

      if (successCount > 0) {
        setWeatherByCity((prev) => ({ ...prev, ...nextWeather }));
      }
      if (successCount === 0) {
        setWeatherError(
          "Open-Meteo weather feed is temporarily unreachable. Policy actions remain available."
        );
      } else if (successCount < PAKISTAN_CITIES.length) {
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
  }, []);

  const refreshContractData = useCallback(
    async (userAddress) => {
      if (!isContractConfigured) {
        setPoolBalance("0");
        setTotalActivePolicies(0);
        setPolicies([]);
        return;
      }

      try {
        const readProvider = getFujiReadProvider();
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
          const rawPolicies = await contract.getUserPolicies(targetUser);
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
          setPolicies([]);
        }
      } catch (err) {
        console.error("Contract refresh failed:", err);
      }
    },
    [account, isContractConfigured]
  );

  const switchToFuji = useCallback(async () => {
    if (!window.ethereum) {
      throw new Error("MetaMask is not installed.");
    }

    const currentChain = await window.ethereum.request({
      method: "eth_chainId",
    });
    if (currentChain?.toLowerCase() === FUJI_NETWORK.chainId.toLowerCase()) {
      setChainId(currentChain);
      return;
    }

    try {
      await window.ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: FUJI_NETWORK.chainId }],
      });
    } catch (switchErr) {
      if (isChainNotAddedError(switchErr)) {
        await window.ethereum.request({
          method: "wallet_addEthereumChain",
          params: [FUJI_NETWORK],
        });
      } else {
        throw switchErr;
      }
    }

    const updatedChainId = await window.ethereum.request({
      method: "eth_chainId",
    });
    setChainId(updatedChainId);
  }, []);

  const handleSwitchNetwork = useCallback(async () => {
    try {
      await switchToFuji();
      await refreshContractData();
      showToast({
        type: "success",
        title: "Switched to Avalanche Fuji",
        message: "MetaMask is now connected to Avalanche Fuji C-Chain.",
      });
    } catch (err) {
      showToast({
        type: "error",
        title: "Network Switch Failed",
        message: parseEthersError(err),
      });
    }
  }, [refreshContractData, showToast, switchToFuji]);

  const connectWallet = useCallback(async () => {
    if (!window.ethereum) {
      showToast({
        type: "error",
        title: "MetaMask Not Detected",
        message:
          "Please install MetaMask to connect to Avalanche Fuji Testnet.",
      });
      return;
    }

    setIsConnecting(true);
    try {
      const accounts = await window.ethereum.request({
        method: "eth_requestAccounts",
      });
      await switchToFuji();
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
  }, [refreshContractData, showToast, switchToFuji]);

  // Initial weather + contract load + MetaMask listeners
  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      await Promise.resolve();
      if (!active) return;
      await Promise.all([fetchAllWeather(), refreshContractData()]);
    };
    bootstrap();
    return () => {
      active = false;
    };
  }, [fetchAllWeather, refreshContractData]);

  useEffect(() => {
    if (!window.ethereum) return undefined;

    const initConnected = async () => {
      try {
        const [accounts, currentChain] = await Promise.all([
          window.ethereum.request({ method: "eth_accounts" }),
          window.ethereum.request({ method: "eth_chainId" }),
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

    initConnected();

    const handleAccountsChanged = (accounts) => {
      const next = accounts[0] || "";
      setAccount(next);
      refreshContractData(next);
    };

    const handleChainChanged = (nextChainId) => {
      setChainId(nextChainId);
      refreshContractData();
    };

    window.ethereum.on("accountsChanged", handleAccountsChanged);
    window.ethereum.on("chainChanged", handleChainChanged);

    return () => {
      window.ethereum.removeListener("accountsChanged", handleAccountsChanged);
      window.ethereum.removeListener("chainChanged", handleChainChanged);
    };
  }, [refreshContractData]);

  const getWriteContract = async () => {
    if (!isContractConfigured) {
      throw new Error(
        "CONTRACT_ADDRESS is still the placeholder. Deploy contracts/AvaShield.sol to Avalanche Fuji and set CONTRACT_ADDRESS in src/contractConfig.js."
      );
    }
    if (!window.ethereum) {
      throw new Error("MetaMask is not installed.");
    }
    let activeAccount = account;
    if (!activeAccount) {
      const accounts = await window.ethereum.request({
        method: "eth_requestAccounts",
      });
      activeAccount = accounts[0];
      if (!activeAccount) {
        throw new Error("No wallet account authorized.");
      }
      setAccount(activeAccount);
    }
    await switchToFuji();
    const provider = new ethers.BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    return new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);
  };

  const handleFundPool = async () => {
    setIsFunding(true);
    try {
      const contract = await getWriteContract();
      const tx = await contract.fundPool({
        value: ethers.parseEther("0.2"),
      });
      await tx.wait();
      await refreshContractData();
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
      const contract = await getWriteContract();
      const tx = await contract.buyPolicy(
        selectedCity,
        selectedHazard,
        BigInt(thresholdNum),
        { value: premiumWei }
      );
      await tx.wait();
      await refreshContractData();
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

  const handleTriggerPayout = async (policy) => {
    setTriggeringPolicyId(policy.id);
    try {
      const contract = await getWriteContract();
      const simulatedValue = Number(policy.threshold) + 10;
      const tx = await contract.triggerPayout(
        BigInt(policy.id),
        BigInt(simulatedValue)
      );
      await tx.wait();
      await refreshContractData();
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

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#0B0F19] text-slate-100">
      {/* Subtle Ambient Glows */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 -left-32 h-96 w-96 rounded-full bg-[#E84142]/12 blur-[120px]" />
        <div className="absolute top-1/3 -right-32 h-96 w-96 rounded-full bg-[#10B981]/10 blur-[130px]" />
      </div>

      <div className="relative z-10 flex min-h-screen flex-col">
        <Navbar
          account={account}
          chainId={chainId}
          poolBalance={poolBalance}
          isConnecting={isConnecting}
          onConnectWallet={connectWallet}
          onSwitchNetwork={handleSwitchNetwork}
        />

        <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8">
          {!isContractConfigured && (
            <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <div>
                <span className="font-semibold">Contract Deployment Required:</span>{" "}
                Deploy <code className="rounded bg-black/30 px-1.5 py-0.5 font-mono">contracts/AvaShield.sol</code> to Avalanche Fuji Testnet and replace{" "}
                <code className="rounded bg-black/30 px-1.5 py-0.5 font-mono">CONTRACT_ADDRESS</code> in{" "}
                <code className="rounded bg-black/30 px-1.5 py-0.5 font-mono">src/contractConfig.js</code> to enable on-chain transactions.
              </div>
            </div>
          )}

          <HeroStats
            poolBalance={poolBalance}
            activePoliciesCount={totalActivePolicies}
            isFunding={isFunding}
            onFundPool={handleFundPool}
          />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <BuyPolicyForm
                selectedCity={selectedCity}
                onSelectCity={setSelectedCity}
                selectedHazard={selectedHazard}
                onSelectHazard={handleSelectHazard}
                threshold={threshold}
                onChangeThreshold={setThreshold}
                premium={premium}
                onChangePremium={setPremium}
                weatherByCity={weatherByCity}
                weatherLoading={weatherLoading}
                isBuying={isBuying}
                onPurchasePolicy={handlePurchasePolicy}
              />
            </div>

            <div className="lg:col-span-7">
              <PoliciesPanel
                account={account}
                policies={policies}
                weatherByCity={weatherByCity}
                weatherLoading={weatherLoading}
                weatherError={weatherError}
                triggeringPolicyId={triggeringPolicyId}
                onRefreshWeather={fetchAllWeather}
                onTriggerPayout={handleTriggerPayout}
              />
            </div>
          </div>
        </main>

        <Footer />
      </div>

      <ToastNotification toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
