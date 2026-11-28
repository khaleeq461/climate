export const PAKISTAN_CITIES = [
  {
    name: "Swabi/Topi",
    lat: 34.12,
    lon: 72.47,
    region: "Khyber Pakhtunkhwa",
    riskTag: "Flash Flood & Monsoon",
    elevation: "339m",
  },
  {
    name: "Lahore",
    lat: 31.52,
    lon: 74.35,
    region: "Punjab",
    riskTag: "Urban Heat & Monsoon",
    elevation: "217m",
  },
  {
    name: "Multan",
    lat: 30.16,
    lon: 71.52,
    region: "South Punjab",
    riskTag: "Agri-Belt Heatwaves",
    elevation: "122m",
  },
  {
    name: "Sukkur",
    lat: 27.71,
    lon: 68.85,
    region: "Sindh",
    riskTag: "Extreme Heat Corridor",
    elevation: "67m",
  },
  {
    name: "Karachi",
    lat: 24.86,
    lon: 67.01,
    region: "Sindh Coast",
    riskTag: "Coastal Storm & Deluge",
    elevation: "8m",
  },
];

export const ACTUARIAL_LIMITS = {
  minPremiumAvax: 0.005,
  maxPremiumAvax: 10,
  maxSinglePolicyRatio: 0.8,
  maxPoolUtilizationRatio: 0.9,
  heat: { minThreshold: 35, tailThreshold: 40 },
  rain: { minThreshold: 30, tailThreshold: 50 },
};

export function getActuarialTerms(hazardLabel, threshold, premiumAvax = 0) {
  const isRain = String(hazardLabel || "").toLowerCase().includes("rain");
  const limits = isRain ? ACTUARIAL_LIMITS.rain : ACTUARIAL_LIMITS.heat;
  const numThreshold = Number(threshold);
  const numPremium = Number(premiumAvax);
  const belowFloor =
    !Number.isFinite(numThreshold) || numThreshold < limits.minThreshold;
  const multiplier = numThreshold >= limits.tailThreshold ? 4 : 2.5;
  const payoutAvax =
    !belowFloor && Number.isFinite(numPremium) && numPremium > 0
      ? Number((numPremium * multiplier).toFixed(6))
      : 0;

  return {
    isRain,
    minThreshold: limits.minThreshold,
    tailThreshold: limits.tailThreshold,
    belowFloor,
    multiplier,
    tierLabel: multiplier === 4 ? "Tail Risk (4.0x)" : "Moderate Risk (2.5x)",
    payoutAvax,
  };
}

export const HAZARD_TYPES = [
  {
    id: "heat",
    label: "Extreme Heat (°C)",
    unit: "°C",
    defaultThreshold: 40,
    minThreshold: 35,
    tailThreshold: 40,
    maxThreshold: 55,
    description:
      "Tail tier >= 40°C pays 4.0x; moderate tier 35–39°C pays 2.5x.",
  },
  {
    id: "rain",
    label: "Heavy Rainfall (mm)",
    unit: "mm",
    defaultThreshold: 50,
    minThreshold: 30,
    tailThreshold: 50,
    maxThreshold: 300,
    description:
      "Tail tier >= 50mm pays 4.0x; moderate tier 30–49mm pays 2.5x.",
  },
];

export const PROTECTION_PRESETS = [
  {
    id: "swabi-monsoon",
    title: "Swabi Monsoon Shield",
    city: "Swabi/Topi",
    hazardLabel: "Heavy Rainfall (mm)",
    threshold: 50,
    premium: "0.01",
  },
  {
    id: "multan-heat",
    title: "Multan Heatwave Cover",
    city: "Multan",
    hazardLabel: "Extreme Heat (°C)",
    threshold: 42,
    premium: "0.01",
  },
  {
    id: "karachi-deluge",
    title: "Karachi Storm Guard",
    city: "Karachi",
    hazardLabel: "Heavy Rainfall (mm)",
    threshold: 45,
    premium: "0.01",
  },
];
