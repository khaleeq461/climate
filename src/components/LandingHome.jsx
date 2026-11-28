import {
  ArrowRight,
  CheckCircle2,
  CloudRain,
  Compass,
  ExternalLink,
  Flame,
  Globe2,
  Layers,
  Lock,
  Radio,
  ShieldCheck,
  Sparkles,
  ThermometerSun,
  Zap,
} from "lucide-react";
import { CONTRACT_ADDRESS } from "../contractConfig";
import { PAKISTAN_CITIES } from "../constants/climateData";
import { analyzeCityWeather } from "../utils/weatherAnalyzer";

export default function LandingHome({
  cities = PAKISTAN_CITIES,
  weatherByCity,
  poolBalance,
  activePoliciesCount,
  onLaunchApp,
  onLaunchSandbox,
  onViewArchitecture,
  onSelectCityAndOpenApp,
}) {
  const hottestCity = cities.reduce((best, city) => {
    const temp = weatherByCity[city.name]?.temperature;
    if (typeof temp !== "number") return best;
    if (!best || temp > best.temp) return { name: city.name, temp };
    return best;
  }, null);

  return (
    <div className="space-y-12 pb-6">
      {/* Startup Hero Section */}
      <section className="glass-card relative overflow-hidden rounded-3xl p-6 sm:p-10">
        <div className="pointer-events-none absolute -top-24 right-0 h-80 w-80 rounded-full bg-[#E84142]/15 blur-[100px]" />
        <div className="pointer-events-none absolute -bottom-24 left-10 h-72 w-72 rounded-full bg-[#10B981]/12 blur-[100px]" />

        <div className="relative grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          {/* Left Copy */}
          <div className="lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#10B981]/35 bg-[#10B981]/10 px-3 py-1 text-xs font-semibold text-[#6ee7b7]">
                <Radio className="h-3.5 w-3.5 text-[#10B981]" />
                <span>Live on Avalanche Fuji Testnet</span>
              </span>
              <a
                href={`https://testnet.snowtrace.io/address/${CONTRACT_ADDRESS}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-3 py-1 font-mono text-[11px] text-slate-300 transition hover:border-white/25 hover:text-white"
              >
                <span>
                  {CONTRACT_ADDRESS.slice(0, 6)}...{CONTRACT_ADDRESS.slice(-4)}
                </span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-white sm:text-5xl sm:leading-[1.08]">
              Parametric Climate Micro-Insurance.{" "}
              <span className="bg-gradient-to-r from-[#E84142] via-[#fb7185] to-[#10B981] bg-clip-text text-transparent">
                Paid in Seconds.
              </span>
            </h1>

            <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300">
              Climate disasters wipe out livelihoods across Pakistan and emerging
              economies before traditional insurance adjusters even arrive.{" "}
              <strong className="text-white">AvaShield</strong> locks affordable
              AVAX micro-premiums into a transparent smart-contract pool and
              triggers automatic{" "}
              <strong className="text-[#10B981]">4x emergency payouts</strong>{" "}
              the instant live meteorological feeds cross extreme heat or flood
              thresholds.
            </p>

            {/* Primary Startup CTAs */}
            <div className="mt-7 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={onLaunchApp}
                className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-gradient-to-r from-[#E84142] to-[#c92a2b] px-6 py-3.5 text-sm font-bold text-white shadow-xl shadow-[#E84142]/30 ring-1 ring-white/20 transition hover:brightness-110"
              >
                <span>Launch Live dApp</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={onLaunchSandbox}
                className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-violet-400/40 bg-violet-500/15 px-5 py-3.5 text-sm font-semibold text-violet-100 transition hover:bg-violet-500/25"
              >
                <Sparkles className="h-4 w-4 text-violet-300" />
                <span>Try Interactive Demo</span>
              </button>

              <button
                type="button"
                onClick={onViewArchitecture}
                className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-5 py-3.5 text-sm font-semibold text-slate-200 transition hover:border-white/30 hover:bg-white/10"
              >
                <Layers className="h-4 w-4 text-sky-400" />
                <span>Architecture &amp; Judge Brief</span>
              </button>
            </div>

            {/* Trust Highlights */}
            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
                Zero claim paperwork
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
                Real-time Open-Meteo &amp; GPS telemetry
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
                Sub-second Avalanche settlement
              </span>
            </div>
          </div>

          {/* Right Live Protocol Card */}
          <div className="lg:col-span-5">
            <div className="glass-card-subtle rounded-2xl border border-white/10 p-5">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-[#10B981]" />
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-200">
                    Live Protocol Snapshot
                  </span>
                </div>
                <span className="rounded-md bg-[#E84142]/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#fda4af]">
                  Fuji C-Chain
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-900/75 p-3.5">
                  <div className="text-[11px] text-slate-400">
                    On-Chain Risk Pool
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold text-white">
                    {Number(poolBalance).toFixed(4)}{" "}
                    <span className="text-xs text-[#10B981]">AVAX</span>
                  </div>
                </div>

                <div className="rounded-xl bg-slate-900/75 p-3.5">
                  <div className="text-[11px] text-slate-400">
                    Payout Multiplier
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold text-[#10B981]">
                    4.0x Instant
                  </div>
                </div>

                <div className="rounded-xl bg-slate-900/75 p-3.5">
                  <div className="text-[11px] text-slate-400">
                    Active Policies
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold text-white">
                    {activePoliciesCount}
                  </div>
                </div>

                <div className="rounded-xl bg-slate-900/75 p-3.5">
                  <div className="text-[11px] text-slate-400">
                    Peak Hub Right Now
                  </div>
                  <div className="mt-1 truncate font-mono text-sm font-bold text-amber-300">
                    {hottestCity
                      ? `${hottestCity.name} (${hottestCity.temp}°C)`
                      : "Syncing..."}
                  </div>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-[#10B981]/25 bg-[#10B981]/10 p-3 text-xs text-emerald-200">
                <div className="font-semibold text-white">
                  Example Micro-Policy
                </div>
                <div className="mt-1 flex items-center justify-between font-mono text-[11px]">
                  <span>Pay 0.05 AVAX Premium</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#10B981]" />
                  <span className="font-bold text-[#6ee7b7]">
                    Receive 0.20 AVAX
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Why This Matters (The Problem) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#E84142]">
              The Global Climate Protection Gap
            </span>
            <h2 className="mt-1 text-2xl font-bold text-white">
              Why Traditional Insurance Fails Frontline Communities
            </h2>
          </div>
          <p className="text-xs text-slate-400">
            Starting with Pakistan&apos;s Indus Basin · Built for emerging markets
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="glass-card rounded-2xl p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E84142]/15 text-[#E84142]">
              <Flame className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-base font-bold text-white">
              Extreme Heat &amp; Flash Floods
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              Cities across Sindh, Punjab, and KP regularly hit 45°C+ heatwaves
              and destructive monsoon deluges, threatening millions of farmers
              and daily-wage workers.
            </p>
          </div>

          <div className="glass-card rounded-2xl p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <Lock className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-base font-bold text-white">
              60–180 Day Claim Bottlenecks
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              Legacy insurers require physical loss inspections, paperwork, and
              high minimums—leaving vulnerable families without emergency cash
              when disasters strike.
            </p>
          </div>

          <div className="glass-card rounded-2xl p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#10B981]/15 text-[#10B981]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-base font-bold text-white">
              Objective Parametric Triggers
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              AvaShield ties payouts directly to verifiable meteorological data.
              No adjusters, no disputes—smart contracts release funds
              automatically when thresholds break.
            </p>
          </div>
        </div>
      </section>

      {/* Section 3: Step-by-Step How AvaShield Works */}
      <section className="glass-card rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#10B981]">
              Step-by-Step End-to-End Flow
            </span>
            <h2 className="mt-1 text-2xl font-bold text-white">
              How AvaShield Works in 4 Steps
            </h2>
          </div>

          <button
            type="button"
            onClick={onLaunchApp}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#10B981]/40 bg-[#10B981]/15 px-4 py-2 text-xs font-bold text-[#6ee7b7] transition hover:bg-[#10B981]/25"
          >
            <span>Walk Through Live App</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="glass-card-subtle rounded-2xl p-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-[#E84142]">
                STEP 01
              </span>
              <Compass className="h-4 w-4 text-sky-400" />
            </div>
            <h3 className="mt-3 text-sm font-bold text-white">
              Detect Location &amp; Analyze Risk
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              Choose a Pakistani hub or use Live GPS. Open-Meteo fetches live
              weather and a 5-day forecast to compute your Climate Risk Score.
            </p>
          </div>

          <div className="glass-card-subtle rounded-2xl p-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-[#E84142]">
                STEP 02
              </span>
              <ThermometerSun className="h-4 w-4 text-[#E84142]" />
            </div>
            <h3 className="mt-3 text-sm font-bold text-white">
              Lock Micro-Premium
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              Select Extreme Heat (°C) or Heavy Rainfall (mm), customize your
              trigger threshold, and lock a micro-premium in AVAX for 4x cover.
            </p>
          </div>

          <div className="glass-card-subtle rounded-2xl p-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-[#E84142]">
                STEP 03
              </span>
              <CloudRain className="h-4 w-4 text-sky-400" />
            </div>
            <h3 className="mt-3 text-sm font-bold text-white">
              Live Telemetry Watch
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              Your policy dashboard tracks live temperature and rainfall against
              your threshold every 60 seconds with 5-day breach watch alerts.
            </p>
          </div>

          <div className="glass-card-subtle rounded-2xl p-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-[#10B981]">
                STEP 04
              </span>
              <Zap className="h-4 w-4 text-[#10B981]" />
            </div>
            <h3 className="mt-3 text-sm font-bold text-white">
              Instant 4x AVAX Payout
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              When threshold conditions break (or during live demo simulation),
              the smart contract transfers 4x AVAX directly to your wallet.
            </p>
          </div>
        </div>
      </section>

      {/* Section 4: Live City Risk Matrix */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-sky-400">
              Real-Time Open-Meteo Telemetry
            </span>
            <h2 className="mt-1 text-2xl font-bold text-white">
              Live Climate Risk Across Monitored Hubs
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
            <Globe2 className="h-4 w-4 text-[#10B981]" />
            Click any city to jump straight into coverage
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
                className="glass-card group cursor-pointer rounded-2xl p-4 text-left transition hover:-translate-y-0.5 hover:border-[#E84142]/50"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-white">
                    {city.name}
                  </span>
                  <span className="rounded-md bg-white/5 px-2 py-0.5 font-mono text-[10px] text-[#10B981]">
                    {analysis.riskScore}/100
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  {city.region}
                </div>
                <div className="mt-3 flex items-baseline justify-between">
                  <span className="font-mono text-xl font-bold text-amber-300">
                    {w && w.temperature !== null ? `${w.temperature}°C` : "--"}
                  </span>
                  <span className="font-mono text-xs text-sky-300">
                    {w && w.precipitation !== null
                      ? `${w.precipitation} mm`
                      : "--"}
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5 text-[11px] font-semibold text-slate-300 group-hover:text-white">
                  <span>Insure {city.name}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#E84142] transition group-hover:translate-x-0.5" />
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
