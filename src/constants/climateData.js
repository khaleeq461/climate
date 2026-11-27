export const PAKISTAN_CITIES = [
  {
    name: "Swabi/Topi",
    lat: 34.12,
    lon: 72.47,
    region: "Khyber Pakhtunkhwa",
  },
  {
    name: "Lahore",
    lat: 31.52,
    lon: 74.35,
    region: "Punjab",
  },
  {
    name: "Multan",
    lat: 30.16,
    lon: 71.52,
    region: "South Punjab",
  },
  {
    name: "Sukkur",
    lat: 27.71,
    lon: 68.85,
    region: "Sindh",
  },
  {
    name: "Karachi",
    lat: 24.86,
    lon: 67.01,
    region: "Sindh Coast",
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
