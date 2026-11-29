import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthenticatedRequest } from '../../middleware/auth.js';
import { dbGet, dbPush, dbRemove, dbSet } from '../../services/firebase/database.js';
import type { ExposureLog } from '../../types/domain.js';
import { AppError } from '../../utils/errors.js';
import { assertSafeId } from '../../utils/validation.js';

export const exposureRouter = Router();

const exposureSchema = z.object({
  activity: z.string().min(1).max(100),
  durationMinutes: z.number().min(1).max(1440),
  locationName: z.string().min(1).max(120),
  aqi: z.number().min(0).max(500).nullable().optional(),
  pm25: z.number().min(0).max(1000).nullable().optional(),
  environment: z.enum(['indoor', 'outdoor']),
  notes: z.string().max(400).optional(),
  loggedAt: z.number().optional(),
});

exposureRouter.get('/', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const raw = (await dbGet<Record<string, ExposureLog>>(`users/${uid}/exposureLogs`)) ?? {};
    const logs = Object.values(raw).sort((a, b) => b.loggedAt - a.loggedAt);
    res.json({ logs });
  } catch (err) {
    next(err);
  }
});

exposureRouter.post('/', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const body = exposureSchema.parse(req.body);
    const record: Omit<ExposureLog, 'id'> = {
      activity: body.activity,
      durationMinutes: body.durationMinutes,
      locationName: body.locationName,
      aqi: body.aqi ?? null,
      pm25: body.pm25 ?? null,
      environment: body.environment,
      notes: body.notes,
      loggedAt: body.loggedAt ?? Date.now(),
    };
    const id = await dbPush(`users/${uid}/exposureLogs`, record);
    res.status(201).json({ log: { ...record, id } });
  } catch (err) {
    next(err);
  }
});

exposureRouter.patch('/:id', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const id = assertSafeId(String(req.params.id), 'exposureId');
    const existing = await dbGet<ExposureLog>(`users/${uid}/exposureLogs/${id}`);
    if (!existing) throw new AppError(404, 'EXPOSURE_LOG_NOT_FOUND', 'Exposure log not found.');
    const body = exposureSchema.partial().parse(req.body);
    const updated: ExposureLog = { ...existing, ...body };
    await dbSet(`users/${uid}/exposureLogs/${id}`, updated);
    res.json({ log: updated });
  } catch (err) {
    next(err);
  }
});

exposureRouter.delete('/:id', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const id = assertSafeId(String(req.params.id), 'exposureId');
    await dbRemove(`users/${uid}/exposureLogs/${id}`);
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});
