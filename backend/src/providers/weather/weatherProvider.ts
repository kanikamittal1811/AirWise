import { z } from 'zod';
import type { NormalizedWeather, WeatherForecastPoint } from '../../types/domain.js';
import { isDataStale } from '../../utils/aqi.js';

const openMeteoWeatherSchema = z.object({
  current: z
    .object({
      time: z.string().optional(),
      temperature_2m: z.number().nullable().optional(),
      relative_humidity_2m: z.number().nullable().optional(),
      wind_speed_10m: z.number().nullable().optional(),
      wind_direction_10m: z.number().nullable().optional(),
      weather_code: z.number().nullable().optional(),
    })
    .optional(),
  hourly: z
    .object({
      time: z.array(z.string()).optional(),
      temperature_2m: z.array(z.number().nullable()).optional(),
      relative_humidity_2m: z.array(z.number().nullable()).optional(),
      wind_speed_10m: z.array(z.number().nullable()).optional(),
      wind_direction_10m: z.array(z.number().nullable()).optional(),
      weather_code: z.array(z.number().nullable()).optional(),
    })
    .optional(),
});

interface OpenMeteoWeatherResponse {
  current?: {
    time?: string;
    temperature_2m?: number | null;
    relative_humidity_2m?: number | null;
    wind_speed_10m?: number | null;
    wind_direction_10m?: number | null;
    weather_code?: number | null;
  };
  hourly?: {
    time?: string[];
    temperature_2m?: Array<number | null>;
    relative_humidity_2m?: Array<number | null>;
    wind_speed_10m?: Array<number | null>;
    wind_direction_10m?: Array<number | null>;
    weather_code?: Array<number | null>;
  };
}

function mapWmoCodeToCondition(code: number | null | undefined): string {
  if (code === null || code === undefined) return 'Unknown';
  if (code === 0) return 'Clear sky';
  if (code <= 3) return 'Partly cloudy';
  if (code === 45 || code === 48) return 'Foggy';
  if (code >= 51 && code <= 67) return 'Rain';
  if (code >= 71 && code <= 77) return 'Snow';
  if (code >= 80 && code <= 82) return 'Rain showers';
  if (code >= 95) return 'Thunderstorm';
  return 'Cloudy';
}

export async function fetchCurrentAndForecastWeather(
  latitude: number,
  longitude: number
): Promise<{
  current: NormalizedWeather;
  forecast: WeatherForecastPoint[];
}> {
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.searchParams.set('latitude', String(latitude));
  url.searchParams.set('longitude', String(longitude));
  url.searchParams.set(
    'current',
    'temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,wind_direction_10m'
  );
  url.searchParams.set(
    'hourly',
    'temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,wind_direction_10m'
  );
  url.searchParams.set('forecast_days', '3');
  url.searchParams.set('timezone', 'auto');

  const response = await fetch(url.toString(), {
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    throw new Error(`Open-Meteo Weather API returned ${response.status}`);
  }

  const parsed = openMeteoWeatherSchema.safeParse(await response.json());
  if (!parsed.success) {
    throw new Error('Open-Meteo Weather API returned an unexpected payload shape.');
  }
  const data = parsed.data;
  const cur = data.current ?? {};
  const measuredAt = cur.time ? Date.parse(cur.time) || Date.now() : Date.now();

  const current: NormalizedWeather = {
    latitude,
    longitude,
    temperatureC: typeof cur.temperature_2m === 'number' ? cur.temperature_2m : null,
    humidity: typeof cur.relative_humidity_2m === 'number' ? cur.relative_humidity_2m : null,
    windSpeedKmh: typeof cur.wind_speed_10m === 'number' ? cur.wind_speed_10m : null,
    windDirectionDeg: typeof cur.wind_direction_10m === 'number' ? cur.wind_direction_10m : null,
    condition: mapWmoCodeToCondition(cur.weather_code),
    measuredAt,
    provider: 'Open-Meteo Weather',
    isStale: isDataStale(measuredAt),
  };

  const times = data.hourly?.time ?? [];
  const forecast: WeatherForecastPoint[] = times.slice(0, 48).map((iso, idx) => ({
    timestamp: Date.parse(iso) || Date.now() + idx * 3600 * 1000,
    temperatureC: data.hourly?.temperature_2m?.[idx] ?? null,
    humidity: data.hourly?.relative_humidity_2m?.[idx] ?? null,
    windSpeedKmh: data.hourly?.wind_speed_10m?.[idx] ?? null,
    windDirectionDeg: data.hourly?.wind_direction_10m?.[idx] ?? null,
    condition: mapWmoCodeToCondition(data.hourly?.weather_code?.[idx]),
  }));

  return { current, forecast };
}
