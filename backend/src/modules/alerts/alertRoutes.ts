import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthenticatedRequest } from '../../middleware/auth.js';
import { dbGet, dbPush, dbQueryLast, dbRemove, dbSet, dbUpdate } from '../../services/firebase/database.js';
import type { AlertRule, UserNotification } from '../../types/domain.js';
import { AppError } from '../../utils/errors.js';
import { assertSafeId, safeIdSchema } from '../../utils/validation.js';

export const alertRouter = Router();

const alertSchema = z.object({
  name: z.string().min(1).max(100),
  locationId: safeIdSchema.nullable().optional(),
  aqiThreshold: z.number().min(10).max(500).nullable().optional(),
  pm25Threshold: z.number().min(5).max(500).nullable().optional(),
  forecastSpikeAlert: z.boolean().default(true),
  preferredWindowAlert: z.boolean().default(false),
  channels: z
    .object({
      inApp: z.boolean().default(true),
      browser: z.boolean().default(false),
      email: z.boolean().default(false),
    })
    .default({ inApp: true, browser: false, email: false }),
  enabled: z.boolean().default(true),
});

alertRouter.get('/', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const raw = (await dbGet<Record<string, AlertRule>>(`users/${uid}/alerts`)) ?? {};
    res.json({ alerts: Object.values(raw).sort((a, b) => b.createdAt - a.createdAt) });
  } catch (err) {
    next(err);
  }
});

alertRouter.post('/', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const body = alertSchema.parse(req.body);
    const record: Omit<AlertRule, 'id'> = {
      name: body.name,
      locationId: body.locationId ?? null,
      aqiThreshold: body.aqiThreshold ?? null,
      pm25Threshold: body.pm25Threshold ?? null,
      forecastSpikeAlert: body.forecastSpikeAlert,
      preferredWindowAlert: body.preferredWindowAlert,
      channels: body.channels,
      enabled: body.enabled,
      createdAt: Date.now(),
    };
    const id = await dbPush(`users/${uid}/alerts`, record);
    res.status(201).json({ alert: { ...record, id } });
  } catch (err) {
    next(err);
  }
});

alertRouter.patch('/:id', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const id = assertSafeId(String(req.params.id), 'alertId');
    const existing = await dbGet<AlertRule>(`users/${uid}/alerts/${id}`);
    if (!existing) throw new AppError(404, 'ALERT_NOT_FOUND', 'Alert rule not found.');
    const body = alertSchema.partial().parse(req.body);
    const updated: AlertRule = {
      ...existing,
      ...body,
      channels: { ...existing.channels, ...(body.channels ?? {}) },
    };
    await dbSet(`users/${uid}/alerts/${id}`, updated);
    res.json({ alert: updated });
  } catch (err) {
    next(err);
  }
});

alertRouter.delete('/:id', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const id = assertSafeId(String(req.params.id), 'alertId');
    await dbRemove(`users/${uid}/alerts/${id}`);
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

alertRouter.get('/notifications', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const notifications = await dbQueryLast<UserNotification>(
      `users/${uid}/notifications`,
      'createdAt',
      25
    );
    res.json({ notifications });
  } catch (err) {
    next(err);
  }
});

alertRouter.patch('/notifications/:id/read', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const id = assertSafeId(String(req.params.id), 'notificationId');
    await dbUpdate(`users/${uid}/notifications/${id}`, { read: true });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
