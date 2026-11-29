import { z } from 'zod';
import type {
  AirQualityForecastPoint,
  AQIStandard,
  NormalizedAirQuality,
} from '../../types/domain.js';

const openMeteoAqSchema = z.object({
  current: z
    .object({
      time: z.string().optional(),
      us_aqi: z.number().nullable().optional(),
      european_aqi: z.number().nullable().optional(),
      pm2_5: z.number().nullable().optional(),
      pm10: z.number().nullable().optional(),
      ozone: z.number().nullable().optional(),
      nitrogen_dioxide: z.number().nullable().optional(),
      sulphur_dioxide: z.number().nullable().optional(),
      carbon_monoxide: z.number().nullable().optional(),
    })
    .optional(),
  hourly: z
    .object({
      time: z.array(z.string()).optional(),
      us_aqi: z.array(z.number().nullable()).optional(),
      european_aqi: z.array(z.number().nullable()).optional(),
      pm2_5: z.array(z.number().nullable()).optional(),
      pm10: z.array(z.number().nullable()).optional(),
      ozone: z.array(z.number().nullable()).optional(),
      nitrogen_dioxide: z.array(z.number().nullable()).optional(),
    })
    .optional(),
});
import {
  determineDominantPollutant,
  isDataStale,
  mapAqiToCategory,
  pm25ToUsAqi,
} from '../../utils/aqi.js';
import { env } from '../../config/env.js';

export interface MonitoringStation {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  aqi: number | null;
  pm25: number | null;
  pm10: number | null;
  measuredAt: number;
  provider: string;
}

interface OpenMeteoAirQualityResponse {
  current?: {
    time?: string;
    us_aqi?: number | null;
    european_aqi?: number | null;
    pm2_5?: number | null;
    pm10?: number | null;
    ozone?: number | null;
    nitrogen_dioxide?: number | null;
    sulphur_dioxide?: number | null;
    carbon_monoxide?: number | null;
  };
  hourly?: {
    time?: string[];
    us_aqi?: Array<number | null>;
    european_aqi?: Array<number | null>;
    pm2_5?: Array<number | null>;
    pm10?: Array<number | null>;
    ozone?: Array<number | null>;
    nitrogen_dioxide?: Array<number | null>;
  };
}

function toNullableNumber(value: unknown): number | null {
  if (typeof value === 'number' && !Number.isNaN(value)) return Math.round(value * 10) / 10;
  return null;
}

export async function fetchCurrentAndForecastAirQuality(
  latitude: number,
  longitude: number,
  locationName: string,
  standard: AQIStandard = 'US'
): Promise<{
  current: NormalizedAirQuality;
  forecast: AirQualityForecastPoint[];
}> {
  const url = new URL('https://air-quality-api.open-meteo.com/v1/air-quality');
  url.searchParams.set('latitude', String(latitude));
  url.searchParams.set('longitude', String(longitude));
  url.searchParams.set(
    'current',
    'us_aqi,european_aqi,pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone'
  );
  url.searchParams.set('hourly', 'us_aqi,european_aqi,pm10,pm2_5,ozone,nitrogen_dioxide');
  url.searchParams.set('forecast_days', '5');
  url.searchParams.set('timezone', 'auto');

  const response = await fetch(url.toString(), {
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    throw new Error(`Open-Meteo Air Quality API returned ${response.status}`);
  }

  const rawJson = await response.json();
  const parsed = openMeteoAqSchema.safeParse(rawJson);
  if (!parsed.success) {
    throw new Error('Open-Meteo Air Quality API returned an unexpected payload shape.');
  }
  const data = parsed.data;
  const cur = data.current ?? {};
  const pm25 = toNullableNumber(cur.pm2_5);
  const pm10 = toNullableNumber(cur.pm10);
  const ozone = toNullableNumber(cur.ozone);
  const no2 = toNullableNumber(cur.nitrogen_dioxide);
  const so2 = toNullableNumber(cur.sulphur_dioxide);
  const co = toNullableNumber(cur.carbon_monoxide);

  const rawAqi =
    standard === 'EU'
      ? toNullableNumber(cur.european_aqi) ?? toNullableNumber(cur.us_aqi)
      : toNullableNumber(cur.us_aqi) ?? pm25ToUsAqi(pm25);

  const measuredAt = cur.time ? Date.parse(cur.time) || Date.now() : Date.now();
  const dominantPollutant = determineDominantPollutant({ pm25, pm10, ozone, no2 });

  const current: NormalizedAirQuality = {
    locationName,
    latitude,
    longitude,
    aqi: rawAqi !== null ? Math.round(rawAqi) : null,
    aqiStandard: standard,
    category: mapAqiToCategory(rawAqi, standard),
    pm25,
    pm10,
    ozone,
    no2,
    so2,
    co,
    dominantPollutant,
    measuredAt,
    provider: 'Open-Meteo Air Quality',
    dataQualityStatus: rawAqi === null ? 'unavailable' : isDataStale(measuredAt) ? 'stale' : 'live',
  };

  const times = data.hourly?.time ?? [];
  const forecast: AirQualityForecastPoint[] = times.slice(0, 72).map((iso, idx) => {
    const fPm25 = toNullableNumber(data.hourly?.pm2_5?.[idx]);
    const fAqi =
      standard === 'EU'
        ? toNullableNumber(data.hourly?.european_aqi?.[idx]) ?? toNullableNumber(data.hourly?.us_aqi?.[idx])
        : toNullableNumber(data.hourly?.us_aqi?.[idx]) ?? pm25ToUsAqi(fPm25);

    return {
      timestamp: Date.parse(iso) || Date.now() + idx * 3600 * 1000,
      aqi: fAqi !== null ? Math.round(fAqi) : null,
      category: mapAqiToCategory(fAqi, standard),
      pm25: fPm25,
      pm10: toNullableNumber(data.hourly?.pm10?.[idx]),
      ozone: toNullableNumber(data.hourly?.ozone?.[idx]),
      no2: toNullableNumber(data.hourly?.nitrogen_dioxide?.[idx]),
      isForecast: true,
    };
  });

  return { current, forecast };
}

export async function fetchNearbyStations(
  latitude: number,
  longitude: number
): Promise<MonitoringStation[]> {
  if (!env.OPENAQ_API_KEY) {
    // Without an OpenAQ v3 API key, we do not fabricate fake monitoring stations.
    return [];
  }

  try {
    const url = new URL('https://api.openaq.org/v3/locations');
    url.searchParams.set('coordinates', `${latitude},${longitude}`);
    url.searchParams.set('radius', '25000');
    url.searchParams.set('limit', '15');

    const res = await fetch(url.toString(), {
      headers: { 'X-API-Key': env.OPENAQ_API_KEY },
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) return [];
    const json = (await res.json()) as {
      results?: Array<{
        id: number;
        name: string;
        coordinates?: { latitude: number; longitude: number };
        datetimeLast?: { utc?: string };
      }>;
    };

    return (json.results ?? [])
      .filter((s) => s.coordinates)
      .map((s) => ({
        id: `openaq-${s.id}`,
        name: s.name || `Station ${s.id}`,
        latitude: s.coordinates!.latitude,
        longitude: s.coordinates!.longitude,
        aqi: null,
        pm25: null,
        pm10: null,
        measuredAt: s.datetimeLast?.utc ? Date.parse(s.datetimeLast.utc) : Date.now(),
        provider: 'OpenAQ',
      }));
  } catch {
    return [];
  }
}
