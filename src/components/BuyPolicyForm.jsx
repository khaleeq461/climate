import {
  MapPin,
  ThermometerSun,
  CloudRain,
  ShieldPlus,
  Loader2,
  Sparkles,
  Zap,
  AlertTriangle,
  LocateFixed,
  Clock,
} from "lucide-react";
import {
  PAKISTAN_CITIES,
  HAZARD_TYPES,
  PROTECTION_PRESETS,
  ACTUARIAL_LIMITS,
  getActuarialTerms,
} from "../constants/climateData";

const PREMIUM_PRESETS = ["0.005", "0.01", "0.02"];
const DURATION_OPTIONS = [
  { days: 7, label: "7 Days" },
  { days: 14, label: "14 Days" },
  { days: 30, label: "30 Days" },
  { days: 60, label: "60 Days" },
];

export default function BuyPolicyForm({
  cities = PAKISTAN_CITIES,
  selectedCity,
  onSelectCity,
  selectedHazard,
  onSelectHazard,
  threshold,
  onChangeThreshold,
  premium,
  onChangePremium,
  durationDays,
  onChangeDurationDays,
  poolBalance = "0",
  reservedLiability = "0",
  freeLiquidity,
  weatherByCity,
  weatherLoading,
  isLocating,
  isBuying,
  sandboxMode,
  isPaused,
  onDetectLocation,
  onApplyPreset,
  onPurchasePolicy,
}) {
  const cityObj = cities.find((c) => c.name === selectedCity) || cities[0];
  const hazardObj =
    HAZARD_TYPES.find((h) => h.label === selectedHazard) || HAZARD_TYPES[0];
  const cityWeather = weatherByCity[selectedCity];

  const numericPremium = parseFloat(premium);
  const terms = getActuarialTerms(selectedHazard, threshold, numericPremium);
  const payoutNum = terms.payoutAvax;
  const payoutPreview = payoutNum.toFixed(3);
  const postPool = (Number(poolBalance) || Number(freeLiquidity) || 0) + (numericPremium || 0);
  const postReserved = (Number(reservedLiability) || 0) + payoutNum;
  const freePlusPremium = (Number(freeLiquidity) || 0) + (numericPremium || 0);
  const insufficientPool = payoutNum > 0 && payoutNum > freePlusPremium;
  const exceedsSingleCap =
    payoutNum > 0 && payoutNum > postPool * ACTUARIAL_LIMITS.maxSinglePolicyRatio;
  const exceedsUtilCap =
    payoutNum > 0 && postReserved > postPool * ACTUARIAL_LIMITS.maxPoolUtilizationRatio;
  const invalidPremium =
    Number.isNaN(numericPremium) ||
    numericPremium < ACTUARIAL_LIMITS.minPremiumAvax ||
    numericPremium > ACTUARIAL_LIMITS.maxPremiumAvax;

  return (
    <div className="glass-card rounded-2xl p-6">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <h2 className="text-lg font-bold text-white">Configure Policy</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Mints a soulbound ERC-721 Policy NFT and reserves tiered actuarial
            coverage (4.0x tail / 2.5x moderate) in OpenZeppelin-hardened{" "}
            <code className="font-mono">AvaShieldV2</code>.
          </p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E84142]/15 text-[#E84142] ring-1 ring-[#E84142]/30">
          <ShieldPlus className="h-5 w-5" />
        </div>
      </div>

      {/* 1-Click Quick Scenarios */}
      <div className="mt-4">
        <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          <Zap className="h-3 w-3 text-[#E84142]" />
          <span>Quick Climate Presets</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PROTECTION_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onApplyPreset(preset)}
              className="cursor-pointer rounded-lg border border-white/10 bg-slate-900/75 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition hover:border-[#E84142]/50 hover:bg-[#E84142]/10 hover:text-white"
            >
              {preset.title}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={onPurchasePolicy} className="mt-5 space-y-5">
        {/* City Dropdown + Live Location Detect */}
        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="city-select"
              className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300"
            >
              <MapPin className="h-3.5 w-3.5 text-[#E84142]" />
              <span>Target Location</span>
            </label>

            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] text-slate-400">
                {cityObj.lat.toFixed(2)}°N, {cityObj.lon.toFixed(2)}°E
              </span>
              {onDetectLocation && (
                <button
                  type="button"
                  onClick={onDetectLocation}
                  disabled={isLocating}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-sky-400/40 bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-200 transition hover:bg-sky-500/25 disabled:opacity-60"
                >
                  {isLocating ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <LocateFixed className="h-3 w-3" />
                  )}
                  <span>
                    {isLocating ? "Locating..." : "Use My Live Location"}
                  </span>
                </button>
              )}
            </div>
          </div>
          <select
            id="city-select"
            value={selectedCity}
            onChange={(e) => onSelectCity(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-slate-900/90 px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-[#E84142] focus:ring-2 focus:ring-[#E84142]/20"
          >
            {cities.map((city) => (
              <option key={city.name} value={city.name}>
                {city.isUserLocation ? "📍 " : ""}
                {city.name} ({city.lat}, {city.lon}) — {city.region}
              </option>
            ))}
          </select>

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/5 bg-slate-900/50 px-3 py-2 text-xs text-slate-300">
            <div>
              <span className="text-slate-400">Live Observed Reading:</span>
              {cityWeather?.observedAtIso && (
                <div className="font-mono text-[10px] text-slate-500">
                  {cityWeather.observedAtIso} · Open-Meteo UTC
                </div>
              )}
            </div>
            {cityWeather &&
            (cityWeather.temperature !== null ||
              cityWeather.precipitation !== null) ? (
              <span className="font-mono font-semibold text-white">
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
                {weatherLoading
                  ? "Loading telemetry..."
                  : "Telemetry unavailable"}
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
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="threshold-input"
                className="text-xs font-semibold uppercase tracking-wider text-slate-300"
              >
                Trigger ({hazardObj.unit})
              </label>
              <span className="font-mono text-[10px] text-slate-400">
                {hazardObj.minThreshold}–{hazardObj.maxThreshold} {hazardObj.unit}
              </span>
            </div>
            <input
              id="threshold-input"
              type="number"
              min={hazardObj.minThreshold}
              max={hazardObj.maxThreshold}
              step="1"
              required
              value={threshold}
              onChange={(e) => onChangeThreshold(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-slate-900/90 px-3.5 py-2.5 font-mono text-sm text-white outline-none transition focus:border-[#E84142] focus:ring-2 focus:ring-[#E84142]/20"
            />
            <input
              type="range"
              min={hazardObj.minThreshold}
              max={hazardObj.maxThreshold}
              value={Math.min(
                hazardObj.maxThreshold,
                Math.max(
                  hazardObj.minThreshold,
                  Number(threshold) || hazardObj.defaultThreshold
                )
              )}
              onChange={(e) => onChangeThreshold(e.target.value)}
              aria-label="Adjust trigger threshold slider"
              className="mt-2 h-1.5 w-full cursor-pointer accent-[#E84142]"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="premium-input"
                className="text-xs font-semibold uppercase tracking-wider text-slate-300"
              >
                Premium (AVAX)
              </label>
              <div className="flex gap-1">
                {PREMIUM_PRESETS.map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => onChangePremium(val)}
                    className={`cursor-pointer rounded px-1.5 py-0.5 font-mono text-[10px] transition ${
                      String(premium) === val
                        ? "bg-[#E84142] text-white"
                        : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                    }`}
                  >
                    {val}
                  </button>
                ))}
              </div>
            </div>
            <input
              id="premium-input"
              type="number"
              min={ACTUARIAL_LIMITS.minPremiumAvax}
              max={ACTUARIAL_LIMITS.maxPremiumAvax}
              step="0.005"
              required
              value={premium}
              onChange={(e) => onChangePremium(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-slate-900/90 px-3.5 py-2.5 font-mono text-sm text-white outline-none transition focus:border-[#E84142] focus:ring-2 focus:ring-[#E84142]/20"
            />
          </div>
        </div>

        {/* Coverage Duration */}
        <div>
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
            <Clock className="h-3.5 w-3.5 text-sky-400" />
            <span>Coverage Expiration Window</span>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {DURATION_OPTIONS.map((opt) => (
              <button
                key={opt.days}
                type="button"
                onClick={() => onChangeDurationDays(opt.days)}
                className={`cursor-pointer rounded-xl border py-2 text-xs font-semibold transition ${
                  durationDays === opt.days
                    ? "border-sky-400/60 bg-sky-500/20 text-white"
                    : "border-white/10 bg-slate-900/60 text-slate-300 hover:border-white/25"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Actuarial Coverage Banner */}
        <div className="flex items-center justify-between rounded-xl border border-[#10B981]/35 bg-[#10B981]/10 px-4 py-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#10B981]">
            <Sparkles className="h-4 w-4 shrink-0" />
            <span>
              {terms.tierLabel}: {payoutPreview} AVAX (if eligible &amp;
              attested)
            </span>
          </div>
          <span className="rounded-md bg-[#10B981]/20 px-2 py-0.5 font-mono text-[11px] font-bold text-[#10B981]">
            {terms.multiplier.toFixed(1)}x
          </span>
        </div>

        {terms.belowFloor && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span>
              Trigger threshold must be ≥ {terms.minThreshold} {hazardObj.unit}{" "}
              (actuarial floor). Tail tier (4.0x) activates at ≥{" "}
              {terms.tailThreshold} {hazardObj.unit}.
            </span>
          </div>
        )}

        {!terms.belowFloor && invalidPremium && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span>
              Contract requires premium between{" "}
              {ACTUARIAL_LIMITS.minPremiumAvax} and{" "}
              {ACTUARIAL_LIMITS.maxPremiumAvax} AVAX.
            </span>
          </div>
        )}

        {(insufficientPool || exceedsSingleCap || exceedsUtilCap) && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span>
              {insufficientPool
                ? `Unreserved free pool liquidity (${Number(freeLiquidity).toFixed(3)} AVAX) cannot reserve ${payoutPreview} AVAX.`
                : exceedsSingleCap
                  ? `Payout (${payoutPreview} AVAX) exceeds the 80% single-policy exposure cap on post-premium pool (${postPool.toFixed(3)} AVAX).`
                  : `Total reserved liability would exceed the 90% pool utilization limit. Lower premium or fund the pool first.`}
            </span>
          </div>
        )}

        {isPaused && (
          <div className="flex items-start gap-2 rounded-xl border border-[#E84142]/45 bg-[#E84142]/15 px-3.5 py-2.5 text-xs text-rose-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#E84142]" />
            <span>
              Protocol is currently emergency-paused by contract governance.
            </span>
          </div>
        )}

        {/* Policy Conditions & Exclusions */}
        <div className="rounded-xl border border-slate-800 bg-[#070D1B] p-3.5 text-[11px] text-slate-300">
          <div className="font-bold uppercase tracking-wider text-slate-200">
            Policy Terms &amp; Exclusions (Enforced On-Chain)
          </div>
          <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-400">
            <li>
              <strong>Trigger Floors:</strong> Heat &lt; 35°C and Rainfall &lt; 30 mm
              are excluded (<code className="font-mono">ThresholdBelowActuarialFloor</code>).
            </li>
            <li>
              <strong>Verified Data Only:</strong> Payouts evaluate UTC Open-Meteo
              observations inside the {durationDays}-day coverage window; forecasts do
              not qualify.
            </li>
            <li>
              <strong>Ownership &amp; Caps:</strong> One settlement per policy ID,
              claimable strictly by purchasing address, bounded by 80% single-policy
              and 90% pool utilization limits.
            </li>
          </ul>
        </div>

        <button
          type="submit"
          disabled={isBuying || isPaused}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 ring-1 ring-white/15 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isBuying ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>
                {sandboxMode
                  ? "Creating Sandbox Policy..."
                  : "Confirming Tx & Retrieving Policy..."}
              </span>
            </>
          ) : (
            <>
              <ShieldPlus className="h-4 w-4" />
              <span>
                {sandboxMode
                  ? "Purchase Policy (Sandbox)"
                  : "Purchase Policy & Mint NFT"}
              </span>
            </>
          )}
        </button>
      </form>
    </div>
  );
}
