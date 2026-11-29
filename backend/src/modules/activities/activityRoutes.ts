import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthenticatedRequest } from '../../middleware/auth.js';
import { dbGet, dbQueryLast } from '../../services/firebase/database.js';
import {
  generateActivityRecommendations,
  generateSmartWindowAdvice,
} from '../../services/recommendationService.js';
import type { IndoorMeasurement, UserPreferences } from '../../types/domain.js';
import { resolveUserLocation } from '../../utils/locationResolver.js';
import { safeIdSchema } from '../../utils/validation.js';
import { getOrRefreshAirQuality } from '../air-quality/airQualityRoutes.js';
import { getOrRefreshWeather } from '../weather/weatherRoutes.js';

export const activityRouter = Router();

activityRouter.get('/recommendations', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const locationId = req.query.locationId ? String(req.query.locationId) : undefined;
    const loc = await resolveUserLocation(uid, locationId);
    const prefs = await dbGet<UserPreferences>(`users/${uid}/preferences`);
    const standard = prefs?.preferredAQIStandard ?? 'US';

    const { current, forecast } = await getOrRefreshAirQuality(
      loc.id,
      loc.latitude,
      loc.longitude,
      loc.name,
      standard
    );

    const recommendations = generateActivityRecommendations(current, forecast, prefs);
    res.json({ location: loc, current, recommendations });
  } catch (err) {
    next(err);
  }
});

activityRouter.post('/plan', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const body = z
      .object({
        locationId: safeIdSchema.optional(),
        activity: z.string().min(2).max(100),
        durationMinutes: z.number().min(5).max(360),
      })
      .parse(req.body);

    const loc = await resolveUserLocation(uid, body.locationId);
    const prefs = await dbGet<UserPreferences>(`users/${uid}/preferences`);
    const { current, forecast } = await getOrRefreshAirQuality(
      loc.id,
      loc.latitude,
      loc.longitude,
      loc.name,
      prefs?.preferredAQIStandard ?? 'US'
    );

    const recommendations = generateActivityRecommendations(current, forecast, prefs);
    const match = recommendations.find((r) => r.activity === body.activity) ?? recommendations[0];

    res.json({
      plan: {
        ...match,
        requestedDurationMinutes: body.durationMinutes,
        locationName: loc.name,
      },
    });
  } catch (err) {
    next(err);
  }
});

activityRouter.get('/window-advice', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const locationId = req.query.locationId ? String(req.query.locationId) : undefined;
    const loc = await resolveUserLocation(uid, locationId);
    const prefs = await dbGet<UserPreferences>(`users/${uid}/preferences`);

    const [{ current: outdoor, forecast }, { current: weather }, indoorList] = await Promise.all([
      getOrRefreshAirQuality(
        loc.id,
        loc.latitude,
        loc.longitude,
        loc.name,
        prefs?.preferredAQIStandard ?? 'US'
      ),
      getOrRefreshWeather(loc.id, loc.latitude, loc.longitude),
      dbQueryLast<IndoorMeasurement>(`users/${uid}/indoorMeasurements`, 'measuredAt', 1),
    ]);

    const advice = generateSmartWindowAdvice(outdoor, weather, indoorList[0] ?? null, forecast);
    res.json({ advice });
  } catch (err) {
    next(err);
  }
});
