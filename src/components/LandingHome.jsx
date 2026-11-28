import {
  ArrowRight,
  Award,
  CheckCircle2,
  CloudRain,
  Compass,
  ExternalLink,
  Flame,
  Globe2,
  Lock,
  Radio,
  ShieldCheck,
  ThermometerSun,
  Zap,
} from "lucide-react";
import {
  CONTRACT_ADDRESS,
  CERTIFICATE_CONTRACT_ADDRESS,
} from "../contractConfig";
import { PAKISTAN_CITIES } from "../constants/climateData";
import { analyzeCityWeather } from "../utils/weatherAnalyzer";

export default function LandingHome({
  cities = PAKISTAN_CITIES,
  weatherByCity,
  poolStats,
  onLaunchMarketplace,
  onOpenDashboard,
  onOpenJudgeGuide,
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
                <span>Verified on Avalanche Fuji C-Chain</span>
              </span>
              <a
                href={`https://testnet.snowtrace.io/address/${CONTRACT_ADDRESS}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-3 py-1 font-mono text-[11px] text-slate-300 transition hover:border-white/25 hover:text-white"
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
                  <span>ERC-721 NFTs</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>

            <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-white sm:text-5xl sm:leading-[1.08]">
              Climate Protection.{" "}
              <span className="bg-gradient-to-r from-[#E84142] via-[#fb7185] to-[#10B981] bg-clip-text text-transparent">
                Automated. Transparent. Instant.
              </span>
            </h1>

            <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300">
              <strong className="text-white">AvaShield</strong> replaces
              months-long insurance adjusters with cryptographically attested
              parametric micro-insurance on Avalanche. Farmers and households
              lock affordable AVAX premiums backed by reserved pool liquidity,
              receive a soulbound{" "}
              <strong className="text-sky-300">Policy NFT</strong>, and claim
              automated{" "}
              <strong className="text-[#10B981]">up to 4x relief</strong>{" "}
              (2.5x moderate / 4.0x tail, subject to reserved pool liquidity) with
              a verifiable{" "}
              <strong className="text-emerald-300">Claim Receipt NFT</strong>.
            </p>

            {/* Primary Startup CTAs */}
            <div className="mt-7 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={onLaunchMarketplace}
                className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-gradient-to-r from-[#E84142] to-[#c92a2b] px-6 py-3.5 text-sm font-bold text-white shadow-xl shadow-[#E84142]/30 ring-1 ring-white/20 transition hover:brightness-110"
              >
                <span>Open Policy Marketplace</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={onOpenDashboard}
                className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-[#10B981]/40 bg-[#10B981]/15 px-5 py-3.5 text-sm font-semibold text-emerald-100 transition hover:bg-[#10B981]/25"
              >
                <Award className="h-4 w-4 text-[#10B981]" />
                <span>Dashboard &amp; NFT Gallery</span>
              </button>

              <button
                type="button"
                onClick={onOpenJudgeGuide}
                className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-5 py-3.5 text-sm font-semibold text-slate-200 transition hover:border-white/30 hover:bg-white/10"
              >
                <Compass className="h-4 w-4 text-sky-400" />
                <span>Judge Walkthrough</span>
              </button>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
                ECDSA Oracle Attestation &amp; Replay Guard
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
                ERC-721 Soulbound Policy &amp; Claim NFTs
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
                On-Chain Solvency Reserve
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
                    Live Fuji Protocol Telemetry
                  </span>
                </div>
                <span className="rounded-md bg-[#E84142]/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#fda4af]">
                  AvaShieldV2
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-900/75 p-3.5">
                  <div className="text-[11px] text-slate-400">
                    Total Pool Balance
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold text-white">
                    {Number(poolStats.poolBalance).toFixed(4)}{" "}
                    <span className="text-xs text-[#10B981]">AVAX</span>
                  </div>
                </div>

                <div className="rounded-xl bg-slate-900/75 p-3.5">
                  <div className="text-[11px] text-slate-400">
                    Unreserved Liquidity
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold text-[#10B981]">
                    {Number(poolStats.freeLiquidity).toFixed(4)}{" "}
                    <span className="text-xs">AVAX</span>
                  </div>
                </div>

                <div className="rounded-xl bg-slate-900/75 p-3.5">
                  <div className="text-[11px] text-slate-400">
                    Active Policies
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold text-white">
                    {poolStats.activePolicies}
                  </div>
                </div>

                <div className="rounded-xl bg-slate-900/75 p-3.5">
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

              <div className="mt-4 rounded-xl border border-[#10B981]/25 bg-[#10B981]/10 p-3 text-xs text-emerald-200">
                <div className="font-semibold text-white">
                  Reserved Actuarial Solvency Model
                </div>
                <div className="mt-1 text-[11px] leading-relaxed text-emerald-100/90">
                  Every active policy reserves 100% of its tiered payout
                  (2.5x–4.0x) inside{" "}
                  <code className="rounded bg-black/30 px-1 font-mono">
                    totalReservedLiability
                  </code>{" "}
                  within an 80% single-policy and 90% utilization cap.
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Problem & Solution */}
      <section className="space-y-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-[#E84142]">
            Why Parametric Protection Matters
          </span>
          <h2 className="mt-1 text-2xl font-bold text-white">
            Closing the Global Climate Insurance Gap
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="glass-card rounded-2xl p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E84142]/15 text-[#E84142]">
              <Flame className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-base font-bold text-white">
              Escalating Extreme Weather
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              Heatwaves and monsoon deluges across South Asia destroy harvests
              and wage days rapidly—requiring fast liquidity rather than slow
              post-disaster loans.
            </p>
          </div>

          <div className="glass-card rounded-2xl p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <Lock className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-base font-bold text-white">
              Legacy Claims Take Months
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              Traditional indemnity insurance relies on manual adjusters, high
              overhead, and opaque assessments that exclude low-income
              communities.
            </p>
          </div>

          <div className="glass-card rounded-2xl p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#10B981]/15 text-[#10B981]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-base font-bold text-white">
              Verifiable Oracle Settlement
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              AvaShield validates authorized EIP-191 oracle signatures,
              timestamps, and threshold breaches on-chain—issuing AVAX payouts
              and immutable ERC-721 Claim Receipt NFTs.
            </p>
          </div>
        </div>
      </section>

      {/* Section 3: How AvaShield Works */}
      <section className="glass-card rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#10B981]">
              End-to-End Architecture
            </span>
            <h2 className="mt-1 text-2xl font-bold text-white">
              How AvaShield Works in 4 Verifiable Steps
            </h2>
          </div>

          <button
            type="button"
            onClick={onLaunchMarketplace}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#10B981]/40 bg-[#10B981]/15 px-4 py-2 text-xs font-bold text-[#6ee7b7] transition hover:bg-[#10B981]/25"
          >
            <span>Start Coverage Now</span>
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
              Select Hub or Live GPS
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              Compare observed historical readings, current weather, and 5-day
              Open-Meteo forecasts for regional cities or your GPS coordinates.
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
              Mint Soulbound Policy NFT
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              Purchase coverage in AVAX; AvaShieldV2 reserves tiered 2.5x–4.0x
              liability from free liquidity and mints a non-transferable ERC-721
              Policy NFT.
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
              Backend Oracle Attestation
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              When conditions breach the threshold (or during controlled Fuji
              testing), the backend oracle signs a timestamped EIP-191 payload.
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
              Automated Payout &amp; Claim NFT
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              The smart contract verifies signature, window, and replay nonce,
              sends 2.5x–4.0x AVAX to the holder, and mints a Claim Receipt NFT.
            </p>
          </div>
        </div>
      </section>

      {/* Section 4: Live Monitored Hubs */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-sky-400">
              Live Observed Telemetry
            </span>
            <h2 className="mt-1 text-2xl font-bold text-white">
              Regional Risk Hubs
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
            <Globe2 className="h-4 w-4 text-[#10B981]" />
            Click any hub to open Marketplace with pre-filled parameters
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
                  <span>Select Hub</span>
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
