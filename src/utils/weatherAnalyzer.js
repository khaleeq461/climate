function toUtcIso(timeStr) {
  if (!timeStr || typeof timeStr !== "string") {
    return new Date().toISOString();
  }
  if (/[Zz]|[+-]\d{2}:?\d{2}$/.test(timeStr)) return timeStr;
  return timeStr.length === 16 ? `${timeStr}:00Z` : `${timeStr}Z`;
}

export async function fetchCityForecast(city, fetchFn = fetch) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);
  try {
    const url = new URL("https://api.open-meteo.com/v1/forecast");
    url.searchParams.set("latitude", String(city.lat));
    url.searchParams.set("longitude", String(city.lon));
    url.searchParams.set(
      "current",
      "temperature_2m,relative_humidity_2m,precipitation,rain,wind_speed_10m,apparent_temperature,surface_pressure"
    );
    url.searchParams.set("hourly", "temperature_2m,precipitation");
    url.searchParams.set("daily", "temperature_2m_max,precipitation_sum");
    url.searchParams.set("past_days", "3");
    url.searchParams.set("forecast_days", "5");
    url.searchParams.set("timezone", "GMT");

    const res = await fetchFn(url.toString(), { signal: controller.signal });
    if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);
    const data = await res.json();
    const current = data?.current;
    const dailyRaw = data?.daily;
    const hourlyRaw = data?.hourly;

    const observedAtIso = toUtcIso(current?.time);
    const observedAtUnix = Math.floor(Date.parse(observedAtIso) / 1000);
    const todayDate = observedAtIso.slice(0, 10);

    const dailyTimes = Array.isArray(dailyRaw?.time) ? dailyRaw.time : [];
    const dailyTemps = Array.isArray(dailyRaw?.temperature_2m_max)
      ? dailyRaw.temperature_2m_max
      : [];
    const dailyRains = Array.isArray(dailyRaw?.precipitation_sum)
      ? dailyRaw.precipitation_sum
      : [];

    const allDays = dailyTimes.map((dateStr, idx) => ({
      date: dateStr,
      maxTemp: typeof dailyTemps[idx] === "number" ? dailyTemps[idx] : null,
      rainSum: typeof dailyRains[idx] === "number" ? dailyRains[idx] : null,
      kind: dateStr < todayDate ? "observed" : "forecast",
    }));

    const historical = allDays.filter((d) => d.kind === "observed");
    const forecast = allDays.filter((d) => d.kind === "forecast");

    const hourlyTimes = Array.isArray(hourlyRaw?.time) ? hourlyRaw.time : [];
    const hourlyTemps = Array.isArray(hourlyRaw?.temperature_2m)
      ? hourlyRaw.temperature_2m
      : [];
    const hourlyRains = Array.isArray(hourlyRaw?.precipitation)
      ? hourlyRaw.precipitation
      : [];

    const observedHours = [];
    for (let i = 0; i < hourlyTimes.length; i += 1) {
      const hIso = toUtcIso(hourlyTimes[i]);
      const hUnix = Date.parse(hIso);
      const obsUnix = Date.parse(observedAtIso);
      if (Number.isFinite(hUnix) && Number.isFinite(obsUnix) && hUnix <= obsUnix) {
        observedHours.push({
          timeIso: hIso,
          temperature: typeof hourlyTemps[i] === "number" ? hourlyTemps[i] : null,
          precipitation: typeof hourlyRains[i] === "number" ? hourlyRains[i] : null,
          kind: "observed",
        });
      }
    }

    const precip24Hours = observedHours.slice(-24);
    const precipitation24h =
      precip24Hours.length > 0
        ? Number(
            precip24Hours
              .reduce((sum, h) => sum + (Number(h.precipitation) || 0), 0)
              .toFixed(1)
          )
        : typeof current?.precipitation === "number"
          ? current.precipitation
          : null;

    return {
      name: city.name,
      lat: typeof data?.latitude === "number" ? data.latitude : city.lat,
      lon: typeof data?.longitude === "number" ? data.longitude : city.lon,
      elevation:
        typeof data?.elevation === "number" ? `${Math.round(data.elevation)}m` : city.elevation,
      temperature:
        typeof current?.temperature_2m === "number" ? current.temperature_2m : null,
      apparentTemperature:
        typeof current?.apparent_temperature === "number"
          ? current.apparent_temperature
          : null,
      humidity:
        typeof current?.relative_humidity_2m === "number"
          ? current.relative_humidity_2m
          : null,
      precipitation:
        typeof current?.precipitation === "number" ? current.precipitation : null,
      precipitation24h,
      rain: typeof current?.rain === "number" ? current.rain : null,
      windSpeed:
        typeof current?.wind_speed_10m === "number" ? current.wind_speed_10m : null,
      pressure:
        typeof current?.surface_pressure === "number" ? current.surface_pressure : null,
      observedAtIso,
      observedAtUnix: Number.isFinite(observedAtUnix) ? observedAtUnix : null,
      timezone: data?.timezone_abbreviation || data?.timezone || "UTC",
      sourceAttribution: "Open-Meteo Weather API (ECMWF / GFS Verified Telemetry)",
      historical,
      historicalHourly: observedHours.slice(-8),
      daily: forecast.length > 0 ? forecast : allDays,
      dataBoundary: {
        observedNote:
          "Current & past timestamps represent measured environmental observations eligible for oracle verification.",
        forecastNote:
          "5-day projections represent predictive weather models only and never trigger claim payouts.",
      },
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
      "Detected Site";
    const cleanBase = String(baseCity).replace(/\s*\(GPS\)\s*/gi, "").trim();
    const name = `${cleanBase} (${roundedLat}, ${roundedLon})`;
    const regionParts = [data?.principalSubdivision, data?.countryName].filter(
      Boolean
    );

    return {
      name,
      lat: roundedLat,
      lon: roundedLon,
      region: regionParts.join(", ") || "Live GPS Coordinates",
      riskTag: "Live GPS Telemetry",
      elevation: "GPS",
      isUserLocation: true,
    };
  } catch {
    return {
      name: fallbackName,
      lat: roundedLat,
      lon: roundedLon,
      region: "Live GPS Coordinates",
      riskTag: "Live GPS Telemetry",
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
      observedTemp: null,
      observedRain: null,
      observedHeatPct: 0,
      observedRainPct: 0,
      heatPct: 0,
      rainPct: 0,
      advisory: `Awaiting live Open-Meteo telemetry for ${city?.name || "city"}.`,
      suggestedThreshold: 40,
      suggestedHazard: "Extreme Heat (°C)",
      methodology: {
        formula: "min(100, max(Heat %, Rain %) + HumidityBonus)",
        heatWeightPct: 0,
        rainWeightPct: 0,
        humidityBonus: 0,
        windSpeed: null,
        triggerTargets: { heatFloor: 35, heatTail: 40, rainFloor: 30, rainTail: 50 },
        note: "Forecast data informs risk planning; only observed measurements settle oracle claims.",
      },
    };
  }

  const currentTemp =
    typeof weather.temperature === "number" ? weather.temperature : 0;
  const currentRain =
    typeof weather.precipitation24h === "number"
      ? weather.precipitation24h
      : typeof weather.precipitation === "number"
        ? weather.precipitation
        : 0;
  const humidity =
    typeof weather.humidity === "number" ? weather.humidity : 0;
  const windSpeed =
    typeof weather.windSpeed === "number" ? weather.windSpeed : null;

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

  const observedHeatPct = Math.min(100, Math.max(0, Math.round((currentTemp / 40) * 100)));
  const observedRainPct = Math.min(100, Math.max(0, Math.round((currentRain / 50) * 100)));

  const heatPct = Math.min(100, Math.max(0, Math.round((peakTemp5d / 40) * 100)));
  const rainPct = Math.min(100, Math.max(0, Math.round((peakRain5d / 50) * 100)));

  const humidityBonus = peakTemp5d >= 32 && humidity >= 65 ? 8 : 0;
  const rawScore = Math.max(heatPct, rainPct) + humidityBonus;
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
    advisory = `Critical rainfall threshold alert (${peakRain5d} mm projected peak) in ${city?.name}. Heavy Rainfall parametric trigger (≥ 50 mm) is threatened.`;
  } else if (peakTemp5d >= 40 || currentTemp >= 40) {
    advisory = `Extreme heat alert (${peakTemp5d}°C projected peak) in ${city?.name}. Extreme Heat cover (≥ 40°C) is strongly advised.`;
  } else if (rainDominant && peakRain5d >= 15) {
    advisory = `Incoming rainfall forecast (${totalRain5d} mm cumulative 5-day rain). Watch monsoon trigger levels for ${city?.name}.`;
  } else if (peakTemp5d >= 32) {
    advisory = `Warm conditions peaking at ${peakTemp5d}°C over the 5-day forecast (${heatPct}% of 40°C tail trigger). Preventive heat coverage available.`;
  } else {
    advisory = `Stable observed conditions in ${city?.name} (5-day forecast peak ${peakTemp5d}°C, ${totalRain5d} mm rain). Good window to lock preventive cover.`;
  }

  return {
    riskScore,
    riskLevel,
    dominantHazard: suggestedHazard,
    peakTemp5d,
    peakRain5d,
    totalRain5d,
    observedTemp: currentTemp,
    observedRain: currentRain,
    observedHeatPct,
    observedRainPct,
    heatPct,
    rainPct,
    advisory,
    suggestedThreshold,
    suggestedHazard,
    methodology: {
      formula: "min(100, max(Heat %, Rain %) + HumidityBonus)",
      heatWeightPct: heatPct,
      rainWeightPct: rainPct,
      humidityBonus,
      windSpeed,
      triggerTargets: { heatFloor: 35, heatTail: 40, rainFloor: 30, rainTail: 50 },
      note: "Forecast peaks shape risk index (0–100); only verified UTC observations unlock payouts.",
    },
  };
}
