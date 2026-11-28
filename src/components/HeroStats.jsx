import {
  Coins,
  FileCheck2,
  Loader2,
  PlusCircle,
  ShieldCheck,
  Zap,
  Globe2,
  ArrowRight,
} from "lucide-react";

export default function HeroStats({
  poolBalance,
  activePoliciesCount,
  isFunding,
  onFundPool,
}) {
  const poolNum = Number(poolBalance) || 0;
  const maxSinglePremium = (poolNum / 4).toFixed(4);

  return (
    <section className="glass-card relative overflow-hidden rounded-2xl p-5 sm:p-6">
      <div className="pointer-events-none absolute -top-20 right-10 h-44 w-44 rounded-full bg-[#10B981]/10 blur-3xl" />

      <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
        <div className="max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#10B981]/35 bg-[#10B981]/10 px-3 py-1 text-xs font-semibold text-[#10B981]">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Automated 4x Parametric Payouts</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-slate-300">
              <Zap className="h-3 w-3 text-[#E84142]" />
              <span>Avalanche Sub-Second Finality</span>
            </span>
          </div>

          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-white sm:text-3xl lg:text-[34px]">
            Instant Climate Protection for Pakistan
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
            Zero claim adjusters. Zero paperwork. Households and farmers lock
            micro-premiums in AVAX and receive automatic{" "}
            <span className="font-semibold text-[#10B981]">4x payouts</span>{" "}
            the moment Open-Meteo telemetry breaches heatwave or flood thresholds.
          </p>

          {/* 3-Step Parametric Pipeline */}
          <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px] text-slate-300">
            <span className="rounded-lg border border-white/10 bg-slate-900/70 px-2.5 py-1 font-medium">
              <span className="font-mono text-[#E84142]">01</span> Lock Micro-Premium
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-slate-500" />
            <span className="rounded-lg border border-white/10 bg-slate-900/70 px-2.5 py-1 font-medium">
              <span className="font-mono text-sky-400">02</span> Open-Meteo Telemetry
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-slate-500" />
            <span className="rounded-lg border border-[#10B981]/25 bg-[#10B981]/10 px-2.5 py-1 font-medium text-emerald-200">
              <span className="font-mono text-[#10B981]">03</span> Instant 4x Settlement
            </span>
          </div>
        </div>

        {/* Right KPIs + Quick Fund */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:min-w-[540px]">
          {/* Risk Pool Liquidity */}
          <div className="glass-card-subtle rounded-xl p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
              <Coins className="h-4 w-4 text-[#10B981]" />
              <span>Risk Pool Liquidity</span>
            </div>
            <p className="mt-2 font-mono text-xl font-bold text-white">
              {poolNum.toFixed(4)}{" "}
              <span className="text-xs font-semibold text-[#10B981]">AVAX</span>
            </p>
            <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-400">
              <Globe2 className="h-3 w-3 text-slate-500" />
              <span>Max cover: {maxSinglePremium} AVAX prem</span>
            </p>
          </div>

          {/* Active Policies */}
          <div className="glass-card-subtle rounded-xl p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
              <FileCheck2 className="h-4 w-4 text-[#E84142]" />
              <span>Active Policies</span>
            </div>
            <p className="mt-2 font-mono text-xl font-bold text-white">
              {activePoliciesCount}
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              5 cities · 4.0x multiplier
            </p>
          </div>

          {/* Quick Fund Button */}
          <div className="flex items-stretch">
            <button
              type="button"
              onClick={onFundPool}
              disabled={isFunding}
              className="group flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-[#10B981]/40 bg-gradient-to-b from-[#10B981]/20 to-[#10B981]/10 px-4 py-3 text-center transition hover:border-[#10B981]/70 hover:from-[#10B981]/30 hover:to-[#10B981]/15 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isFunding ? (
                <Loader2 className="h-5 w-5 animate-spin text-[#10B981]" />
              ) : (
                <PlusCircle className="h-5 w-5 text-[#10B981] transition group-hover:scale-110" />
              )}
              <span className="text-xs font-bold text-white">
                {isFunding ? "Funding Pool..." : "Fund Pool (+0.2 AVAX)"}
              </span>
              <span className="text-[10px] text-emerald-300/80">
                Back local coverage
              </span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
