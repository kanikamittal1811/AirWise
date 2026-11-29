import { Router } from 'express';
import { requireAuth, type AuthenticatedRequest } from '../../middleware/auth.js';
import {
  fetchCurrentAndForecastAirQuality,
  fetchNearbyStations,
} from '../../providers/airQuality/airQualityProvider.js';
import { dbGet, dbPush, dbQueryLast, dbSet } from '../../services/firebase/database.js';
import type {
  AirQualityForecastPoint,
  AQIStandard,
  NormalizedAirQuality,
} from '../../types/domain.js';
import { getAqiInterpretation, isDataStale } from '../../utils/aqi.js';
import { resolveRequestLocationParams as resolveLocationParams } from '../../utils/locationResolver.js';

export const airQualityRouter = Router();

const CACHE_TTL_MS = 15 * 60 * 1000;

export async function getOrRefreshAirQuality(
  cacheKey: string,
  latitude: number,
  longitude: number,
  name: string,
  standard: AQIStandard
): Promise<{ current: NormalizedAirQuality; forecast: AirQualityForecastPoint[] }> {
  const cachedCurrent = await dbGet<NormalizedAirQuality & { cachedAt?: number }>(
    `airQuality/locations/${cacheKey}/current`
  );
  const cachedForecast = await dbGet<AirQualityForecastPoint[]>(
    `airQuality/locations/${cacheKey}/forecast`
  );

  if (
    cachedCurrent &&
    cachedForecast &&
    cachedCurrent.aqiStandard === standard &&
    cachedCurrent.cachedAt &&
    Date.now() - cachedCurrent.cachedAt < CACHE_TTL_MS
  ) {
    return {
      current: {
        ...cachedCurrent,
        dataQualityStatus:
          cachedCurrent.aqi === null
            ? 'unavailable'
            : isDataStale(cachedCurrent.measuredAt)
              ? 'stale'
              : 'live',
      },
      forecast: cachedForecast,
    };
  }

  try {
    const fresh = await fetchCurrentAndForecastAirQuality(latitude, longitude, name, standard);
    await dbSet(`airQuality/locations/${cacheKey}/current`, {
      ...fresh.current,
      cachedAt: Date.now(),
    });
    await dbSet(`airQuality/locations/${cacheKey}/forecast`, fresh.forecast);
    await dbPush(`airQuality/locations/${cacheKey}/history`, {
      aqi: fresh.current.aqi,
      pm25: fresh.current.pm25,
      pm10: fresh.current.pm10,
      measuredAt: fresh.current.measuredAt,
      provider: fresh.current.provider,
    });
    return fresh;
  } catch (err) {
    if (cachedCurrent && cachedForecast) {
      return {
        current: { ...cachedCurrent, dataQualityStatus: 'stale' },
        forecast: cachedForecast,
      };
    }
    throw err;
  }
}

airQualityRouter.get('/current', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const { cacheKey, name, latitude, longitude, standard } = await resolveLocationParams(req);
    const { current } = await getOrRefreshAirQuality(cacheKey, latitude, longitude, name, standard);
    res.json({
      current,
      interpretation: getAqiInterpretation(current.category, current.dominantPollutant),
    });
  } catch (err) {
    next(err);
  }
});

airQualityRouter.get('/forecast', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const { cacheKey, name, latitude, longitude, standard } = await resolveLocationParams(req);
    const { forecast } = await getOrRefreshAirQuality(cacheKey, latitude, longitude, name, standard);
    res.json({ forecast });
  } catch (err) {
    next(err);
  }
});

airQualityRouter.get('/history', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const { cacheKey } = await resolveLocationParams(req);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 30)));
    const history = await dbQueryLast<{
      aqi: number | null;
      pm25: number | null;
      pm10: number | null;
      measuredAt: number;
      provider: string;
    }>(`airQuality/locations/${cacheKey}/history`, 'measuredAt', limit);
    res.json({ history: history.reverse() });
  } catch (err) {
    next(err);
  }
});

airQualityRouter.get('/stations', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const { latitude, longitude } = await resolveLocationParams(req);
    const stations = await fetchNearbyStations(latitude, longitude);
    res.json({ stations });
  } catch (err) {
    next(err);
  }
});

airQualityRouter.get('/nearby', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const { cacheKey, name, latitude, longitude, standard } = await resolveLocationParams(req);
    const [{ current }, stations] = await Promise.all([
      getOrRefreshAirQuality(cacheKey, latitude, longitude, name, standard),
      fetchNearbyStations(latitude, longitude),
    ]);
    res.json({ current, stations });
  } catch (err) {
    next(err);
  }
});
