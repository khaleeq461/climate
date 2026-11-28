export async function fetchCityForecast(city) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m&daily=temperature_2m_max,precipitation_sum&forecast_days=5&timezone=auto`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const current = data?.current;
    const dailyRaw = data?.daily;
    const dailyTimes = Array.isArray(dailyRaw?.time) ? dailyRaw.time : [];
    const dailyTemps = Array.isArray(dailyRaw?.temperature_2m_max)
      ? dailyRaw.temperature_2m_max
      : [];
    const dailyRains = Array.isArray(dailyRaw?.precipitation_sum)
      ? dailyRaw.precipitation_sum
      : [];

    const daily = dailyTimes.map((dateStr, idx) => ({
      date: dateStr,
      maxTemp: typeof dailyTemps[idx] === "number" ? dailyTemps[idx] : null,
      rainSum: typeof dailyRains[idx] === "number" ? dailyRains[idx] : null,
    }));

    return {
      name: city.name,
      temperature:
        typeof current?.temperature_2m === "number"
          ? current.temperature_2m
          : null,
      humidity:
        typeof current?.relative_humidity_2m === "number"
          ? current.relative_humidity_2m
          : null,
      precipitation:
        typeof current?.precipitation === "number"
          ? current.precipitation
          : null,
      windSpeed:
        typeof current?.wind_speed_10m === "number"
          ? current.wind_speed_10m
          : null,
      daily,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function resolveUserLocationDetails(lat, lon) {
  const roundedLat = Number(lat.toFixed(2));
  const roundedLon = Number(lon.toFixed(2));
  const fallbackName = `My Location (${roundedLat}, ${roundedLon})`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);
  try {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    const baseCity =
      data?.city ||
      data?.locality ||
      data?.principalSubdivision ||
      fallbackName;
    const name = baseCity.includes("GPS") ? baseCity : `${baseCity} (GPS)`;
    const regionParts = [data?.principalSubdivision, data?.countryName].filter(
      Boolean
    );

    return {
      name,
      lat: roundedLat,
      lon: roundedLon,
      region: regionParts.join(", ") || "Live GPS Coordinates",
      riskTag: "Live Detected Location",
      elevation: "GPS",
      isUserLocation: true,
    };
  } catch {
    return {
      name: fallbackName,
      lat: roundedLat,
      lon: roundedLon,
      region: "Live GPS Coordinates",
      riskTag: "Live Detected Location",
      elevation: "GPS",
      isUserLocation: true,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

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
    Math.max(
      currentTemp,
      ...(dailyMaxTemps.length ? dailyMaxTemps : [currentTemp])
    ).toFixed(1)
  );
  const peakRain5d = Number(
    Math.max(
      currentRain,
      ...(dailyRainSums.length ? dailyRainSums : [currentRain])
    ).toFixed(1)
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
