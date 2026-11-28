import {
  MapPin,
  Radio,
  ThermometerSun,
  CloudRain,
  Wind,
  Droplets,
} from "lucide-react";
import { PAKISTAN_CITIES } from "../constants/climateData";
import { analyzeCityWeather } from "../utils/weatherAnalyzer";

function projectCoords(lat, lon) {
  const minLon = 60.5;
  const maxLon = 77.8;
  const minLat = 23.2;
  const maxLat = 37.5;
  const x = 24 + ((lon - minLon) / (maxLon - minLon)) * 372;
  const y = 312 - ((lat - minLat) / (maxLat - minLat)) * 284;
  return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
}

const BORDER_COORDS = [
  [25.1, 61.7],
  [25.2, 64.6],
  [24.8, 67.0],
  [23.9, 68.2],
  [24.3, 70.9],
  [27.5, 70.6],
  [28.9, 73.1],
  [31.5, 74.6],
  [32.8, 74.8],
  [35.6, 76.6],
  [36.9, 74.6],
  [36.5, 71.7],
  [34.1, 71.1],
  [32.0, 69.3],
  [30.8, 66.5],
  [28.9, 61.6],
];

const INDUS_RIVER_COORDS = [
  [35.4, 74.6],
  [34.1, 72.7],
  [32.1, 71.3],
  [30.2, 71.1],
  [28.4, 69.7],
  [27.7, 68.85],
  [25.4, 68.3],
  [24.1, 67.8],
];

const BORDER_PATH = BORDER_COORDS.map(([lat, lon], idx) => {
  const { x, y } = projectCoords(lat, lon);
  return `${idx === 0 ? "M" : "L"}${x},${y}`;
}).join(" ") + " Z";

const INDUS_PATH = INDUS_RIVER_COORDS.map(([lat, lon], idx) => {
  const { x, y } = projectCoords(lat, lon);
  return `${idx === 0 ? "M" : "L"}${x},${y}`;
}).join(" ");

