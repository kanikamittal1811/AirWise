import type { AQICategory, AQIStandard } from '../types/domain.js';

/**
 * Converts PM2.5 concentration (ug/m3) to US EPA AQI when an explicit AQI is not provided.
 */
export function pm25ToUsAqi(pm25: number | null): number | null {
  if (pm25 === null || Number.isNaN(pm25) || pm25 < 0) return null;
  const breakpoints = [
    { cLow: 0.0, cHigh: 12.0, iLow: 0, iHigh: 50 },
    { cLow: 12.1, cHigh: 35.4, iLow: 51, iHigh: 100 },
    { cLow: 35.5, cHigh: 55.4, iLow: 101, iHigh: 150 },
    { cLow: 55.5, cHigh: 150.4, iLow: 151, iHigh: 200 },
    { cLow: 150.5, cHigh: 250.4, iLow: 201, iHigh: 300 },
    { cLow: 250.5, cHigh: 350.4, iLow: 301, iHigh: 400 },
    { cLow: 350.5, cHigh: 500.4, iLow: 401, iHigh: 500 },
  ];

  const c = Math.floor(pm25 * 10) / 10;
  for (const bp of breakpoints) {
    if (c >= bp.cLow && c <= bp.cHigh) {
      return Math.round(((bp.iHigh - bp.iLow) / (bp.cHigh - bp.cLow)) * (c - bp.cLow) + bp.iLow);
    }
  }
  return 500;
}

export function mapAqiToCategory(aqi: number | null, _standard: AQIStandard = 'US'): AQICategory {
  if (aqi === null || Number.isNaN(aqi)) return 'Unknown';
  if (aqi <= 50) return 'Good';
  if (aqi <= 100) return 'Moderate';
  if (aqi <= 150) return 'Poor';
  if (aqi <= 200) return 'Very Poor';
  return 'Severe';
}

export function getAqiInterpretation(category: AQICategory, dominantPollutant: string | null): string {
  const pollutantNote = dominantPollutant ? ` Dominant pollutant is ${dominantPollutant}.` : '';
  switch (category) {
    case 'Good':
      return `Air quality is good. Conditions are favorable for normal outdoor activities.${pollutantNote}`;
    case 'Moderate':
      return `Air quality is moderate. Most people can continue outdoor activities, though sensitive individuals should monitor symptoms.${pollutantNote}`;
    case 'Poor':
      return `Air quality is poor. Consider shortening prolonged outdoor exertion and choosing lower-intensity activities.${pollutantNote}`;
    case 'Very Poor':
      return `Air quality is very poor. Consider moving strenuous exercise indoors and reducing prolonged outdoor exposure.${pollutantNote}`;
    case 'Severe':
      return `Air quality is severe. Avoid strenuous outdoor activity, keep windows closed if outdoor air is worse than indoor air, and minimize exposure.${pollutantNote}`;
    default:
      return 'Current air-quality data is unavailable. Check back shortly or select another nearby location.';
  }
}

export function determineDominantPollutant(pollutants: {
  pm25: number | null;
  pm10: number | null;
  ozone: number | null;
  no2: number | null;
}): string | null {
  const ratios: Array<{ name: string; ratio: number }> = [];
  if (pollutants.pm25 !== null) ratios.push({ name: 'PM2.5', ratio: pollutants.pm25 / 35.4 });
  if (pollutants.pm10 !== null) ratios.push({ name: 'PM10', ratio: pollutants.pm10 / 154 });
  if (pollutants.ozone !== null) ratios.push({ name: 'O3', ratio: pollutants.ozone / 140 });
  if (pollutants.no2 !== null) ratios.push({ name: 'NO2', ratio: pollutants.no2 / 100 });

  if (ratios.length === 0) return null;
  ratios.sort((a, b) => b.ratio - a.ratio);
  return ratios[0].name;
}

export function isDataStale(measuredAt: number, maxAgeMs = 3 * 60 * 60 * 1000): boolean {
  return Date.now() - measuredAt > maxAgeMs;
}
