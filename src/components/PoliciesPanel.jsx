import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  CloudRain,
  Loader2,
  RefreshCw,
  ThermometerSun,
  Zap,
} from "lucide-react";
import { PAKISTAN_CITIES } from "../constants/climateData";

export default function PoliciesPanel({
  account,
  policies,
  weatherByCity,
  weatherLoading,
  weatherError,
  triggeringPolicyId,
  onRefreshWeather,
  onTriggerPayout,
}) {
  const getHazardUnit = (hazardType) =>
    hazardType?.toLowerCase().includes("rain") ? "mm" : "°C";

  return (
    <div className="space-y-6">
      {/* Live Weather Oracle Overview */}
      <div className="glass-card rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#10B981]/15 text-[#10B981]">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">
                Live Weather Oracle
              </h2>
              <p className="text-xs text-slate-400">
                Real-time telemetry from Open-Meteo across monitored Pakistani cities
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onRefreshWeather}
            disabled={weatherLoading}
            className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/10 bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-white/20 hover:bg-slate-800 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-[#10B981] ${
                weatherLoading ? "animate-spin" : ""
              }`}
            />
            <span>Refresh Feed</span>
          </button>
        </div>

        {weatherError && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
            <span>{weatherError}</span>
          </div>
        )}

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          {PAKISTAN_CITIES.map((city) => {
            const w = weatherByCity[city.name];
            return (
              <div
                key={city.name}
                className="glass-card-subtle rounded-xl p-3 text-left"
              >
                <div className="truncate text-xs font-semibold text-white">
                  {city.name}
                </div>
                <div className="mt-1.5 flex items-center gap-1 font-mono text-xs text-amber-300">
                  <ThermometerSun className="h-3.5 w-3.5 shrink-0 text-[#E84142]" />
                  <span>
                    {w && w.temperature !== null ? `${w.temperature}°C` : "--"}
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-1 font-mono text-xs text-sky-300">
                  <CloudRain className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                  <span>
                    {w && w.precipitation !== null
                      ? `${w.precipitation} mm`
                      : "--"}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* User Policies List */}
      <div className="glass-card rounded-2xl p-6">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div>
            <h2 className="text-lg font-bold text-white">
              Your Parametric Policies
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Monitor live weather conditions vs. trigger thresholds and execute instant payouts.
            </p>
          </div>
          <span className="rounded-full border border-white/10 bg-slate-900/80 px-3 py-1 font-mono text-xs text-slate-300">
            {policies.length} Total
          </span>
        </div>

        {!account ? (
          <div className="mt-6 rounded-xl border border-dashed border-white/15 bg-slate-900/40 p-8 text-center">
            <p className="text-sm font-medium text-slate-300">
              Connect your MetaMask wallet to view your policies on Avalanche Fuji.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              AvaShield will automatically configure the Fuji C-Chain network for you.
            </p>
          </div>
        ) : policies.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-white/15 bg-slate-900/40 p-8 text-center">
            <p className="text-sm font-medium text-slate-300">
              No policies found for this wallet yet.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Select a Pakistani city on the left and purchase your first micro-insurance policy.
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            {policies.map((policy) => {
              const unit = getHazardUnit(policy.hazardType);
              const isRain = unit === "mm";
              const w = weatherByCity[policy.city];
              const liveReading = w
                ? isRain
                  ? w.precipitation
                  : w.temperature
                : null;
              const isBreached =
                liveReading !== null && liveReading >= Number(policy.threshold);
              const isTriggering = triggeringPolicyId === policy.id;

              return (
                <div
                  key={policy.id}
                  className="glass-card-subtle rounded-xl p-4 transition hover:border-white/15"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-slate-800 px-2 py-0.5 font-mono text-xs font-bold text-slate-200">
                          Policy #{policy.id}
                        </span>
                        <h3 className="text-base font-bold text-white">
                          {policy.city}
                        </h3>
                        <span className="text-xs text-slate-400">
                          · {policy.hazardType}
                        </span>
                      </div>
                    </div>

                    {/* Status Badge */}
                    {policy.claimed ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#10B981]/35 bg-[#10B981]/15 px-3 py-1 text-xs font-semibold text-[#10B981]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Paid Out
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                        Active
                      </span>
                    )}
                  </div>

                  {/* Metrics Grid */}
                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-lg bg-slate-900/70 p-2.5">
                      <div className="text-[11px] text-slate-400">Threshold</div>
                      <div className="mt-0.5 font-mono text-sm font-semibold text-white">
                        ≥ {policy.threshold} {unit}
                      </div>
                    </div>

                    <div className="rounded-lg bg-slate-900/70 p-2.5">
                      <div className="text-[11px] text-slate-400">Live Weather</div>
                      <div
                        className={`mt-0.5 font-mono text-sm font-semibold ${
                          isBreached ? "text-[#E84142]" : "text-sky-300"
                        }`}
                      >
                        {liveReading !== null
                          ? `${liveReading} ${unit}`
                          : weatherLoading
                            ? "Loading..."
                            : "Unavailable"}
                      </div>
                    </div>

                    <div className="rounded-lg bg-slate-900/70 p-2.5">
                      <div className="text-[11px] text-slate-400">Coverage (4x)</div>
                      <div className="mt-0.5 font-mono text-sm font-semibold text-[#10B981]">
                        {Number(policy.payoutAmount).toFixed(3)} AVAX
                      </div>
                    </div>

                    <div className="rounded-lg bg-slate-900/70 p-2.5">
                      <div className="text-[11px] text-slate-400">Premium Paid</div>
                      <div className="mt-0.5 font-mono text-sm font-semibold text-slate-200">
                        {Number(policy.premium).toFixed(3)} AVAX
                      </div>
                    </div>
                  </div>

                  {/* Action Footer */}
                  {policy.active && !policy.claimed && (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/5 pt-3">
                      <span className="text-xs text-slate-400">
                        Demo Oracle Trigger: simulates{" "}
                        <span className="font-mono text-slate-200">
                          {Number(policy.threshold) + 10} {unit}
                        </span>{" "}
                        breach
                      </span>

                      <button
                        type="button"
                        onClick={() => onTriggerPayout(policy)}
                        disabled={isTriggering}
                        className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#E84142]/40 bg-[#E84142]/15 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#E84142]/30 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isTriggering ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#E84142]" />
                            <span>Executing Payout...</span>
                          </>
                        ) : (
                          <>
                            <Zap className="h-3.5 w-3.5 text-[#E84142]" />
                            <span>Simulate Extreme Weather &amp; Trigger Payout</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