export default function PakistanRiskMap({
  cities = PAKISTAN_CITIES,
  selectedCity,
  onSelectCity,
  weatherByCity,
}) {
  const activeCity =
    cities.find((c) => c.name === selectedCity) || cities[0];
  const activeWeather = weatherByCity[activeCity.name];
  const analysis = analyzeCityWeather(activeCity, activeWeather);

  const riskBadgeClass =
    analysis.riskLevel === "Critical"
      ? "border-[#E84142]/50 bg-[#E84142]/20 text-[#fda4af]"
      : analysis.riskLevel === "High"
        ? "border-amber-400/50 bg-amber-500/20 text-amber-200"
        : analysis.riskLevel === "Elevated"
          ? "border-sky-400/40 bg-sky-500/15 text-sky-200"
          : "border-[#10B981]/40 bg-[#10B981]/15 text-[#6ee7b7]";

  return (
    <div className="glass-card-subtle relative overflow-hidden rounded-2xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
        <div className="flex items-center gap-2">
          <Radio className="h-4 w-4 text-[#E84142]" />
          <span className="text-xs font-bold uppercase tracking-wider text-slate-200">
            Indus-Basin Pilot Radar · Global GPS Supported
          </span>
        </div>
        <span className="text-[11px] text-slate-400">
          Click any hub to target policy
        </span>
      </div>

      <div className="mt-3 grid grid-cols-1 items-center gap-4 md:grid-cols-12">
        {/* SVG Map */}
        <div className="relative md:col-span-7">
          <svg
            viewBox="0 0 420 335"
            className="h-auto w-full rounded-xl border border-white/5 bg-[#070B14]"
            role="img"
            aria-label="Interactive map of monitored Pakistani cities"
          >
            <defs>
              <radialGradient id="mapGlow" cx="50%" cy="50%" r="60%">
                <stop offset="0%" stopColor="rgba(232, 65, 66, 0.16)" />
                <stop offset="100%" stopColor="rgba(11, 15, 25, 0)" />
              </radialGradient>
              <linearGradient id="landFill" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="rgba(30, 41, 59, 0.72)" />
                <stop offset="100%" stopColor="rgba(15, 23, 42, 0.9)" />
              </linearGradient>
            </defs>

            {/* Telemetry Grid Lines */}
            {[70, 140, 210, 280].map((y) => (
              <line
                key={`h-${y}`}
                x1="12"
                y1={y}
                x2="408"
                y2={y}
                stroke="rgba(148, 163, 184, 0.08)"
                strokeDasharray="3 4"
              />
            ))}
            {[84, 168, 252, 336].map((x) => (
              <line
                key={`v-${x}`}
                x1={x}
                y1="12"
                x2={x}
                y2="323"
                stroke="rgba(148, 163, 184, 0.08)"
                strokeDasharray="3 4"
              />
            ))}

            <rect width="420" height="335" fill="url(#mapGlow)" />

            {/* Pakistan Silhouette */}
            <path
              d={BORDER_PATH}
              fill="url(#landFill)"
              stroke="rgba(148, 163, 184, 0.28)"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />

            {/* Indus Basin River Line */}
            <path
              d={INDUS_PATH}
              fill="none"
              stroke="rgba(56, 189, 248, 0.32)"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeDasharray="4 3"
            />

            {/* City Beacons */}
            {cities
              .filter(
                (city) =>
                  !city.isUserLocation ||
                  (city.lat >= 23.0 &&
                    city.lat <= 37.8 &&
                    city.lon >= 60.5 &&
                    city.lon <= 78.0)
              )
              .map((city) => {
                const { x, y } = projectCoords(city.lat, city.lon);
                const isSelected = city.name === selectedCity;
                const w = weatherByCity[city.name];
                const tempLabel =
                  w && w.temperature !== null ? `${w.temperature}°` : "--";
                const labelX =
                  city.name === "Karachi" ? x - 10 : x + 10;
                const anchor = city.name === "Karachi" ? "end" : "start";
                const dotColor = city.isUserLocation
                  ? "#38BDF8"
                  : isSelected
                    ? "#E84142"
                    : "#10B981";

                return (
                  <g
                    key={city.name}
                    onClick={() => onSelectCity(city.name)}
                    className="cursor-pointer"
                  >
                    {(isSelected || city.isUserLocation) && (
                      <circle
                        cx={x}
                        cy={y}
                        r="14"
                        fill="none"
                        stroke={city.isUserLocation ? "#38BDF8" : "#E84142"}
                        strokeWidth="1.5"
                        opacity="0.7"
                      >
                        <animate
                          attributeName="r"
                          from="6"
                          to="20"
                          dur="2s"
                          repeatCount="indefinite"
                        />
                        <animate
                          attributeName="opacity"
                          from="0.8"
                          to="0"
                          dur="2s"
                          repeatCount="indefinite"
                        />
                      </circle>
                    )}

                    <circle
                      cx={x}
                      cy={y}
                      r={isSelected ? 6 : 4.5}
                      fill={dotColor}
                      stroke="#0B0F19"
                      strokeWidth="2"
                    />

                    <text
                      x={labelX}
                      y={y - 3}
                      textAnchor={anchor}
                      fill={isSelected ? "#FFFFFF" : "#CBD5E1"}
                      fontSize="10.5"
                      fontWeight={isSelected ? "700" : "600"}
                      fontFamily="Plus Jakarta Sans, sans-serif"
                    >
                      {city.name}
                    </text>
                    <text
                      x={labelX}
                      y={y + 10}
                      textAnchor={anchor}
                      fill={
                        city.isUserLocation
                          ? "#7DD3FC"
                          : isSelected
                            ? "#FDA4AF"
                            : "#6EE7B7"
                      }
                      fontSize="9.5"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {tempLabel}
                    </text>
                  </g>
                );
              })}

            <text
              x="20"
              y="323"
              fill="rgba(148, 163, 184, 0.55)"
              fontSize="9"
              fontFamily="JetBrains Mono, monospace"
            >
              INDUS BASIN TELEMETRY · {cities.length} NODES ACTIVE
            </text>
          </svg>
        </div>

        {/* Selected Node Details */}
        <div className="space-y-2.5 md:col-span-5">
          <div className="rounded-xl border border-[#E84142]/30 bg-[#E84142]/10 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                <MapPin className="h-3.5 w-3.5 text-[#E84142]" />
                <span>{activeCity.name}</span>
              </div>
              <span
                className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold ${riskBadgeClass}`}
              >
                {analysis.riskLevel} ({analysis.riskScore}/100)
              </span>
            </div>
            <p className="mt-1 text-[11px] text-slate-300">
              {activeCity.region} · Elev {activeCity.elevation} · {activeCity.riskTag}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="rounded-lg bg-black/25 p-2">
                <div className="flex items-center gap-1 text-[10px] text-slate-400">
                  <ThermometerSun className="h-3 w-3 text-[#E84142]" />
                  <span>Temp</span>
                </div>
                <div className="mt-0.5 font-mono text-sm font-bold text-white">
                  {activeWeather && activeWeather.temperature !== null
                    ? `${activeWeather.temperature}°C`
                    : "--"}
                </div>
              </div>
              <div className="rounded-lg bg-black/25 p-2">
                <div className="flex items-center gap-1 text-[10px] text-slate-400">
                  <CloudRain className="h-3 w-3 text-sky-400" />
                  <span>Rain</span>
                </div>
                <div className="mt-0.5 font-mono text-sm font-bold text-white">
                  {activeWeather && activeWeather.precipitation !== null
                    ? `${activeWeather.precipitation} mm`
                    : "--"}
                </div>
              </div>
              <div className="rounded-lg bg-black/25 p-2">
                <div className="flex items-center gap-1 text-[10px] text-slate-400">
                  <Droplets className="h-3 w-3 text-cyan-400" />
                  <span>Humidity</span>
                </div>
                <div className="mt-0.5 font-mono text-xs font-semibold text-slate-100">
                  {activeWeather && activeWeather.humidity !== null
                    ? `${activeWeather.humidity}%`
                    : "--"}
                </div>
              </div>
              <div className="rounded-lg bg-black/25 p-2">
                <div className="flex items-center gap-1 text-[10px] text-slate-400">
                  <Wind className="h-3 w-3 text-emerald-400" />
                  <span>Wind</span>
                </div>
                <div className="mt-0.5 font-mono text-xs font-semibold text-slate-100">
                  {activeWeather && activeWeather.windSpeed !== null
                    ? `${activeWeather.windSpeed} km/h`
                    : "--"}
                </div>
              </div>
            </div>
          </div>

          {/* Quick Hub Selector Pills */}
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 md:grid-cols-2">
            {cities.map((city) => {
              const selected = city.name === selectedCity;
              return (
                <button
                  key={city.name}
                  type="button"
                  onClick={() => onSelectCity(city.name)}
                  className={`cursor-pointer truncate rounded-lg border px-2.5 py-1.5 text-left text-[11px] font-medium transition ${
                    selected
                      ? city.isUserLocation
                        ? "border-sky-400 bg-sky-500/20 text-white"
                        : "border-[#E84142] bg-[#E84142]/20 text-white"
                      : "border-white/10 bg-slate-900/60 text-slate-300 hover:border-white/25 hover:text-white"
                  }`}
                >
                  {city.isUserLocation ? "📍 " : ""}
                  {city.name}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
