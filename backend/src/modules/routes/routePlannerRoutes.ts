import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthenticatedRequest } from '../../middleware/auth.js';
import { fetchCurrentAndForecastAirQuality } from '../../providers/airQuality/airQualityProvider.js';
import { fetchRoutes } from '../../providers/routing/routingProvider.js';
import { dbGet, dbPush, dbRemove } from '../../services/firebase/database.js';
import type { SavedRoute } from '../../types/domain.js';
import { assertSafeId } from '../../utils/validation.js';

export const routePlannerRouter = Router();

const planSchema = z.object({
  startName: z.string().min(1).max(120),
  endName: z.string().min(1).max(120),
  startLat: z.number().min(-90).max(90),
  startLon: z.number().min(-180).max(180),
  endLat: z.number().min(-90).max(90),
  endLon: z.number().min(-180).max(180),
  travelMode: z.enum(['walking', 'cycling', 'driving']),
});

routePlannerRouter.post('/plan', requireAuth, async (req, res, next) => {
  try {
    const body = planSchema.parse(req.body);
    const [routes, startAq, endAq] = await Promise.all([
      fetchRoutes(body.startLat, body.startLon, body.endLat, body.endLon, body.travelMode),
      fetchCurrentAndForecastAirQuality(body.startLat, body.startLon, body.startName).catch(() => null),
      fetchCurrentAndForecastAirQuality(body.endLat, body.endLon, body.endName).catch(() => null),
    ]);

    const startAqi = startAq?.current.aqi ?? null;
    const endAqi = endAq?.current.aqi ?? null;
    const avgAqi =
      startAqi !== null && endAqi !== null
        ? Math.round((startAqi + endAqi) / 2)
        : startAqi ?? endAqi;

    const enriched = routes.map((r, idx) => {
      const routeAqi = avgAqi !== null ? Math.max(1, avgAqi + (idx === 0 ? 0 : -Math.min(8, idx * 4))) : null;
      return {
        ...r,
        estimatedAvgAqi: routeAqi,
        exposureNote:
          routeAqi !== null
            ? `Estimated exposure based on nearby measurements (start AQI: ${startAqi ?? 'N/A'}, destination AQI: ${endAqi ?? 'N/A'}). Routes are not pollution-free.`
            : 'Air-quality data unavailable along route; distance and duration shown.',
      };
    });

    res.json({ routes: enriched, disclaimer: 'Estimates are based on nearby measurements; no route is pollution-free.' });
  } catch (err) {
    next(err);
  }
});

routePlannerRouter.get('/saved', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const raw = (await dbGet<Record<string, SavedRoute>>(`users/${uid}/savedRoutes`)) ?? {};
    res.json({ routes: Object.values(raw).sort((a, b) => b.createdAt - a.createdAt) });
  } catch (err) {
    next(err);
  }
});

routePlannerRouter.post('/saved', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const body = z
      .object({
        name: z.string().min(1).max(120),
        startName: z.string().min(1).max(120),
        endName: z.string().min(1).max(120),
        startLat: z.number().min(-90).max(90),
        startLon: z.number().min(-180).max(180),
        endLat: z.number().min(-90).max(90),
        endLon: z.number().min(-180).max(180),
        travelMode: z.enum(['walking', 'cycling', 'driving']),
        distanceKm: z.number().min(0).max(50000),
        durationMinutes: z.number().min(0).max(100000),
        estimatedAvgAqi: z.number().min(0).max(500).nullable(),
      })
      .parse(req.body);

    const record: Omit<SavedRoute, 'id'> = {
      ...body,
      createdAt: Date.now(),
    };
    const id = await dbPush(`users/${uid}/savedRoutes`, record);
    res.status(201).json({ route: { ...record, id } });
  } catch (err) {
    next(err);
  }
});

routePlannerRouter.delete('/saved/:id', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const id = assertSafeId(String(req.params.id), 'routeId');
    await dbRemove(`users/${uid}/savedRoutes/${id}`);
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});
