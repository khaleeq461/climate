import { useState } from "react";
import {
  Activity,
  ArrowRight,
  Award,
  CheckCircle2,
  CloudRain,
  Compass,
  Cpu,
  Database,
  ExternalLink,
  Flame,
  Globe2,
  Lock,
  Radio,
  ShieldCheck,
  ThermometerSun,
  Wallet,
  Zap,
} from "lucide-react";
import {
  CONTRACT_ADDRESS,
  CERTIFICATE_CONTRACT_ADDRESS,
  ORACLE_SIGNER_ADDRESS,
} from "../contractConfig";
import { PAKISTAN_CITIES } from "../constants/climateData";
import { analyzeCityWeather } from "../utils/weatherAnalyzer";

const LIFECYCLE_STEPS = [
  {
    id: 0,
    step: "STEP 01",
    title: "Real-Time Climate Monitoring",
    shortTitle: "Monitor Telemetry",
    icon: Compass,
    accent: "text-sky-400",
    summary:
      "Select a seeded climate risk corridor or detect live browser GPS coordinates worldwide. AvaShield separates verified Open-Meteo observed readings from 5-day predictive NWP forecasts.",
    detailTitle: "What happens at Step 01",
    bullets: [
      "Open-Meteo queries current UTC conditions, past 8h hourly measurements, 3-day history, and 5-day forecast.",
      "Transparent risk index combines Heat % (vs 40°C), Rain % (vs 50mm), and Humidity Stress.",
      "GPS detection embeds verified (lat, lon) coordinates directly inside the policy's on-chain location string.",
    ],
    contractArtifact: "Data Feed: Open-Meteo UTC · Non-custodial",
  },
  {
    id: 1,
    step: "STEP 02",
    title: "Purchase Micro-Policy & Soulbound NFT",
    shortTitle: "Lock Cover & NFT",
    icon: ShieldCheck,
    accent: "text-[#10B981]",
    summary:
      "Lock an AVAX premium (from 0.005 AVAX) for Extreme Heat (>= 35°C) or Heavy Rainfall (>= 30mm). AvaShieldV2 reserves tiered 2.5x–4.0x coverage on-chain.",
    detailTitle: "On-chain execution at Step 02",
    bullets: [
      "AvaShieldV2.calculateCoverage checks actuarial floors and caps single policy at 80% & utilization at 90%.",
      "100% of payoutAmount locks inside totalReservedLiability before issuance.",
      "AvaShieldCertificate auto-mints a non-transferable Soulbound ERC-721 Policy NFT (zero PII).",
    ],
    contractArtifact: "Call: buyPolicy(city, hazard, threshold, duration)",
  },
  {
    id: 2,
    step: "STEP 03",
    title: "Backend Oracle Verification & ECDSA Sign",
    shortTitle: "Oracle Attests",
    icon: Cpu,
    accent: "text-amber-300",
    summary:
      "Frontend readings never trigger payouts. When conditions breach trigger thresholds, /api/oracle-attest verifies policy state on Fuji and live UTC observations server-side.",
    detailTitle: "Cryptographic validation at Step 03",
    bullets: [
      "Backend oracle confirms site coordinates, Open-Meteo freshness (<= 1 hour), and replay uniqueness.",
      "ORACLE_ROLE key signs an EIP-191 digest bound to chainId, contract, policyId, holder, and dataSourceHash.",
      "Judge demos mark synthetic events as TEST SIMULATION both in metadata and on-chain logs.",
    ],
    contractArtifact: "API: POST /api/oracle-attest -> EIP-191 Signature",
  },
  {
    id: 3,
    step: "STEP 04",
    title: "Automated AVAX Payout & Claim Receipt NFT",
    shortTitle: "Payout & Receipt",
    icon: Zap,
    accent: "text-[#10B981]",
    summary:
      "The policy owner submits the oracle signature to claimWithAttestation. Once ECDSA, expiry, and nonce checks pass, AVAX transfers straight to the holder wallet.",
    detailTitle: "Final settlement at Step 04",
    bullets: [
      "ReentrancyGuard + Checks-Effects-Interactions transition PolicyStatus to Claimed and prevent duplicates.",
      "Owner-only access (msg.sender == holder) sends 2.5x–4.0x AVAX directly to the insured wallet.",
      "Claim Receipt ERC-721 NFT mints after payout with claim reference digest and Snowtrace link.",
    ],
    contractArtifact: "Call: claimWithAttestation(...) -> AVAX Transfer",
  },
];

