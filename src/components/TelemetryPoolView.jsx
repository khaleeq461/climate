import {
  Activity,
  AlertTriangle,
  BrainCircuit,
  CalendarDays,
  CloudRain,
  Coins,
  History,
  Loader2,
  LocateFixed,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { PAKISTAN_CITIES } from "../constants/climateData";
import { analyzeCityWeather } from "../utils/weatherAnalyzer";
import PakistanRiskMap from "./PakistanRiskMap";

function formatDay(dateStr) {
  if (!dateStr) return "--";
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-US", { weekday: "short", day: "numeric" });
}

export default function TelemetryPoolView({
  cities = PAKISTAN_CITIES,
  selectedCity,
  onSelectCity,
  weatherByCity,
  weatherLoading,
  weatherError,
  lastWeatherSync,
  isLocating,
  poolStats,
  isFunding,
  onDetectLocation,
  onRefreshWeather,
  onFundPool,
  onApplyRecommendationAndGoMarketplace,
}) {
  const activeCity = cities.find((c) => c.name === selectedCity) || cities[0];
  const selectedWeather = weatherByCity[activeCity.name];
  const analysis = analyzeCityWeather(activeCity, selectedWeather);
  const historicalDays = Array.isArray(selectedWeather?.historical)
    ? selectedWeather.historical
    : [];
  const forecastDays = Array.isArray(selectedWeather?.daily)
    ? selectedWeather.daily
    : [];

  return (
    <div className="space-y-6">
      {/* Risk Pool Liquidity & Solvency Dashboard */}
      <section className="glass-card rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Coins className="h-5 w-5 text-[#10B981]" />
              <h1 className="text-xl font-extrabold text-white">
                Risk Pool Liquidity &amp; Solvency Dashboard
              </h1>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              All active policies reserve 100% of their tiered payout (4.0x tail
              / 2.5x moderate) in{" "}
              <code className="font-mono text-slate-300">
                totalReservedLiability
              </code>{" "}
              within an 80% single-policy &amp; 90% pool utilization cap.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onFundPool("0.05")}
              disabled={isFunding}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#10B981]/40 bg-[#10B981]/15 px-3.5 py-2 text-xs font-bold text-[#6ee7b7] hover:bg-[#10B981]/25 disabled:opacity-60"
            >
              {isFunding ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <PlusCircle className="h-3.5 w-3.5" />
              )}
              <span>Fund +0.05 AVAX</span>
            </button>
            <button
              type="button"
              onClick={() => onFundPool("0.2")}
              disabled={isFunding}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#10B981] px-3.5 py-2 text-xs font-bold text-slate-950 hover:brightness-110 disabled:opacity-60"
            >
              {isFunding ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <PlusCircle className="h-3.5 w-3.5" />
              )}
              <span>Fund +0.20 AVAX</span>
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="glass-card-subtle rounded-xl p-3.5">
            <div className="text-[11px] text-slate-400">Total Liquidity</div>
            <div className="mt-1 font-mono text-lg font-bold text-white">
              {Number(poolStats.poolBalance).toFixed(4)} AVAX
            </div>
          </div>
          <div className="glass-card-subtle rounded-xl p-3.5">
            <div className="text-[11px] text-slate-400">
              Reserved Liability
            </div>
            <div className="mt-1 font-mono text-lg font-bold text-amber-300">
              {Number(poolStats.reservedLiability).toFixed(4)} AVAX
            </div>
          </div>
          <div className="glass-card-subtle rounded-xl p-3.5">
            <div className="text-[11px] text-slate-400">
              Free Available Liquidity
            </div>
            <div className="mt-1 font-mono text-lg font-bold text-[#10B981]">
              {Number(poolStats.freeLiquidity).toFixed(4)} AVAX
            </div>
          </div>
          <div className="glass-card-subtle rounded-xl p-3.5">
            <div className="text-[11px] text-slate-400">Payouts Disbursed</div>
            <div className="mt-1 font-mono text-lg font-bold text-sky-300">
              {Number(poolStats.payoutsDisbursed).toFixed(4)} AVAX
            </div>
          </div>
          <div className="glass-card-subtle rounded-xl p-3.5">
            <div className="text-[11px] text-slate-400">Protocol Status</div>
            <div className="mt-1 flex items-center gap-1.5 text-sm font-bold text-[#10B981]">
              <ShieldCheck className="h-4 w-4" />
              <span>{poolStats.isPaused ? "Paused" : "Operational"}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Live Weather Monitoring + Regional Risk Map */}
      <section className="glass-card rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#10B981]/15 text-[#10B981]">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">
                Weather Intelligence: Observed vs. Forecast Telemetry
              </h2>
              <p className="text-xs text-slate-400">
                Source:{" "}
                {selectedWeather?.sourceAttribution ||
                  "Open-Meteo Weather API"}{" "}
                {selectedWeather?.observedAtIso
                  ? `· Observation Timestamp: ${selectedWeather.observedAtIso} (${selectedWeather.timezone || "Local"})`
                  : ""}
                {lastWeatherSync ? ` · Synced ${lastWeatherSync}` : ""}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onDetectLocation}
              disabled={isLocating}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 disabled:opacity-50"
            >
              {isLocating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <LocateFixed className="h-3.5 w-3.5" />
              )}
              <span>{isLocating ? "Locating..." : "My Live Location"}</span>
            </button>

            <button
              type="button"
              onClick={onRefreshWeather}
              disabled={weatherLoading}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/10 bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-[#10B981] ${
                  weatherLoading ? "animate-spin" : ""
                }`}
              />
              <span>Refresh Feed</span>
            </button>
          </div>
        </div>

        {weatherError && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
            <span>{weatherError}</span>
          </div>
        )}

        <div className="mt-4">
          <PakistanRiskMap
            cities={cities}
            selectedCity={selectedCity}
            onSelectCity={onSelectCity}
            weatherByCity={weatherByCity}
          />
        </div>

        {/* Climate Risk Analyzer + Observed Historical vs Forecast Split */}
        <div className="glass-card-subtle mt-4 rounded-2xl p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <BrainCircuit className="h-4 w-4 text-[#10B981]" />
              <span className="text-xs font-bold uppercase tracking-wider text-slate-200">
                Climate Risk Assessment · {activeCity.name}
              </span>
            </div>
            <button
              type="button"
              onClick={() =>
                onApplyRecommendationAndGoMarketplace(
                  activeCity.name,
                  analysis.suggestedHazard,
                  analysis.suggestedThreshold
                )
              }
              className="cursor-pointer rounded-lg border border-[#10B981]/35 bg-[#10B981]/15 px-3 py-1 text-[11px] font-semibold text-[#6ee7b7] hover:bg-[#10B981]/25"
            >
              Apply Recommended Cover in Marketplace →
            </button>
          </div>

          <p className="mt-3 rounded-xl border border-white/5 bg-black/25 px-3.5 py-2.5 text-xs leading-relaxed text-slate-300">
            <strong className="text-white">Telemetry Analysis:</strong>{" "}
            {analysis.advisory}
          </p>

          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Observed Historical */}
            <div>
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                <History className="h-3.5 w-3.5" />
                <span>Observed Historical (Past 3 Days · Real Readings)</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {historicalDays.length > 0 ? (
                  historicalDays.map((day) => (
                    <div
                      key={day.date}
                      className="rounded-xl border border-[#10B981]/25 bg-[#10B981]/5 p-2.5 text-center"
                    >
                      <div className="text-[10px] font-semibold text-emerald-200">
                        {formatDay(day.date)}
                      </div>
                      <div className="mt-1 font-mono text-xs font-bold text-white">
                        {day.maxTemp !== null ? `${day.maxTemp}°C` : "--"}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-sky-300">
                        {day.rainSum !== null ? `${day.rainSum} mm` : "--"}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="col-span-3 rounded-xl bg-slate-900/50 p-3 text-center text-xs text-slate-500">
                    Historical observations loading...
                  </div>
                )}
              </div>
            </div>

            {/* Forecast Projections */}
            <div>
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                <CalendarDays className="h-3.5 w-3.5" />
                <span>
                  Forecast Projections (Today + Next 4 Days · Predictive Only)
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {forecastDays.slice(0, 5).map((day) => (
                  <div
                    key={day.date}
                    className="rounded-xl border border-sky-400/20 bg-sky-500/5 p-2 text-center"
                  >
                    <div className="text-[10px] font-medium text-sky-200">
                      {formatDay(day.date)}
                    </div>
                    <div className="mt-1 font-mono text-xs font-bold text-amber-300">
                      {day.maxTemp !== null ? `${day.maxTemp}°C` : "--"}
                    </div>
                    <div className="mt-0.5 flex items-center justify-center gap-0.5 font-mono text-[10px] text-sky-300">
                      <CloudRain className="h-2.5 w-2.5" />
                      <span>
                        {day.rainSum !== null ? `${day.rainSum}` : "--"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
