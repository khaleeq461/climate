import {
  MapPin,
  ThermometerSun,
  CloudRain,
  ShieldPlus,
  Loader2,
  Sparkles,
} from "lucide-react";
import { PAKISTAN_CITIES, HAZARD_TYPES } from "../constants/climateData";

export default function BuyPolicyForm({
  selectedCity,
  onSelectCity,
  selectedHazard,
  onSelectHazard,
  threshold,
  onChangeThreshold,
  premium,
  onChangePremium,
  weatherByCity,
  weatherLoading,
  isBuying,
  onPurchasePolicy,
}) {
  const cityObj =
    PAKISTAN_CITIES.find((c) => c.name === selectedCity) || PAKISTAN_CITIES[0];
  const hazardObj =
    HAZARD_TYPES.find((h) => h.label === selectedHazard) || HAZARD_TYPES[0];
  const cityWeather = weatherByCity[selectedCity];

  const numericPremium = parseFloat(premium);
  const payoutPreview =
    !Number.isNaN(numericPremium) && numericPremium > 0
      ? (numericPremium * 4).toFixed(2)
      : "0.00";

  return (
    <div className="glass-card rounded-2xl p-6">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <h2 className="text-lg font-bold text-white">Buy Micro-Insurance</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Configure city, hazard threshold, and micro-premium in AVAX.
          </p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E84142]/15 text-[#E84142]">
          <ShieldPlus className="h-5 w-5" />
        </div>
      </div>

      <form onSubmit={onPurchasePolicy} className="mt-5 space-y-5">
        {/* City Dropdown */}
        <div>
          <label
            htmlFor="city-select"
            className="mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-300"
          >
            <span className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-[#E84142]" />
              Target City (Pakistan)
            </span>
            <span className="font-mono text-[11px] font-normal text-slate-400">
              {cityObj.lat.toFixed(2)}°N, {cityObj.lon.toFixed(2)}°E
            </span>
          </label>
          <select
            id="city-select"
            value={selectedCity}
            onChange={(e) => onSelectCity(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-slate-900/90 px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-[#E84142] focus:ring-2 focus:ring-[#E84142]/20"
          >
            {PAKISTAN_CITIES.map((city) => (
              <option key={city.name} value={city.name}>
                {city.name} ({city.lat}, {city.lon}) — {city.region}
              </option>
            ))}
          </select>

          {/* Mini live weather bar for selected city */}
          <div className="mt-2.5 flex items-center justify-between rounded-xl border border-white/5 bg-slate-900/50 px-3 py-2 text-xs text-slate-300">
            <span className="text-slate-400">Live Open-Meteo Reading:</span>
            {cityWeather &&
            (cityWeather.temperature !== null ||
              cityWeather.precipitation !== null) ? (
              <span className="font-mono font-medium text-white">
                {cityWeather.temperature !== null
                  ? `${cityWeather.temperature}°C`
                  : "--"}{" "}
                ·{" "}
                {cityWeather.precipitation !== null
                  ? `${cityWeather.precipitation} mm`
                  : "--"}
              </span>
            ) : (
              <span className="text-slate-500">
                {weatherLoading ? "Loading telemetry..." : "Telemetry unavailable"}
              </span>
            )}
          </div>
        </div>

        {/* Hazard Selector */}
        <div>
          <span className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-300">
            Climate Hazard Trigger
          </span>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {HAZARD_TYPES.map((hazard) => {
              const active = hazard.label === selectedHazard;
              const Icon = hazard.id === "heat" ? ThermometerSun : CloudRain;
              return (
                <button
                  key={hazard.id}
                  type="button"
                  onClick={() => onSelectHazard(hazard)}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                    active
                      ? "border-[#E84142] bg-[#E84142]/15 text-white shadow-sm shadow-[#E84142]/15"
                      : "border-white/10 bg-slate-900/60 text-slate-300 hover:border-white/20 hover:bg-slate-900"
                  }`}
                >
                  <Icon
                    className={`mt-0.5 h-5 w-5 shrink-0 ${
                      active ? "text-[#E84142]" : "text-slate-400"
                    }`}
                  />
                  <div>
                    <div className="text-sm font-semibold">{hazard.label}</div>
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      Default: ≥ {hazard.defaultThreshold} {hazard.unit}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Threshold & Premium Grid */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="threshold-input"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300"
            >
              Trigger Threshold ({hazardObj.unit})
            </label>
            <input
              id="threshold-input"
              type="number"
              min="1"
              step="1"
              required
              value={threshold}
              onChange={(e) => onChangeThreshold(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-slate-900/90 px-3.5 py-2.5 font-mono text-sm text-white outline-none transition focus:border-[#E84142] focus:ring-2 focus:ring-[#E84142]/20"
            />
          </div>

          <div>
            <label
              htmlFor="premium-input"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300"
            >
              Premium (AVAX)
            </label>
            <input
              id="premium-input"
              type="number"
              min="0.001"
              step="0.01"
              required
              value={premium}
              onChange={(e) => onChangePremium(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-slate-900/90 px-3.5 py-2.5 font-mono text-sm text-white outline-none transition focus:border-[#E84142] focus:ring-2 focus:ring-[#E84142]/20"
            />
          </div>
        </div>

        {/* 4x Coverage Banner */}
        <div className="flex items-center justify-between rounded-xl border border-[#10B981]/30 bg-[#10B981]/10 px-4 py-3">
          <div className="flex items-center gap-2 text-xs font-medium text-[#10B981]">
            <Sparkles className="h-4 w-4 shrink-0" />
            <span>Instant Coverage Payout: {payoutPreview} AVAX (4x)</span>
          </div>
          <span className="rounded-md bg-[#10B981]/20 px-2 py-0.5 font-mono text-[11px] font-bold text-[#10B981]">
            4.0x
          </span>
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={isBuying}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E84142] to-[#c92a2b] px-5 py-3 text-sm font-bold text-white shadow-lg shadow-[#E84142]/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isBuying ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Confirming Policy on Avalanche...</span>
            </>
          ) : (
            <>
              <ShieldPlus className="h-4 w-4" />
              <span>Purchase Policy</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
}
