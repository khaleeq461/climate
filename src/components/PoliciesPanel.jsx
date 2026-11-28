import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  CloudRain,
  ExternalLink,
  History,
  Loader2,
  RefreshCw,
  ThermometerSun,
  Zap,
} from "lucide-react";
import { PAKISTAN_CITIES } from "../constants/climateData";
import PakistanRiskMap from "./PakistanRiskMap";

export default function PoliciesPanel({
  account,
  sandboxMode,
  selectedCity,
  onSelectCity,
  policies,
  weatherByCity,
  weatherLoading,
  weatherError,
  triggeringPolicyId,
  activityLog,
  onRefreshWeather,
  onTriggerPayout,
}) {
  const getHazardUnit = (hazardType) =>
    hazardType?.toLowerCase().includes("rain") ? "mm" : "°C";

  return (
    <div className="space-y-6">
      {/* Live Weather Oracle + Interactive Radar Map */}
      <div className="glass-card rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#10B981]/15 text-[#10B981] ring-1 ring-[#10B981]/30">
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
            className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/10 bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-white/25 hover:bg-slate-800 disabled:opacity-50"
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

        <div className="mt-4">
          <PakistanRiskMap
            selectedCity={selectedCity}
            onSelectCity={onSelectCity}
            weatherByCity={weatherByCity}
          />
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          {PAKISTAN_CITIES.map((city) => {
            const w = weatherByCity[city.name];
            const isSelected = city.name === selectedCity;
            return (
              <button
                key={city.name}
                type="button"
                onClick={() => onSelectCity(city.name)}
                className={`glass-card-subtle cursor-pointer rounded-xl p-3 text-left transition ${
                  isSelected
                    ? "border-[#E84142]/60 bg-[#E84142]/10"
                    : "hover:border-white/20"
                }`}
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
              </button>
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
              Monitor live proximity to trigger thresholds and execute instant 4x payouts.
            </p>
          </div>
          <span className="rounded-full border border-white/10 bg-slate-900/80 px-3 py-1 font-mono text-xs text-slate-300">
            {policies.length} Total
          </span>
        </div>

        {!account && !sandboxMode ? (
          <div className="mt-6 rounded-xl border border-dashed border-white/15 bg-slate-900/40 p-8 text-center">
            <p className="text-sm font-medium text-slate-300">
              Connect your MetaMask / Core wallet to view your policies on Avalanche Fuji.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Or toggle <strong>Demo Sandbox</strong> in the navbar to preview the full flow offline.
            </p>
          </div>
        ) : policies.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-white/15 bg-slate-900/40 p-8 text-center">
            <p className="text-sm font-medium text-slate-300">
              No policies found yet.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Choose a Pakistani city or click a preset on the left to create your first micro-insurance policy.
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
              const thresholdNum = Number(policy.threshold) || 1;
              const isBreached =
                liveReading !== null && liveReading >= thresholdNum;
              const proximityPct =
                liveReading !== null
                  ? Math.max(
                      0,
                      Math.min(100, Math.round((liveReading / thresholdNum) * 100))
                    )
                  : 0;
              const isTriggering = triggeringPolicyId === policy.id;

              return (
                <div
                  key={policy.id}
                  className="glass-card-subtle rounded-xl p-4 transition hover:border-white/20"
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

                  {/* Threshold Proximity Bar */}
                  <div className="mt-3">
                    <div className="mb-1 flex items-center justify-between text-[11px]">
                      <span className="text-slate-400">
                        Threshold Proximity
                      </span>
                      <span
                        className={`font-mono font-semibold ${
                          isBreached
                            ? "text-[#E84142]"
                            : proximityPct >= 80
                              ? "text-amber-300"
                              : "text-slate-300"
                        }`}
                      >
                        {liveReading !== null ? `${proximityPct}%` : "--"}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          isBreached
                            ? "bg-[#E84142]"
                            : proximityPct >= 80
                              ? "bg-amber-400"
                              : "bg-gradient-to-r from-[#10B981] to-sky-400"
                        }`}
                        style={{ width: `${proximityPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Action Footer */}
                  {policy.active && !policy.claimed && (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-white/5 pt-3">
                      <span className="text-xs text-slate-400">
                        {isBreached ? (
                          <span className="font-semibold text-[#E84142]">
                            Live threshold breach detected!
                          </span>
                        ) : (
                          <>
                            Demo Oracle Trigger: simulates{" "}
                            <span className="font-mono text-slate-200">
                              {thresholdNum + 10} {unit}
                            </span>{" "}
                            breach
                          </>
                        )}
                      </span>

                      <div className="flex flex-wrap items-center gap-2">
                        {isBreached && (
                          <button
                            type="button"
                            onClick={() =>
                              onTriggerPayout(policy, Math.ceil(liveReading))
                            }
                            disabled={isTriggering}
                            className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#10B981] px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:brightness-110 disabled:opacity-60"
                          >
                            <Zap className="h-3.5 w-3.5" />
                            <span>Claim Live Breach</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onTriggerPayout(policy)}
                          disabled={isTriggering}
                          className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#E84142]/45 bg-[#E84142]/15 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#E84142]/30 disabled:cursor-not-allowed disabled:opacity-60"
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
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Recent Settlement & Oracle Activity Feed */}
      {activityLog.length > 0 && (
        <div className="glass-card rounded-2xl p-6">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-[#10B981]" />
              <h3 className="text-sm font-bold text-white">
                Settlement &amp; Pool Activity
              </h3>
            </div>
            <span className="font-mono text-[11px] text-slate-400">
              {activityLog.length} events
            </span>
          </div>

          <div className="mt-3 space-y-2">
            {activityLog.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/5 bg-slate-900/55 px-3.5 py-2.5 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-bold ${
                      item.type === "PayoutExecuted"
                        ? "bg-[#10B981]/20 text-[#10B981]"
                        : item.type === "PoolFunded"
                          ? "bg-sky-500/20 text-sky-300"
                          : "bg-[#E84142]/20 text-[#fda4af]"
                    }`}
                  >
                    {item.type}
                  </span>
                  <span className="text-slate-200">{item.summary}</span>
                </div>

                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-[11px] text-slate-500">
                    {item.time}
                  </span>
                  {item.txHash ? (
                    <a
                      href={`https://testnet.snowtrace.io/tx/${item.txHash}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#10B981] hover:underline"
                    >
                      <span>Snowtrace</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    <span className="rounded bg-violet-500/15 px-1.5 py-0.5 text-[10px] text-violet-300">
                      Sandbox
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
