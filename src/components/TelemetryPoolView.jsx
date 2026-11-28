import {
  Activity,
  AlertTriangle,
  BrainCircuit,
  CalendarDays,
  CloudRain,
  History,
  Loader2,
  LocateFixed,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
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

function WeatherTrendChart({ historicalHours, forecastDays, activeCityName }) {
  const hourlyPoints = (historicalHours || [])
    .filter((h) => typeof h.temperature === "number")
    .map((h) => ({
      label: h.timeIso.slice(11, 16) + "Z",
      temp: h.temperature,
      rain: h.precipitation ?? 0,
      kind: "Observed",
    }));

  const forecastPoints = (forecastDays || [])
    .slice(0, 5)
    .filter((d) => typeof d.maxTemp === "number")
    .map((d) => ({
      label: formatDay(d.date),
      temp: d.maxTemp,
      rain: d.rainSum ?? 0,
      kind: "Forecast",
    }));

  const series = hourlyPoints.length >= 2 ? hourlyPoints : forecastPoints;
  if (series.length < 2) {
    return null;
  }

  const temps = series.map((s) => s.temp);
  const minT = Math.min(...temps, 10) - 2;
  const maxT = Math.max(...temps, 42) + 2;
  const rangeT = Math.max(1, maxT - minT);

  const width = 520;
  const height = 110;
  const padX = 24;
  const padY = 14;

  const coords = series.map((pt, i) => {
    const x =
      padX + (i / Math.max(1, series.length - 1)) * (width - padX * 2);
    const y =
      height - padY - ((pt.temp - minT) / rangeT) * (height - padY * 2);
    return { x, y, ...pt };
  });

  const polyline = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
  const triggerY =
    height - padY - ((40 - minT) / rangeT) * (height - padY * 2);

  return (
    <div className="mt-4 rounded-xl border border-slate-800 bg-[#050A14] p-3.5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="flex items-center gap-1.5 font-semibold text-slate-200">
          <TrendingUp className="h-3.5 w-3.5 text-[#10B981]" />
          {activeCityName} Temperature Telemetry Trajectory ({series[0].kind})
        </span>
        <span className="font-mono text-[10px] text-rose-300">
          Dashed Reference: 40°C Tail Trigger
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-28 w-full overflow-visible"
        role="img"
        aria-label={`Temperature curve for ${activeCityName}`}
      >
        {triggerY >= 4 && triggerY <= height - 4 && (
          <line
            x1={padX}
            y1={triggerY}
            x2={width - padX}
            y2={triggerY}
            stroke="rgba(244, 63, 94, 0.45)"
            strokeDasharray="4 4"
            strokeWidth="1.2"
          />
        )}
        <polyline
          fill="none"
          stroke="#10B981"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
          points={polyline}
        />
        {coords.map((pt) => (
          <g key={pt.label}>
            <circle
              cx={pt.x}
              cy={pt.y}
              r="3.5"
              fill="#38BDF8"
              stroke="#050A14"
              strokeWidth="1.5"
            />
            <text
              x={pt.x}
              y={Math.max(10, pt.y - 7)}
              textAnchor="middle"
              fill="#E2E8F0"
              fontSize="9"
              fontFamily="JetBrains Mono, monospace"
            >
              {pt.temp}°
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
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
  oracleStatus,
  onDetectLocation,
  onRefreshWeather,
  onApplyRecommendationAndGoMarketplace,
}) {
  const activeCity = cities.find((c) => c.name === selectedCity) || cities[0];
  const selectedWeather = weatherByCity[activeCity.name];
  const analysis = analyzeCityWeather(activeCity, selectedWeather);
  const historicalDays = Array.isArray(selectedWeather?.historical)
    ? selectedWeather.historical
    : [];
  const historicalHours = Array.isArray(selectedWeather?.historicalHourly)
    ? selectedWeather.historicalHourly
    : [];
  const forecastDays = Array.isArray(selectedWeather?.daily)
    ? selectedWeather.daily
    : [];

  return (
    <div className="animate-fade-up space-y-6 pb-6">
      <section className="glass-card rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-[#10B981] ring-1 ring-emerald-500/30">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-white sm:text-2xl">
                Climate Intelligence: Observed vs. Forecast Telemetry
              </h1>
              <p className="text-xs text-slate-400">
                Source:{" "}
                {selectedWeather?.sourceAttribution || "Open-Meteo Weather API"}{" "}
                {selectedWeather?.observedAtIso
                  ? `· UTC Observation: ${selectedWeather.observedAtIso}`
                  : ""}
                {selectedWeather?.lat != null && selectedWeather?.lon != null
                  ? ` · Coords (${selectedWeather.lat}, ${selectedWeather.lon})`
                  : ""}
                {lastWeatherSync ? ` · UI Synced ${lastWeatherSync}` : ""}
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
              <span>{isLocating ? "Locating..." : "Detect Live GPS"}</span>
            </button>

            <button
              type="button"
              onClick={onRefreshWeather}
              disabled={weatherLoading}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-[#0B1324] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-600 disabled:opacity-50"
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

        {/* Backend Oracle Attestation Guardrail Strip */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-2.5 text-[11px] text-emerald-100">
          <div className="flex flex-wrap items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#10B981]" />
            <span>
              <strong>Backend Oracle Signer:</strong>{" "}
              <code className="font-mono text-white">
                {oracleStatus?.oracleSigner
                  ? `${oracleStatus.oracleSigner.slice(0, 8)}...${oracleStatus.oracleSigner.slice(-6)}`
                  : "Serverless /api/oracle-attest"}
              </code>{" "}
              · Private keys strictly server-side
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 font-mono text-[10px] text-emerald-200">
            <span>
              TTL: {oracleStatus?.attestationValiditySeconds || 3600}s
            </span>
            <span>Coords: Registry + On-Chain Bound</span>
            <span>Replay: On-Chain Digest Guard</span>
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

        {/* Observed Snapshot + Transparent Risk Scoring + Trajectory */}
        <div className="glass-card-subtle mt-5 rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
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
              className="cursor-pointer rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-[#6ee7b7] hover:bg-emerald-500/25"
            >
              Configure Recommended Cover →
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3.5 lg:col-span-6">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                <span>Observed Conditions (Oracle Trigger Source)</span>
                <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px]">
                  VERIFIED FEED
                </span>
              </div>
              <div className="mt-2.5 grid grid-cols-3 gap-2 font-mono text-xs">
                <div className="rounded-lg bg-[#050A14] p-2">
                  <div className="text-[10px] text-slate-400">Temp</div>
                  <div className="font-bold text-white">
                    {selectedWeather?.temperature != null
                      ? `${selectedWeather.temperature}°C`
                      : "--"}
                  </div>
                </div>
                <div className="rounded-lg bg-[#050A14] p-2">
                  <div className="text-[10px] text-slate-400">Feels Like</div>
                  <div className="font-bold text-amber-200">
                    {selectedWeather?.apparentTemperature != null
                      ? `${selectedWeather.apparentTemperature}°C`
                      : "--"}
                  </div>
                </div>
                <div className="rounded-lg bg-[#050A14] p-2">
                  <div className="text-[10px] text-slate-400">Precip</div>
                  <div className="font-bold text-sky-300">
                    {selectedWeather?.precipitation != null
                      ? `${selectedWeather.precipitation} mm`
                      : "--"}
                  </div>
                </div>
                <div className="rounded-lg bg-[#050A14] p-2">
                  <div className="text-[10px] text-slate-400">Humidity</div>
                  <div className="font-bold text-slate-200">
                    {selectedWeather?.humidity != null
                      ? `${selectedWeather.humidity}%`
                      : "--"}
                  </div>
                </div>
                <div className="rounded-lg bg-[#050A14] p-2">
                  <div className="text-[10px] text-slate-400">Wind</div>
                  <div className="font-bold text-slate-200">
                    {selectedWeather?.windSpeed != null
                      ? `${selectedWeather.windSpeed} km/h`
                      : "--"}
                  </div>
                </div>
                <div className="rounded-lg bg-[#050A14] p-2">
                  <div className="text-[10px] text-slate-400">Pressure</div>
                  <div className="font-bold text-slate-200">
                    {selectedWeather?.pressure != null
                      ? `${Math.round(selectedWeather.pressure)} hPa`
                      : "--"}
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-sky-400/20 bg-sky-500/5 p-3.5 lg:col-span-6">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-sky-300">
                <span>Transparent Risk Scoring Methodology</span>
                <span className="font-mono text-white">
                  Score: {analysis.riskScore}/100 ({analysis.riskLevel})
                </span>
              </div>
              <div className="mt-2 font-mono text-[11px] text-slate-200">
                Formula:{" "}
                <code className="rounded bg-[#050A14] px-1.5 py-0.5 text-sky-200">
                  {analysis.methodology?.formula}
                </code>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2 font-mono text-[11px]">
                <div className="rounded-lg bg-[#050A14] p-2">
                  <div className="text-[10px] text-slate-400">Heat Ratio</div>
                  <div className="font-bold text-rose-300">
                    {analysis.methodology?.heatWeightPct ?? 0}% (of 40°C)
                  </div>
                </div>
                <div className="rounded-lg bg-[#050A14] p-2">
                  <div className="text-[10px] text-slate-400">Rain Ratio</div>
                  <div className="font-bold text-sky-300">
                    {analysis.methodology?.rainWeightPct ?? 0}% (of 50mm)
                  </div>
                </div>
                <div className="rounded-lg bg-[#050A14] p-2">
                  <div className="text-[10px] text-slate-400">Humidity Bonus</div>
                  <div className="font-bold text-amber-300">
                    +{analysis.methodology?.humidityBonus ?? 0} pts
                  </div>
                </div>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
                {analysis.methodology?.note}
              </p>
            </div>
          </div>

          <WeatherTrendChart
            historicalHours={historicalHours}
            forecastDays={forecastDays}
            activeCityName={activeCity.name}
          />

          <p className="mt-3 rounded-xl border border-slate-800 bg-[#050A14] px-3.5 py-2.5 text-xs leading-relaxed text-slate-300">
            <strong className="text-white">Telemetry Advisory:</strong>{" "}
            {analysis.advisory}
          </p>

          {historicalHours.length > 0 && (
            <div className="mt-4">
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                <History className="h-3.5 w-3.5" />
                <span>Recent Observed Hourly Readings (UTC · Up to Latest Sync)</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8">
                {historicalHours.map((hr) => (
                  <div
                    key={hr.timeIso}
                    className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-2 py-1.5 text-center font-mono"
                  >
                    <div className="text-[10px] text-emerald-200">
                      {hr.timeIso.slice(11, 16)}Z
                    </div>
                    <div className="mt-0.5 text-[11px] font-bold text-white">
                      {hr.temperature != null ? `${hr.temperature}°` : "--"}
                    </div>
                    <div className="text-[10px] text-sky-300">
                      {hr.precipitation != null ? `${hr.precipitation}mm` : "--"}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div>
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                <History className="h-3.5 w-3.5" />
                <span>Observed Historical (Past 3 Days · Valid Measurements)</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {historicalDays.length > 0 ? (
                  historicalDays.map((day) => (
                    <div
                      key={day.date}
                      className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-2.5 text-center"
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

            <div>
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                <CalendarDays className="h-3.5 w-3.5" />
                <span>
                  Forecast Projections (5-Day NWP · Not Eligible for Payouts)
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
