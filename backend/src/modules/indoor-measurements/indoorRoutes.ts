import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthenticatedRequest } from '../../middleware/auth.js';
import { dbGet, dbPush, dbRemove, dbSet } from '../../services/firebase/database.js';
import type { IndoorMeasurement, PurifierRecord } from '../../types/domain.js';
import { AppError } from '../../utils/errors.js';
import { assertSafeId } from '../../utils/validation.js';

export const indoorRouter = Router();

const measurementSchema = z.object({
  room: z.string().min(1).max(80),
  pm25: z.number().min(0).max(1000).nullable().optional(),
  pm10: z.number().min(0).max(2000).nullable().optional(),
  aqi: z.number().min(0).max(500).nullable().optional(),
  temperatureC: z.number().min(-40).max(60).nullable().optional(),
  humidity: z.number().min(0).max(100).nullable().optional(),
  measuredAt: z.number().optional(),
  notes: z.string().max(300).optional(),
});

indoorRouter.get('/', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const raw = (await dbGet<Record<string, IndoorMeasurement>>(`users/${uid}/indoorMeasurements`)) ?? {};
    const measurements = Object.values(raw).sort((a, b) => b.measuredAt - a.measuredAt);
    res.json({ measurements });
  } catch (err) {
    next(err);
  }
});

indoorRouter.post('/', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const body = measurementSchema.parse(req.body);
    const record: Omit<IndoorMeasurement, 'id'> = {
      room: body.room,
      pm25: body.pm25 ?? null,
      pm10: body.pm10 ?? null,
      aqi: body.aqi ?? null,
      temperatureC: body.temperatureC ?? null,
      humidity: body.humidity ?? null,
      measuredAt: body.measuredAt ?? Date.now(),
      notes: body.notes,
    };
    const id = await dbPush(`users/${uid}/indoorMeasurements`, record);
    res.status(201).json({ measurement: { ...record, id } });
  } catch (err) {
    next(err);
  }
});

indoorRouter.patch('/:id', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const id = assertSafeId(String(req.params.id), 'measurementId');
    const existing = await dbGet<IndoorMeasurement>(`users/${uid}/indoorMeasurements/${id}`);
    if (!existing) {
      throw new AppError(404, 'MEASUREMENT_NOT_FOUND', 'Indoor measurement not found.');
    }
    const body = measurementSchema.partial().parse(req.body);
    const updated: IndoorMeasurement = { ...existing, ...body };
    await dbSet(`users/${uid}/indoorMeasurements/${id}`, updated);
    res.json({ measurement: updated });
  } catch (err) {
    next(err);
  }
});

indoorRouter.delete('/:id', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const id = assertSafeId(String(req.params.id), 'measurementId');
    const existing = await dbGet<IndoorMeasurement>(`users/${uid}/indoorMeasurements/${id}`);
    if (!existing) {
      throw new AppError(404, 'MEASUREMENT_NOT_FOUND', 'Indoor measurement not found.');
    }
    await dbRemove(`users/${uid}/indoorMeasurements/${id}`);
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

// Air purifier intelligence endpoints
const purifierSchema = z.object({
  brand: z.string().min(1).max(80),
  model: z.string().min(1).max(80),
  roomSizeSqm: z.number().min(1).max(500).nullable().optional(),
  cadrM3h: z.number().min(10).max(2000).nullable().optional(),
  filterType: z.string().min(1).max(80),
  filterReplacedAt: z.number().nullable().optional(),
  estimatedIntervalDays: z.number().min(15).max(1095).default(180),
});

indoorRouter.get('/purifiers', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const raw = (await dbGet<Record<string, PurifierRecord>>(`users/${uid}/purifiers`)) ?? {};
    res.json({ purifiers: Object.values(raw) });
  } catch (err) {
    next(err);
  }
});

indoorRouter.post('/purifiers', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const body = purifierSchema.parse(req.body);
    const record: Omit<PurifierRecord, 'id'> = {
      brand: body.brand,
      model: body.model,
      roomSizeSqm: body.roomSizeSqm ?? null,
      cadrM3h: body.cadrM3h ?? null,
      filterType: body.filterType,
      filterReplacedAt: body.filterReplacedAt ?? null,
      estimatedIntervalDays: body.estimatedIntervalDays,
      maintenanceEvents: [],
    };
    const id = await dbPush(`users/${uid}/purifiers`, record);
    res.status(201).json({ purifier: { ...record, id } });
  } catch (err) {
    next(err);
  }
});

indoorRouter.post('/purifiers/:id/maintenance', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const id = assertSafeId(String(req.params.id), 'purifierId');
    const existing = await dbGet<PurifierRecord>(`users/${uid}/purifiers/${id}`);
    if (!existing) {
      throw new AppError(404, 'PURIFIER_NOT_FOUND', 'Purifier record not found.');
    }
    const { note, replacedFilter } = z
      .object({ note: z.string().min(1).max(200), replacedFilter: z.boolean().optional() })
      .parse(req.body);
    const event = { id: `maint_${Date.now()}`, date: Date.now(), note };
    const updated: PurifierRecord = {
      ...existing,
      filterReplacedAt: replacedFilter ? Date.now() : existing.filterReplacedAt,
      maintenanceEvents: [event, ...(existing.maintenanceEvents ?? [])],
    };
    await dbSet(`users/${uid}/purifiers/${id}`, updated);
    res.json({ purifier: updated });
  } catch (err) {
    next(err);
  }
});

indoorRouter.delete('/purifiers/:id', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const id = assertSafeId(String(req.params.id), 'purifierId');
    await dbRemove(`users/${uid}/purifiers/${id}`);
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});
