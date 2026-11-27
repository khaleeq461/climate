import { Coins, FileCheck2, Loader2, PlusCircle, ShieldCheck } from "lucide-react";

export default function HeroStats({
  poolBalance,
  activePoliciesCount,
  isFunding,
  onFundPool,
}) {
  return (
    <section className="glass-card rounded-2xl p-5 sm:p-6">
      <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-[#10B981]/30 bg-[#10B981]/10 px-3 py-1 text-xs font-medium text-[#10B981]">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Automated 4x Parametric Payouts on Avalanche Fuji</span>
          </div>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Instant Climate Protection for Pakistan
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-400">
            Protect households and farmers against extreme heatwaves and monsoon
            flooding with transparent on-chain triggers powered by live Open-Meteo
            telemetry.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:min-w-[520px]">
          {/* Risk Pool Liquidity */}
          <div className="glass-card-subtle rounded-xl p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
              <Coins className="h-4 w-4 text-[#10B981]" />
              <span>Risk Pool Liquidity</span>
            </div>
            <p className="mt-2 font-mono text-xl font-bold text-white">
              {Number(poolBalance).toFixed(4)}{" "}
              <span className="text-xs font-medium text-[#10B981]">AVAX</span>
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
          </div>

          {/* Quick Fund Button */}
          <div className="flex items-stretch">
            <button
              type="button"
              onClick={onFundPool}
              disabled={isFunding}
              className="flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-[#10B981]/35 bg-[#10B981]/15 px-4 py-3 text-center transition hover:bg-[#10B981]/25 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isFunding ? (
                <Loader2 className="h-5 w-5 animate-spin text-[#10B981]" />
              ) : (
                <PlusCircle className="h-5 w-5 text-[#10B981]" />
              )}
              <span className="text-xs font-semibold text-white">
                {isFunding ? "Funding Pool..." : "Fund Pool (+0.2 AVAX)"}
              </span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
