import { useState } from "react";
import {
  Coins,
  ExternalLink,
  History,
  Loader2,
  Lock,
  PlusCircle,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import {
  CONTRACT_ADDRESS,
  CERTIFICATE_CONTRACT_ADDRESS,
} from "../contractConfig";

export default function RiskPoolView({
  poolStats,
  onChainEvents,
  isFunding,
  sandboxMode,
  onFundPool,
}) {
  const [customAmount, setCustomAmount] = useState("0.05");

  const poolBalance = Number(poolStats.poolBalance) || 0;
  const reservedLiability = Number(poolStats.reservedLiability) || 0;
  const freeLiquidity = Number(poolStats.freeLiquidity) || 0;
  const payoutsDisbursed = Number(poolStats.payoutsDisbursed) || 0;

  const utilizationPct =
    poolBalance > 0
      ? Math.min(100, Math.round((reservedLiability / poolBalance) * 100))
      : 0;
  const maxSinglePayoutAvax = poolBalance * 0.8;
  const maxTailPremiumAvax = maxSinglePayoutAvax / 4;

  const gaugeRadius = 42;
  const gaugeCircumference = 2 * Math.PI * gaugeRadius;
  const gaugeOffset =
    gaugeCircumference - (utilizationPct / 100) * gaugeCircumference;

  const handleCustomFund = (e) => {
    e.preventDefault();
    const val = parseFloat(customAmount);
    if (!Number.isFinite(val) || val <= 0) return;
    onFundPool(String(val));
  };

  return (
    <div className="animate-fade-up space-y-6 pb-6">
      {/* Pool Liquidity Header & Quick Deposits */}
      <section className="glass-card rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
          <div>
            <div className="flex items-center gap-2">
              <Coins className="h-5 w-5 text-[#10B981]" />
              <h1 className="text-xl font-extrabold text-white sm:text-2xl">
                Avalanche Risk Pool &amp; Solvency Engine
              </h1>
            </div>
            <p className="mt-1 break-all text-xs text-slate-400">
              Live balance sheet backing all active parametric climate policies
              on{" "}
              <code className="font-mono text-sky-300">{CONTRACT_ADDRESS}</code>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onFundPool("0.05")}
              disabled={isFunding}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-bold text-[#6ee7b7] hover:bg-emerald-500/25 disabled:opacity-60"
            >
              {isFunding ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <PlusCircle className="h-3.5 w-3.5" />
              )}
              <span>+0.05 AVAX</span>
            </button>
            <button
              type="button"
              onClick={() => onFundPool("0.2")}
              disabled={isFunding}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:brightness-110 disabled:opacity-60"
            >
              {isFunding ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <PlusCircle className="h-3.5 w-3.5" />
              )}
              <span>+0.20 AVAX</span>
            </button>
          </div>
        </div>

        {/* Primary KPI Grid */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="glass-card-subtle rounded-2xl p-4">
            <div className="text-[11px] text-slate-400">Total Liquidity</div>
            <div className="mt-1 font-mono text-lg font-bold text-white">
              {poolBalance.toFixed(4)} AVAX
            </div>
          </div>
          <div className="glass-card-subtle rounded-2xl p-4">
            <div className="text-[11px] text-slate-400">Reserved Liability</div>
            <div className="mt-1 font-mono text-lg font-bold text-amber-300">
              {reservedLiability.toFixed(4)} AVAX
            </div>
          </div>
          <div className="glass-card-subtle rounded-2xl p-4">
            <div className="text-[11px] text-slate-400">Free Liquidity</div>
            <div className="mt-1 font-mono text-lg font-bold text-[#10B981]">
              {freeLiquidity.toFixed(4)} AVAX
            </div>
          </div>
          <div className="glass-card-subtle rounded-2xl p-4">
            <div className="text-[11px] text-slate-400">Payouts Disbursed</div>
            <div className="mt-1 font-mono text-lg font-bold text-sky-300">
              {payoutsDisbursed.toFixed(4)} AVAX
            </div>
          </div>
          <div className="glass-card-subtle col-span-2 rounded-2xl p-4 sm:col-span-1">
            <div className="text-[11px] text-slate-400">Pool Status</div>
            <div className="mt-1 flex items-center gap-1.5 text-sm font-bold text-[#10B981]">
              <ShieldCheck className="h-4 w-4" />
              <span>
                {poolStats.isPaused
                  ? "Paused"
                  : `${poolStats.activePolicies} Active Policies`}
              </span>
            </div>
          </div>
        </div>

        {/* Utilization Visualization + Custom Funding */}
        <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="glass-card-subtle flex flex-col items-center gap-5 rounded-2xl p-5 sm:flex-row lg:col-span-7">
            <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
              <svg className="h-28 w-28 -rotate-90" viewBox="0 0 100 100">
                <circle
                  cx="50"
                  cy="50"
                  r={gaugeRadius}
                  stroke="rgba(148,163,184,0.15)"
                  strokeWidth="10"
                  fill="none"
                />
                <circle
                  cx="50"
                  cy="50"
                  r={gaugeRadius}
                  stroke="#10B981"
                  strokeWidth="10"
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={gaugeCircumference}
                  strokeDashoffset={gaugeOffset}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-mono text-lg font-extrabold text-white">
                  {utilizationPct}%
                </span>
                <span className="text-[10px] text-slate-400">Reserved</span>
              </div>
            </div>

            <div className="w-full space-y-3 text-xs">
              <div className="flex items-center justify-between font-semibold text-white">
                <span>Exposure &amp; Utilization Guardrails</span>
                <span className="font-mono text-[11px] text-[#10B981]">
                  Max Utilization: 90%
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#10B981] via-teal-400 to-sky-400 transition-all duration-500"
                  style={{ width: `${utilizationPct}%` }}
                />
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="rounded-lg bg-[#050A14] p-2.5">
                  <span className="text-slate-400">Single-Policy Limit (80%)</span>
                  <div className="mt-0.5 font-mono font-bold text-white">
                    {maxSinglePayoutAvax.toFixed(4)} AVAX cover
                  </div>
                </div>
                <div className="rounded-lg bg-[#050A14] p-2.5">
                  <span className="text-slate-400">Max Tail Premium Now</span>
                  <div className="mt-0.5 font-mono font-bold text-sky-300">
                    ~{maxTailPremiumAvax.toFixed(4)} AVAX (4.0x)
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Custom Liquidity Deposit + Actuarial Tier Breakdown */}
          <div className="glass-card-subtle flex flex-col justify-between rounded-2xl p-5 lg:col-span-5">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-200">
                <TrendingUp className="h-4 w-4 text-[#10B981]" />
                <span>Seed Custom Pool Capital</span>
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                Provide liquidity via <code className="font-mono">fundPool()</code>{" "}
                to expand active climate underwriting capacity.
              </p>

              <form onSubmit={handleCustomFund} className="mt-3 flex gap-2">
                <input
                  type="number"
                  min="0.001"
                  step="0.005"
                  value={customAmount}
                  onChange={(e) => setCustomAmount(e.target.value)}
                  aria-label="Custom AVAX deposit amount"
                  className="w-full rounded-xl border border-slate-700 bg-[#050A14] px-3 py-2 font-mono text-xs text-white outline-none focus:border-emerald-400"
                />
                <button
                  type="submit"
                  disabled={isFunding}
                  className="cursor-pointer whitespace-nowrap rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:brightness-110 disabled:opacity-60"
                >
                  {isFunding ? "Sending..." : sandboxMode ? "Seed Sandbox" : "Fund Pool"}
                </button>
              </form>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-800 pt-3 text-center text-[10px]">
              <div className="rounded-lg bg-[#050A14] p-2">
                <div className="text-slate-400">Floor</div>
                <div className="font-mono font-bold text-rose-300">
                  &lt;35°C / 30mm
                </div>
              </div>
              <div className="rounded-lg bg-[#050A14] p-2">
                <div className="text-slate-400">Moderate</div>
                <div className="font-mono font-bold text-sky-300">2.5x</div>
              </div>
              <div className="rounded-lg bg-[#050A14] p-2">
                <div className="text-slate-400">Tail Risk</div>
                <div className="font-mono font-bold text-[#10B981]">4.0x</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pool & Protocol Event Activity Ledger */}
      <section className="glass-card rounded-3xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-sky-400" />
            <h2 className="text-lg font-bold text-white">
              Recent On-Chain Pool &amp; Underwriting Ledger
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <a
              href={`https://testnet.snowtrace.io/address/${CONTRACT_ADDRESS}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-[#10B981] hover:underline"
            >
              <span>Pool Contract</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            {CERTIFICATE_CONTRACT_ADDRESS && (
              <a
                href={`https://testnet.snowtrace.io/address/${CERTIFICATE_CONTRACT_ADDRESS}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-sky-300 hover:underline"
              >
                <span>Certificate NFT</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>

        {onChainEvents.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-800 bg-[#070D1B]/60 p-8 text-center text-xs text-slate-400">
            No recent Fuji contract events inside the last 10,000 blocks.
            Purchase a policy or deposit liquidity to inspect live event logs.
          </div>
        ) : (
          <div className="mt-4 space-y-2.5">
            {onChainEvents.slice(0, 12).map((ev) => (
              <div
                key={ev.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-[#070D1B] px-4 py-3 text-xs"
              >
                <div className="flex flex-wrap items-center gap-2.5">
                  <span
                    className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-bold ${
                      ev.type === "PayoutExecuted"
                        ? "bg-[#10B981]/20 text-[#6ee7b7]"
                        : ev.type === "PoolFunded"
                          ? "bg-sky-500/20 text-sky-300"
                          : ev.type === "PolicyExpired"
                            ? "bg-amber-500/20 text-amber-200"
                            : "bg-indigo-500/20 text-indigo-200"
                    }`}
                  >
                    {ev.type}
                  </span>
                  <span className="text-slate-200">{ev.summary}</span>
                  {ev.isSimulated && (
                    <span className="rounded border border-amber-400/35 bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold text-amber-200">
                      TEST SIMULATION
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3 font-mono text-[11px]">
                  <span className="text-slate-500">
                    {ev.blockNumber ? `Blk #${ev.blockNumber}` : ev.time}
                  </span>
                  {ev.txHash ? (
                    <a
                      href={`https://testnet.snowtrace.io/tx/${ev.txHash}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#10B981] hover:underline"
                    >
                      <span>Snowtrace</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    <span className="flex items-center gap-1 text-violet-300">
                      <Lock className="h-3 w-3" />
                      Sandbox
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