export default function LandingHome({
  cities = PAKISTAN_CITIES,
  weatherByCity,
  poolStats,
  onLaunchMarketplace,
  onOpenDashboard,
  onOpenTelemetry,
  onOpenRiskPool,
  onOpenTransparency,
  onSelectCityAndOpenApp,
}) {
  const [activeStepIdx, setActiveStepIdx] = useState(0);

  const hottestCity = cities.reduce((best, city) => {
    const temp = weatherByCity[city.name]?.temperature;
    if (typeof temp !== "number") return best;
    if (!best || temp > best.temp) return { name: city.name, temp };
    return best;
  }, null);

  const poolBalNum = Number(poolStats.poolBalance) || 0;
  const reservedNum = Number(poolStats.reservedLiability) || 0;
  const utilizationPct =
    poolBalNum > 0 ? Math.min(100, Math.round((reservedNum / poolBalNum) * 100)) : 0;

  const activeLifecycle = LIFECYCLE_STEPS[activeStepIdx];
  const ActiveStepIcon = activeLifecycle.icon;

  return (
    <div className="animate-fade-up space-y-12 pb-8">
      {/* 1. HERO SECTION — Answers What AvaShield Is & Core Value Proposition */}
      <section className="glass-card relative overflow-hidden rounded-3xl p-6 sm:p-10">
        <div className="pointer-events-none absolute -top-28 right-0 h-80 w-80 rounded-full bg-[#10B981]/15 blur-[120px]" />
        <div className="pointer-events-none absolute -bottom-28 left-8 h-72 w-72 rounded-full bg-sky-500/10 blur-[120px]" />

        <div className="relative grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#10B981]/35 bg-[#10B981]/10 px-3 py-1 text-xs font-semibold text-[#6ee7b7]">
                <Radio className="h-3.5 w-3.5 text-[#10B981]" />
                <span>Live on Avalanche Fuji Testnet (43113)</span>
              </span>
              <a
                href={`https://testnet.snowtrace.io/address/${CONTRACT_ADDRESS}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-900/80 px-3 py-1 font-mono text-[11px] text-slate-300 transition hover:border-emerald-400/50 hover:text-white"
              >
                <span>
                  Pool {CONTRACT_ADDRESS.slice(0, 6)}...
                  {CONTRACT_ADDRESS.slice(-4)}
                </span>
                <ExternalLink className="h-3 w-3" />
              </a>
              {CERTIFICATE_CONTRACT_ADDRESS && (
                <a
                  href={`https://testnet.snowtrace.io/address/${CERTIFICATE_CONTRACT_ADDRESS}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-full border border-sky-400/25 bg-sky-500/10 px-3 py-1 font-mono text-[11px] text-sky-200 transition hover:border-sky-400/50"
                >
                  <span>ERC-721 Certificates</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>

            <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-white sm:text-5xl sm:leading-[1.08]">
              Climate Protection.{" "}
              <span className="bg-gradient-to-r from-[#10B981] via-teal-300 to-sky-400 bg-clip-text text-transparent">
                Automated. Transparent. Instant.
              </span>
            </h1>

            <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300">
              <strong className="text-white">AvaShield</strong> is a
              decentralized parametric climate micro-insurance platform.
              Individuals and farmers protect livelihoods against extreme heat
              and monsoon flooding with small AVAX premiums backed by verified
              pool reserves, soulbound <strong className="text-sky-300">Policy NFTs</strong>,
              oracle-signed weather triggers, and automated payouts upon
              verified threshold breaches.
            </p>

            {/* Primary Fintech CTAs */}
            <div className="mt-7 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={onLaunchMarketplace}
                className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 px-6 py-3.5 text-sm font-bold text-slate-950 shadow-xl shadow-emerald-500/25 transition hover:brightness-110"
              >
                <span>Protect Yourself</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={onOpenTelemetry}
                className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-slate-700 bg-slate-900/75 px-5 py-3.5 text-sm font-semibold text-white transition hover:border-sky-400/50 hover:bg-slate-800"
              >
                <Activity className="h-4 w-4 text-sky-400" />
                <span>Climate Intelligence</span>
              </button>

              <button
                type="button"
                onClick={onOpenDashboard}
                className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-5 py-3.5 text-sm font-semibold text-slate-200 transition hover:border-emerald-400/40 hover:bg-white/10"
              >
                <Award className="h-4 w-4 text-[#10B981]" />
                <span>Dashboard &amp; NFTs</span>
              </button>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
                OpenZeppelin ReentrancyGuard &amp; ECDSA Oracle
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
                Real Open-Meteo UTC Weather Verification
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
                100% Active Reserve Solvency Check
              </span>
            </div>
          </div>

          {/* Right Live Protocol Telemetry Card (100% Real Fuji Metrics) */}
          <div className="lg:col-span-5">
            <div className="glass-card-subtle rounded-2xl border border-slate-700/70 p-5">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-[#10B981]" />
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-200">
                    Real-Time Pool &amp; Telemetry
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onOpenRiskPool}
                  className="cursor-pointer rounded-md bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300 hover:bg-emerald-500/25"
                >
                  Inspect Pool →
                </button>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#070D1B] p-3.5 ring-1 ring-slate-800">
                  <div className="text-[11px] text-slate-400">
                    Pool Balance (Fuji)
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold text-white">
                    {poolBalNum.toFixed(4)}{" "}
                    <span className="text-xs text-[#10B981]">AVAX</span>
                  </div>
                </div>

                <div className="rounded-xl bg-[#070D1B] p-3.5 ring-1 ring-slate-800">
                  <div className="text-[11px] text-slate-400">
                    Unreserved Liquidity
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold text-[#10B981]">
                    {Number(poolStats.freeLiquidity).toFixed(4)}{" "}
                    <span className="text-xs">AVAX</span>
                  </div>
                </div>

                <div className="rounded-xl bg-[#070D1B] p-3.5 ring-1 ring-slate-800">
                  <div className="text-[11px] text-slate-400">
                    Active Policies / Paid Out
                  </div>
                  <div className="mt-1 font-mono text-sm font-bold text-white">
                    {poolStats.activePolicies} active ·{" "}
                    <span className="text-sky-300">
                      {Number(poolStats.payoutsDisbursed).toFixed(3)} AVAX
                    </span>
                  </div>
                </div>

                <div className="rounded-xl bg-[#070D1B] p-3.5 ring-1 ring-slate-800">
                  <div className="text-[11px] text-slate-400">
                    Peak Hub Observed
                  </div>
                  <div className="mt-1 truncate font-mono text-sm font-bold text-amber-300">
                    {hottestCity
                      ? `${hottestCity.name} (${hottestCity.temp}°C)`
                      : "Syncing..."}
                  </div>
                </div>
              </div>

              {/* Live Utilization Bar */}
              <div className="mt-4 rounded-xl border border-slate-800 bg-[#070D1B] p-3 text-xs">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-300">
                    Pool Reserve Utilization (Cap: 90%)
                  </span>
                  <span className="font-mono font-bold text-[#10B981]">
                    {utilizationPct}% reserved
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#10B981] to-sky-400 transition-all duration-500"
                    style={{ width: `${utilizationPct}%` }}
                  />
                </div>
                <div className="mt-2 text-[11px] leading-relaxed text-slate-400">
                  Tiered cover (<strong className="text-slate-200">2.5x</strong> moderate /{" "}
                  <strong className="text-slate-200">4.0x</strong> tail) is reserved inside{" "}
                  <code className="font-mono text-slate-300">totalReservedLiability</code>{" "}
                  while free liquidity covers issuance.
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. PROBLEM & WHY BLOCKCHAIN IS NECESSARY */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#10B981]">
              Problem Statement &amp; On-Chain Necessity
            </span>
            <h2 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
              Why Climate Micro-Insurance Requires Smart Contracts
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenTransparency}
            className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-sky-300 hover:underline"
          >
            <span>Inspect Security &amp; Contracts</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="glass-card rounded-2xl p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300 ring-1 ring-amber-400/30">
              <Flame className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-base font-bold text-white">
              The Problem: Slow, Exclusionary Coverage
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              Farmers and urban workers exposed to 45°C heatwaves and flash
              floods lose income immediately, yet traditional indemnity policies
              require costly physical adjusters, high minimums, and 60–180 day
              claim cycles.
            </p>
          </div>

          <div className="glass-card rounded-2xl p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-300 ring-1 ring-sky-400/30">
              <Database className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-base font-bold text-white">
              Why Blockchain: Provable Solvency &amp; Zero Discretion
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              Smart contracts publicly ring-fence reserved liabilities on
              Avalanche Fuji—no opaque balance sheet can over-promise cover, and
              no insurer agent can arbitrarily deny an oracle-verified payout
              once policy triggers are met.
            </p>
          </div>

          <div className="glass-card rounded-2xl p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#10B981]/15 text-[#10B981] ring-1 ring-[#10B981]/30">
              <Wallet className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-base font-bold text-white">
              How Payouts Reach Policyholders
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              When Open-Meteo records a threshold breach,{" "}
              <code className="font-mono text-slate-200">/api/oracle-attest</code>{" "}
              signs an EIP-191 digest valid for 1 hour. Only the policy holder
              submits it to <code className="font-mono text-slate-200">claimWithAttestation</code>{" "}
              to receive AVAX plus a Claim Receipt NFT.
            </p>
          </div>
        </div>
      </section>

      {/* 3. INTERACTIVE 4-STEP LIFECYCLE (HOW IT WORKS) */}
      <section className="glass-card rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#10B981]">
              How It Works · Interactive Protocol Walkthrough
            </span>
            <h2 className="mt-1 text-2xl font-bold text-white">
              Four Verifiable Stages from Forecast to Payout
            </h2>
          </div>

          <button
            type="button"
            onClick={onLaunchMarketplace}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-emerald-500/15 px-4 py-2 text-xs font-bold text-[#6ee7b7] ring-1 ring-emerald-500/35 transition hover:bg-emerald-500/25"
          >
            <span>Open Marketplace</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Clickable Step Selector */}
        <div className="mt-6 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          {LIFECYCLE_STEPS.map((item, idx) => {
            const StepIcon = item.icon;
            const active = activeStepIdx === idx;
            return (
              <button
                key={item.step}
                type="button"
                onClick={() => setActiveStepIdx(idx)}
                className={`cursor-pointer rounded-2xl border p-4 text-left transition ${
                  active
                    ? "border-emerald-400/60 bg-emerald-500/12 shadow-lg shadow-emerald-500/10"
                    : "border-slate-800 bg-[#070D1B]/80 hover:border-slate-700"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`font-mono text-[11px] font-bold ${
                      active ? "text-[#10B981]" : "text-slate-400"
                    }`}
                  >
                    {item.step}
                  </span>
                  <StepIcon className={`h-4 w-4 ${item.accent}`} />
                </div>
                <div className="mt-2.5 text-sm font-bold text-white">
                  {item.shortTitle}
                </div>
                <div className="mt-1 text-[11px] text-slate-400">
                  {item.title}
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Step Technical Inspector */}
        <div className="mt-4 grid grid-cols-1 gap-4 rounded-2xl border border-slate-800 bg-[#070D1B] p-5 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#10B981]">
              <ActiveStepIcon className={`h-4 w-4 ${activeLifecycle.accent}`} />
              <span>
                {activeLifecycle.step} · {activeLifecycle.detailTitle}
              </span>
            </div>
            <h3 className="mt-2 text-lg font-bold text-white">
              {activeLifecycle.title}
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              {activeLifecycle.summary}
            </p>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0B1324] p-4 lg:col-span-5">
            <ul className="space-y-2 text-xs text-slate-300">
              {activeLifecycle.bullets.map((b) => (
                <li key={b} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#10B981]" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 rounded-lg border border-slate-800 bg-[#050A14] px-3 py-2 font-mono text-[11px] text-sky-300">
              {activeLifecycle.contractArtifact}
            </div>
          </div>
        </div>
      </section>

      {/* 4. LIVE OBSERVED REGIONAL TELEMETRY HUBS */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-sky-400">
              Open-Meteo Live Network
            </span>
            <h2 className="mt-1 text-2xl font-bold text-white">
              Monitored Climate Risk Corridors
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
            <Globe2 className="h-4 w-4 text-[#10B981]" />
            Select a hub to configure parametric cover with live risk scores
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {cities.slice(0, 5).map((city) => {
            const w = weatherByCity[city.name];
            const analysis = analyzeCityWeather(city, w);
            return (
              <button
                key={city.name}
                type="button"
                onClick={() => onSelectCityAndOpenApp(city.name)}
                className="glass-card group cursor-pointer rounded-2xl p-4 text-left transition hover:-translate-y-0.5 hover:border-emerald-400/50"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-white">
                    {city.name}
                  </span>
                  <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#6ee7b7]">
                    {analysis.riskScore}/100
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  {city.region}
                </div>
                <div className="mt-3 flex items-baseline justify-between">
                  <span className="flex items-center gap-1 font-mono text-xl font-bold text-amber-300">
                    <ThermometerSun className="h-4 w-4 text-amber-400" />
                    {w && w.temperature !== null ? `${w.temperature}°C` : "--"}
                  </span>
                  <span className="flex items-center gap-1 font-mono text-xs text-sky-300">
                    <CloudRain className="h-3.5 w-3.5" />
                    {w && w.precipitation !== null
                      ? `${w.precipitation} mm`
                      : "--"}
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-slate-800 pt-2.5 text-[11px] font-semibold text-slate-300 group-hover:text-white">
                  <span>Configure Cover</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#10B981] transition group-hover:translate-x-0.5" />
                </div>
              </button>
            );
          })}
        </div>

        {/* Direct Protocol Footnote */}
        <div className="glass-card-subtle flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3 text-[11px] text-slate-400">
          <div className="flex min-w-0 items-center gap-2">
            <Lock className="h-3.5 w-3.5 shrink-0 text-[#10B981]" />
            <span className="min-w-0 break-all">
              Authorized <code className="font-mono text-slate-200">ORACLE_ROLE</code>:{" "}
              <code className="font-mono text-sky-300">{ORACLE_SIGNER_ADDRESS}</code>
            </span>
          </div>
          <span>All liquidity &amp; claim metrics read live from Avalanche Fuji RPC</span>
        </div>
      </section>
    </div>
  );
}
