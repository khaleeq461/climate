import { useState } from "react";
import {
  Activity,
  ArrowRight,
  Award,
  CheckCircle2,
  Circle,
  CloudRain,
  Compass,
  Cpu,
  Database,
  ExternalLink,
  FlaskConical,
  Globe2,
  Layers,
  Lock,
  Radio,
  RefreshCw,
  ShieldCheck,
  ThermometerSun,
  Wallet,
  Zap,
} from "lucide-react";
import {
  CONTRACT_ADDRESS,
  CERTIFICATE_CONTRACT_ADDRESS,
  ORACLE_SIGNER_ADDRESS,
  FUJI_NETWORK,
} from "../contractConfig";
import { PAKISTAN_CITIES } from "../constants/climateData";
import { analyzeCityWeather } from "../utils/weatherAnalyzer";

const INTERACTIVE_DEMO_STEPS = [
  {
    id: 0,
    tag: "MIN 0–1",
    title: "Wallet & Network Setup (Avalanche Fuji)",
    targetTab: "marketplace",
    actionLabel: "Open Policy Marketplace",
    summary:
      "Connect MetaMask (or toggle Controlled Simulation Mode if evaluating without test AVAX). Verify Chain ID 43113 (0xA869) and check your AVAX balance.",
    expectedOutcome:
      "Header displays connected address, AVAX balance, and green Fuji status; live pool balance (~0.0800 AVAX) loads from AvaShieldV2.",
  },
  {
    id: 1,
    tag: "MIN 1–2",
    title: "Inspect Real Open-Meteo Telemetry & Risk Model",
    targetTab: "telemetry",
    actionLabel: "Open Climate Intelligence",
    summary:
      "Review real UTC observed readings, past 8h hourly history, 3-day historical records, and 5-day NWP forecasts alongside our transparent scoring formula.",
    expectedOutcome:
      "Clearly distinguishes observed measurements (oracle-eligible) from predictive forecasts, with coordinates and UTC timestamp displayed.",
  },
  {
    id: 2,
    tag: "MIN 2–3",
    title: "Purchase Policy & Mint Soulbound Policy NFT",
    targetTab: "marketplace",
    actionLabel: "Configure Sample Policy (0.01 AVAX)",
    summary:
      "Select a hub (e.g., Multan Heat >= 40°C or Swabi Rain >= 50mm) and lock 0.01 AVAX. AvaShieldV2 reserves 4.0x coverage (0.04 AVAX) from unreserved pool liquidity.",
    expectedOutcome:
      "Tx confirms on Fuji, on-chain Policy record is retrieved, and AvaShieldCertificate mints a non-transferable ERC-721 Policy NFT.",
  },
  {
    id: 3,
    tag: "MIN 3–5",
    title: "Verify Oracle Attestation, Payout & Claim NFT",
    targetTab: "dashboard",
    actionLabel: "Go to Dashboard & Certificates",
    summary:
      "Inspect Claim Eligibility Conditions. Test Live Oracle (or run TEST SIMULATION if calm weather holds) to retrieve an EIP-191 attestation, settle AVAX, and inspect the Claim Receipt NFT.",
    expectedOutcome:
      "AVAX payout transfers to policy owner, Policy Status updates to Claimed, Claim Receipt NFT mints with attestation digest & Snowtrace tx proof.",
  },
];

