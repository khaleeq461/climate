export function analyzeCityWeather(city, weather) {
  if (!weather) {
    return {
      riskScore: 0,
      riskLevel: "Pending",
      dominantHazard: "Extreme Heat (°C)",
      peakTemp5d: null,
      peakRain5d: null,
      totalRain5d: null,
      heatPct: 0,
      rainPct: 0,
      advisory: `Awaiting live Open-Meteo telemetry for ${city?.name || "city"}.`,
      suggestedThreshold: 40,
      suggestedHazard: "Extreme Heat (°C)",
    };
  }

  const currentTemp =
    typeof weather.temperature === "number" ? weather.temperature : 0;
  const currentRain =
    typeof weather.precipitation === "number" ? weather.precipitation : 0;
  const humidity =
    typeof weather.humidity === "number" ? weather.humidity : 0;

  const daily = Array.isArray(weather.daily) ? weather.daily : [];
  const dailyMaxTemps = daily
    .map((d) => d.maxTemp)
    .filter((v) => typeof v === "number");
  const dailyRainSums = daily
    .map((d) => d.rainSum)
    .filter((v) => typeof v === "number");

  const peakTemp5d = Number(
    Math.max(currentTemp, ...(dailyMaxTemps.length ? dailyMaxTemps : [currentTemp])).toFixed(1)
  );
  const peakRain5d = Number(
    Math.max(currentRain, ...(dailyRainSums.length ? dailyRainSums : [currentRain])).toFixed(1)
  );
  const totalRain5d = Number(
    dailyRainSums.reduce((acc, v) => acc + v, 0).toFixed(1)
  );

  // Compute proximity ratios relative to default parametric thresholds (40C / 50mm)
  const heatPct = Math.min(100, Math.max(0, Math.round((peakTemp5d / 40) * 100)));
  const rainPct = Math.min(100, Math.max(0, Math.round((peakRain5d / 50) * 100)));

  // Apparent humidity stress bonus when hot
  const humidityStress = peakTemp5d >= 32 && humidity >= 65 ? 8 : 0;
  const rawScore = Math.max(heatPct, rainPct) + humidityStress;
  const riskScore = Math.min(100, Math.max(5, rawScore));

  let riskLevel = "Low";
  if (riskScore >= 85) riskLevel = "Critical";
  else if (riskScore >= 65) riskLevel = "High";
  else if (riskScore >= 40) riskLevel = "Elevated";

  const rainDominant = rainPct > heatPct || peakRain5d >= 20;
  const suggestedHazard = rainDominant
    ? "Heavy Rainfall (mm)"
    : "Extreme Heat (°C)";
  const suggestedThreshold = rainDominant ? 50 : 40;

  let advisory;
  if (peakRain5d >= 50 || currentRain >= 50) {
    advisory = `Critical rainfall outlook (${peakRain5d} mm peak) in ${city?.name}. Heavy Rainfall parametric trigger (≥ 50 mm) is actively threatened.`;
  } else if (peakTemp5d >= 40 || currentTemp >= 40) {
    advisory = `Extreme heat threshold warning (${peakTemp5d}°C 5-day peak) in ${city?.name}. Extreme Heat cover (≥ 40°C) is strongly advised.`;
  } else if (rainDominant && peakRain5d >= 15) {
    advisory = `Incoming moisture detected (${totalRain5d} mm cumulative 5-day rain). Watch monsoon trigger levels for ${city?.name}.`;
  } else if (peakTemp5d >= 32) {
    advisory = `Warm conditions peaking at ${peakTemp5d}°C over the next 5 days (${heatPct}% of 40°C trigger). Preventive heat coverage available.`;
  } else {
    advisory = `Stable seasonal weather in ${city?.name} (5-day peak ${peakTemp5d}°C, ${totalRain5d} mm rain). Good window to lock affordable preventive cover.`;
  }

  return {
    riskScore,
    riskLevel,
    dominantHazard: suggestedHazard,
    peakTemp5d,
    peakRain5d,
    totalRain5d,
    heatPct,
    rainPct,
    advisory,
    suggestedThreshold,
    suggestedHazard,
  };
}
