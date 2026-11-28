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

export const HAZARD_TYPES = [
  {
    id: "heat",
    label: "Extreme Heat (°C)",
    unit: "°C",
    defaultThreshold: 40,
    minThreshold: 30,
    maxThreshold: 55,
    description: "Triggers when ambient temperature reaches or exceeds threshold.",
  },
  {
    id: "rain",
    label: "Heavy Rainfall (mm)",
    unit: "mm",
    defaultThreshold: 50,
    minThreshold: 10,
    maxThreshold: 300,
    description: "Triggers when precipitation reaches or exceeds threshold.",
  },
];

export const PROTECTION_PRESETS = [
  {
    id: "swabi-monsoon",
    title: "Swabi Monsoon Shield",
    city: "Swabi/Topi",
    hazardLabel: "Heavy Rainfall (mm)",
    threshold: 50,
    premium: "0.05",
  },
  {
    id: "multan-heat",
    title: "Multan Heatwave Cover",
    city: "Multan",
    hazardLabel: "Extreme Heat (°C)",
    threshold: 42,
    premium: "0.05",
  },
  {
    id: "karachi-deluge",
    title: "Karachi Storm Guard",
    city: "Karachi",
    hazardLabel: "Heavy Rainfall (mm)",
    threshold: 45,
    premium: "0.10",
  },
];