export default function JudgeGuideView({
  account,
  chainId,
  walletBalance,
  cities = PAKISTAN_CITIES,
  weatherByCity = {},
  policies = [],
  certificates = [],
  poolStats = {},
  livePoolStats = {},
  oracleStatus = null,
  sandboxMode = false,
  onSetSandboxMode,
  onConnectWallet,
  onSwitchNetwork,
  onRefreshWeather,
  onNavigate,
}) {
  const [walkthroughStep, setWalkthroughStep] = useState(0);
  const [demoCityName, setDemoCityName] = useState(cities[0]?.name || "Swabi/Topi");
  const [simObservedInput, setSimObservedInput] = useState("48");

  const isFuji = !chainId || chainId.toLowerCase() === "0xa869";
  const hasWeather = Object.keys(weatherByCity).length > 0;
  const hasPolicy = policies.length > 0;
  const hasPolicyNft = certificates.some((c) => c.certType === 0);
  const hasClaim = policies.some((p) => p.claimed);
  const hasClaimNft = certificates.some((c) => c.certType === 1);

  const selectedCityObj =
    cities.find((c) => c.name === demoCityName) || cities[0];
  const selectedWeather = weatherByCity[selectedCityObj?.name];
  const cityAnalysis = analyzeCityWeather(selectedCityObj, selectedWeather);

  const simVal = Number(simObservedInput);
  const sampleThreshold = 40;
  const sampleCoverAvax = 0.04;
  const liveFreeAvax = Number(livePoolStats.freeLiquidity || 0);
  const simBreached = Number.isFinite(simVal) && simVal >= sampleThreshold;

  const checklist = [
    {
      label: "1. Wallet connected or Sandbox activated",
      done: Boolean(account) || sandboxMode,
      tab: "marketplace",
    },
    {
      label: "2. Avalanche Fuji Network verified (43113 / 0xA869)",
      done: sandboxMode || (Boolean(account) && isFuji),
      tab: "marketplace",
    },
    {
      label: "3. Live Open-Meteo UTC weather feed loaded",
      done: hasWeather,
      tab: "telemetry",
    },
    {
      label: "4. Parametric policy created with reserve lock",
      done: hasPolicy,
      tab: "marketplace",
    },
    {
      label: "5. Soulbound Policy NFT verified",
      done: hasPolicyNft,
      tab: "dashboard",
    },
    {
      label: "6. Oracle-attested payout & Claim Receipt NFT",
      done: hasClaim && hasClaimNft,
      tab: "dashboard",
    },
  ];

  const currentStep = INTERACTIVE_DEMO_STEPS[walkthroughStep];

  return (
    <div className="animate-fade-up space-y-6 pb-8">
      {/* Header + Strict Mode Separation Switcher */}
      <section className="glass-card rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-6">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
              <Compass className="h-3.5 w-3.5" />
              International Judge Evaluation Console · 5-Minute Guide
            </span>
            <h1 className="mt-3 text-2xl font-extrabold text-white sm:text-3xl">
              AvaShield End-to-End Platform Demonstration
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              Evaluate the full parametric climate insurance lifecycle—from
              Open-Meteo observations to on-chain policy reserves, EIP-191
              oracle verification, AVAX settlement, and soulbound ERC-721
              certificates—with explicit separation between Live Testnet and
              Controlled Simulation environments.
            </p>
          </div>

          <div className="flex flex-col gap-2 rounded-2xl border border-slate-800 bg-[#070D1B] p-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Select Evaluation Mode (Strictly Isolated)
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onSetSandboxMode(false)}
                className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                  !sandboxMode
                    ? "bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20"
                    : "border border-slate-700 bg-slate-900 text-slate-300 hover:text-white"
                }`}
              >
                <Radio className="h-3.5 w-3.5" />
                <span>LIVE TESTNET</span>
              </button>
              <button
                type="button"
                onClick={() => onSetSandboxMode(true)}
                className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                  sandboxMode
                    ? "bg-violet-500 text-white shadow-md shadow-violet-500/20"
                    : "border border-slate-700 bg-slate-900 text-slate-300 hover:text-white"
                }`}
              >
                <FlaskConical className="h-3.5 w-3.5" />
                <span>CONTROLLED SIM</span>
              </button>
            </div>
          </div>
        </div>

        {/* Strict Mode Banner */}
        <div
          className={`mt-5 rounded-2xl border p-4 text-xs ${
            sandboxMode
              ? "border-violet-400/40 bg-violet-500/10 text-violet-100"
              : "border-emerald-500/35 bg-emerald-500/10 text-emerald-100"
          }`}
        >
          {sandboxMode ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <strong className="font-bold uppercase tracking-wider text-violet-200">
                  CONTROLLED SIMULATION MODE ACTIVE:
                </strong>{" "}
                Uses a separate in-browser state to test hypothetical triggers
                without test AVAX. Results never modify real Fuji contract
                balances ({liveFreeAvax.toFixed(4)} AVAX live free liquidity
                remains untouched).
              </div>
              <span className="rounded bg-violet-500/25 px-2 py-0.5 font-mono text-[10px] font-bold">
                ISOLATED SANDBOX
              </span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <strong className="font-bold uppercase tracking-wider text-[#10B981]">
                  LIVE TESTNET MODE ACTIVE (AVALANCHE FUJI 43113):
                </strong>{" "}
                Executes real MetaMask transactions, deducts/pays real Testnet
                AVAX, verifies backend ECDSA oracle signatures, and mints real
                Snowtrace-verifiable ERC-721 NFTs.
              </div>
              <span className="rounded bg-emerald-500/25 px-2 py-0.5 font-mono text-[10px] font-bold">
                ON-CHAIN REAL STATE
              </span>
            </div>
          )}
        </div>

        {/* Problem & Solution Brief */}
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="glass-card-subtle rounded-2xl p-4 text-xs leading-relaxed">
            <div className="font-bold uppercase tracking-wider text-amber-300">
              1. The Climate Protection Problem
            </div>
            <p className="mt-1.5 text-slate-300">
              Farmers and outdoor laborers across heatwave and flood corridors
              face immediate livelihood shocks, while legacy indemnity policies
              require costly physical claim adjusters, slow paperwork, and
              60–180 day delays before families receive relief.
            </p>
          </div>
          <div className="glass-card-subtle rounded-2xl p-4 text-xs leading-relaxed">
            <div className="font-bold uppercase tracking-wider text-[#10B981]">
              2. The AvaShield Parametric Solution
            </div>
            <p className="mt-1.5 text-slate-300">
              Parametric micro-policies settle strictly on verified weather
              indices (e.g., ≥ 40°C heat or ≥ 50 mm rain). AvaShield locks
              100% of active payout obligations in <code className="font-mono">AvaShieldV2</code>,
              validates backend EIP-191 weather attestations, pays AVAX to the
              owner, and mints immutable ERC-721 Policy &amp; Claim certificates.
            </p>
          </div>
        </div>
      </section>

      {/* 3. Four-Step Interactive Judge Walkthrough + 6. Progress Checklist */}
      <section className="glass-card rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <h2 className="text-lg font-bold text-white">
              Four-Step Interactive Evaluation Guide (~5 Minutes)
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Click each step to view exact instructions and expected outcomes.
            </p>
          </div>
          <span className="font-mono text-xs font-semibold text-[#10B981]">
            {checklist.filter((c) => c.done).length}/{checklist.length} Checks Completed
          </span>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          {INTERACTIVE_DEMO_STEPS.map((step) => {
            const active = walkthroughStep === step.id;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => setWalkthroughStep(step.id)}
                className={`cursor-pointer rounded-2xl border p-3.5 text-left transition ${
                  active
                    ? "border-emerald-400/60 bg-emerald-500/12"
                    : "border-slate-800 bg-[#070D1B] hover:border-slate-700"
                }`}
              >
                <div className="font-mono text-[10px] font-bold text-[#10B981]">
                  {step.tag}
                </div>
                <div className="mt-1 text-xs font-bold text-white">
                  {step.title}
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex flex-col justify-between gap-4 rounded-2xl border border-slate-800 bg-[#070D1B] p-5 lg:flex-row lg:items-center">
          <div className="max-w-3xl space-y-2 text-xs">
            <h3 className="text-sm font-bold text-white">
              {currentStep.title}
            </h3>
            <p className="leading-relaxed text-slate-300">
              <strong>Judge Action:</strong> {currentStep.summary}
            </p>
            <p className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 leading-relaxed text-emerald-200">
              <strong>Expected Outcome:</strong> {currentStep.expectedOutcome}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate(currentStep.targetTab)}
            className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:brightness-110"
          >
            <span>{currentStep.actionLabel}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Live State Checklist */}
        <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {checklist.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => onNavigate(item.tab)}
              className={`flex cursor-pointer items-center justify-between rounded-xl border p-3 text-left text-xs transition ${
                item.done
                  ? "border-[#10B981]/35 bg-[#10B981]/10 text-emerald-100"
                  : "border-slate-800 bg-[#070D1B] text-slate-300 hover:border-slate-700"
              }`}
            >
              <div className="flex items-center gap-2.5">
                {item.done ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#10B981]" />
                ) : (
                  <Circle className="h-4 w-4 shrink-0 text-slate-500" />
                )}
                <span className="font-medium">{item.label}</span>
              </div>
              <ArrowRight className="h-3 w-3 shrink-0 text-slate-400" />
            </button>
          ))}
        </div>
      </section>

      {/* 4 & 5: Wallet & Avalanche Fuji Config + 6 & 8: Live Weather & Hypothetical Trigger Sandbox */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Wallet & Fuji Network Card */}
        <section className="glass-card rounded-3xl p-6">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <Wallet className="h-5 w-5 text-[#10B981]" />
              <h2 className="text-base font-bold text-white">
                Wallet Setup &amp; Avalanche Fuji Details
              </h2>
            </div>
            {!account ? (
              <button
                type="button"
                onClick={onConnectWallet}
                className="cursor-pointer rounded-lg bg-emerald-500 px-3 py-1.5 text-[11px] font-bold text-slate-950 hover:brightness-110"
              >
                Connect MetaMask
              </button>
            ) : !isFuji ? (
              <button
                type="button"
                onClick={onSwitchNetwork}
                className="cursor-pointer rounded-lg bg-[#E84142] px-3 py-1.5 text-[11px] font-bold text-white"
              >
                Switch to Fuji
              </button>
            ) : (
              <span className="rounded-md bg-emerald-500/20 px-2 py-1 font-mono text-[10px] font-bold text-emerald-300">
                Connected ({Number(walletBalance).toFixed(3)} AVAX)
              </span>
            )}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl bg-[#070D1B] p-3">
              <div className="text-[10px] text-slate-400">Network Name</div>
              <div className="mt-0.5 font-semibold text-white">
                {FUJI_NETWORK.chainName}
              </div>
            </div>
            <div className="rounded-xl bg-[#070D1B] p-3">
              <div className="text-[10px] text-slate-400">Chain ID / Hex</div>
              <div className="mt-0.5 font-mono font-semibold text-white">
                43113 ({FUJI_NETWORK.chainId})
              </div>
            </div>
            <div className="col-span-2 rounded-xl bg-[#070D1B] p-3">
              <div className="text-[10px] text-slate-400">Primary Public RPC</div>
              <div className="mt-0.5 break-all font-mono text-[11px] text-sky-300">
                https://avalanche-fuji-c-chain-rpc.publicnode.com
              </div>
            </div>
            <div className="col-span-2 rounded-xl bg-[#070D1B] p-3">
              <div className="text-[10px] text-slate-400">
                Live Testnet Pool Solvency ({!sandboxMode ? "Active Mode" : "Live Reference"})
              </div>
              <div className="mt-0.5 flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
                <span className="text-white">
                  Balance: {Number(livePoolStats.poolBalance || 0).toFixed(4)} AVAX
                </span>
                <span className="text-[#10B981]">
                  Free: {liveFreeAvax.toFixed(4)} AVAX
                </span>
                <span className="text-sky-300">
                  Paid Out: {Number(livePoolStats.payoutsDisbursed || 0).toFixed(4)} AVAX
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Live Weather Demo + Controlled Simulation Sandbox Widget */}
        <section className="glass-card rounded-3xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-sky-400" />
              <h2 className="text-base font-bold text-white">
                Live Weather vs. Controlled Trigger Sandbox
              </h2>
            </div>
            <button
              type="button"
              onClick={onRefreshWeather}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-[#070D1B] px-2.5 py-1 text-[11px] text-slate-200 hover:border-slate-600"
            >
              <RefreshCw className="h-3 w-3 text-[#10B981]" />
              <span>Sync Open-Meteo</span>
            </button>
          </div>

          <div className="mt-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <select
                value={selectedCityObj?.name}
                onChange={(e) => setDemoCityName(e.target.value)}
                aria-label="Select demo city weather"
                className="rounded-xl border border-slate-700 bg-[#070D1B] px-3 py-1.5 text-xs text-white outline-none focus:border-emerald-400"
              >
                {cities.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name} ({c.lat}, {c.lon})
                  </option>
                ))}
              </select>
              <span className="font-mono text-[10px] text-slate-400">
                UTC: {selectedWeather?.observedAtIso || "Syncing..."}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#070D1B] p-3">
              <div>
                <div className="flex items-center gap-1 text-[10px] text-slate-400">
                  <ThermometerSun className="h-3 w-3 text-amber-400" />
                  <span>Live Observed</span>
                </div>
                <div className="mt-0.5 font-mono font-bold text-white">
                  {selectedWeather?.temperature != null
                    ? `${selectedWeather.temperature}°C`
                    : "--"}
                </div>
              </div>
              <div>
                <div className="flex items-center gap-1 text-[10px] text-slate-400">
                  <CloudRain className="h-3 w-3 text-sky-400" />
                  <span>Rain</span>
                </div>
                <div className="mt-0.5 font-mono font-bold text-sky-300">
                  {selectedWeather?.precipitation != null
                    ? `${selectedWeather.precipitation} mm`
                    : "--"}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">Risk Index</div>
                <div className="mt-0.5 font-mono font-bold text-[#10B981]">
                  {cityAnalysis.riskScore}/100 ({cityAnalysis.riskLevel})
                </div>
              </div>
            </div>

            {/* Isolated Hypothetical Climate Simulator */}
            <div className="rounded-xl border border-violet-400/35 bg-violet-500/8 p-3">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-violet-200">
                <span>Controlled Simulation Evaluator (Hypothetical)</span>
                <span>Does NOT Execute On-Chain</span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <label className="text-[11px] text-slate-300">
                  Simulated Temp (°C) vs ≥40°C Trigger:
                </label>
                <input
                  type="number"
                  value={simObservedInput}
                  onChange={(e) => setSimObservedInput(e.target.value)}
                  className="w-20 rounded-lg border border-violet-400/40 bg-[#050A14] px-2 py-1 font-mono text-xs text-white outline-none"
                />
                <span
                  className={`rounded-md px-2 py-1 font-mono text-[10px] font-bold ${
                    simBreached
                      ? "bg-[#10B981]/20 text-[#6ee7b7]"
                      : "bg-slate-800 text-slate-300"
                  }`}
                >
                  {simBreached
                    ? `Hypothetical Trigger Met → Would qualify for ${sampleCoverAvax} AVAX (4.0x)`
                    : "Below 40°C Trigger → Rejected by Oracle"}
                </span>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* 9, 11, 12: Oracle Attestation Verification, NFT Verification & Contract Explorer Links */}
      <section className="glass-card rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#10B981]" />
            <h2 className="text-lg font-bold text-white">
              Oracle Attestation, NFT Certificates &amp; Smart Contract Verification
            </h2>
          </div>
          <div className="flex gap-2 text-xs">
            <button
              type="button"
              onClick={() => onNavigate("dashboard")}
              className="cursor-pointer rounded-lg border border-slate-700 bg-[#070D1B] px-3 py-1 font-semibold text-sky-300 hover:border-sky-400/50"
            >
              Inspect Owned NFTs ({certificates.length}) →
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
          <a
            href={`https://testnet.snowtrace.io/address/${CONTRACT_ADDRESS}`}
            target="_blank"
            rel="noopener noreferrer"
            className="glass-card-subtle flex items-center justify-between rounded-2xl p-4 text-xs transition hover:border-emerald-400/50"
          >
            <div className="min-w-0">
              <div className="text-slate-400">AvaShieldV2 Solvency Pool</div>
              <div className="mt-1 truncate font-mono font-semibold text-white">
                {CONTRACT_ADDRESS}
              </div>
              <div className="mt-1 text-[10px] text-[#10B981]">
                Pool State: {poolStats.isPaused ? "Paused" : "Active"} · Caps 80% / 90%
              </div>
            </div>
            <ExternalLink className="ml-2 h-4 w-4 shrink-0 text-[#10B981]" />
          </a>

          <a
            href={`https://testnet.snowtrace.io/address/${CERTIFICATE_CONTRACT_ADDRESS}`}
            target="_blank"
            rel="noopener noreferrer"
            className="glass-card-subtle flex items-center justify-between rounded-2xl p-4 text-xs transition hover:border-sky-400/50"
          >
            <div className="min-w-0">
              <div className="text-slate-400">AvaShieldCertificate (ERC-721)</div>
              <div className="mt-1 truncate font-mono font-semibold text-white">
                {CERTIFICATE_CONTRACT_ADDRESS}
              </div>
              <div className="mt-1 text-[10px] text-sky-300">
                Soulbound Policy &amp; Claim Receipts · Zero PII
              </div>
            </div>
            <ExternalLink className="ml-2 h-4 w-4 shrink-0 text-sky-400" />
          </a>

          <div className="glass-card-subtle rounded-2xl p-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Authorized Oracle Signer</span>
              <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[9px] text-emerald-300">
                {oracleStatus?.status === "operational" ? "API READY" : "EIP-191"}
              </span>
            </div>
            <div className="mt-1 truncate font-mono font-semibold text-amber-200">
              {ORACLE_SIGNER_ADDRESS}
            </div>
            <div className="mt-1 text-[10px] text-slate-400">
              TTL: {oracleStatus?.attestationValiditySeconds || 3600}s · Digest Replay Guarded
            </div>
          </div>
        </div>
      </section>

      {/* 13, 14, 15: Visual Architecture Diagram, Security Model & Real-World Impact */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="glass-card rounded-3xl p-6 lg:col-span-7">
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-[#10B981]" />
            <h2 className="text-base font-bold text-white">
              End-to-End Architecture &amp; Security Controls
            </h2>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 text-[11px]">
            <div className="rounded-xl border border-slate-800 bg-[#070D1B] p-3">
              <Globe2 className="h-4 w-4 text-sky-400" />
              <div className="mt-2 font-bold text-white">1. Open-Meteo</div>
              <div className="mt-0.5 text-slate-400">
                UTC observations + GPS coords
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#070D1B] p-3">
              <Cpu className="h-4 w-4 text-amber-300" />
              <div className="mt-2 font-bold text-white">2. Backend Oracle</div>
              <div className="mt-0.5 text-slate-400">
                Checks TTL, site &amp; signs EIP-191
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#070D1B] p-3">
              <Database className="h-4 w-4 text-[#10B981]" />
              <div className="mt-2 font-bold text-white">3. AvaShieldV2</div>
              <div className="mt-0.5 text-slate-400">
                ReentrancyGuard + Reserve Pool
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#070D1B] p-3">
              <Award className="h-4 w-4 text-emerald-300" />
              <div className="mt-2 font-bold text-white">4. ERC-721 NFTs</div>
              <div className="mt-0.5 text-slate-400">
                Soulbound Policy &amp; Receipt
              </div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs text-slate-300">
            <div className="flex items-start gap-2 rounded-xl bg-[#070D1B] p-3">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#10B981]" />
              <span>
                <strong>OpenZeppelin V5 Hardened:</strong> AccessControl,
                ReentrancyGuard, Pausable, and ECDSA prevent unauthorized claims
                and replays.
              </span>
            </div>
            <div className="flex items-start gap-2 rounded-xl bg-[#070D1B] p-3">
              <Zap className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
              <span>
                <strong>Sustainable Tiers:</strong> Tail thresholds (≥40°C /
                ≥50mm) pay 4.0x; moderate triggers (35–39°C / 30–49mm) pay 2.5x.
              </span>
            </div>
          </div>
        </section>

        <section className="glass-card rounded-3xl p-6 lg:col-span-5">
          <div className="flex items-center gap-2">
            <Globe2 className="h-5 w-5 text-sky-400" />
            <h2 className="text-base font-bold text-white">
              Real-World Impact &amp; Scalability
            </h2>
          </div>
          <ul className="mt-4 space-y-2.5 text-xs text-slate-300">
            <li className="rounded-xl border border-slate-800 bg-[#070D1B] p-3">
              <strong className="text-white">Closing Protection Gaps:</strong>{" "}
              Enables rapid parametric relief for smallholder farmers and heat-exposed
              workers where physical loss adjustment is economically unviable.
            </li>
            <li className="rounded-xl border border-slate-800 bg-[#070D1B] p-3">
              <strong className="text-white">Scalability Path:</strong> Transition
              from single-signer testnet attestation to Chainlink Functions DON
              quorum, USDC reserve vaults, and Avalanche L1 reinsurance partners.
            </li>
          </ul>
          <button
            type="button"
            onClick={() => onNavigate("architecture")}
            className="mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-[#070D1B] px-4 py-2 text-xs font-semibold text-sky-300 hover:border-sky-400/50"
          >
            <span>Open Full Architecture &amp; Transparency Page</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </section>
      </div>
    </div>
  );
}
