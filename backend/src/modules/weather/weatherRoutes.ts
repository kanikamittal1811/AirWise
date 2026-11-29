import { Router } from 'express';
import { requireAuth, type AuthenticatedRequest } from '../../middleware/auth.js';
import { fetchCurrentAndForecastWeather } from '../../providers/weather/weatherProvider.js';
import { dbGet, dbSet } from '../../services/firebase/database.js';
import type { NormalizedWeather, WeatherForecastPoint } from '../../types/domain.js';
import { resolveRequestLocationParams as resolveCoords } from '../../utils/locationResolver.js';

export const weatherRouter = Router();

const WEATHER_TTL_MS = 15 * 60 * 1000;

export async function getOrRefreshWeather(
  cacheKey: string,
  latitude: number,
  longitude: number
): Promise<{ current: NormalizedWeather; forecast: WeatherForecastPoint[] }> {
  const cached = await dbGet<NormalizedWeather & { cachedAt?: number }>(
    `weather/locations/${cacheKey}/current`
  );
  const cachedForecast = await dbGet<WeatherForecastPoint[]>(
    `weather/locations/${cacheKey}/forecast`
  );

  if (cached && cachedForecast && cached.cachedAt && Date.now() - cached.cachedAt < WEATHER_TTL_MS) {
    return { current: cached, forecast: cachedForecast };
  }

  try {
    const fresh = await fetchCurrentAndForecastWeather(latitude, longitude);
    await dbSet(`weather/locations/${cacheKey}/current`, { ...fresh.current, cachedAt: Date.now() });
    await dbSet(`weather/locations/${cacheKey}/forecast`, fresh.forecast);
    return fresh;
  } catch (err) {
    if (cached && cachedForecast) {
      return { current: { ...cached, isStale: true }, forecast: cachedForecast };
    }
    throw err;
  }
}

weatherRouter.get('/current', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const { cacheKey, latitude, longitude } = await resolveCoords(req);
    const { current } = await getOrRefreshWeather(cacheKey, latitude, longitude);
    res.json({ current });
  } catch (err) {
    next(err);
  }
});

weatherRouter.get('/forecast', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const { cacheKey, latitude, longitude } = await resolveCoords(req);
    const { forecast } = await getOrRefreshWeather(cacheKey, latitude, longitude);
    res.json({ forecast });
  } catch (err) {
    next(err);
  }
});
