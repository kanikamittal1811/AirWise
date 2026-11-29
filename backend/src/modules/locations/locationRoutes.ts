import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthenticatedRequest } from '../../middleware/auth.js';
import { searchLocations } from '../../providers/geocoding/geocodingProvider.js';
import { dbGet, dbPush, dbRemove, dbSet, dbUpdate } from '../../services/firebase/database.js';
import type { SavedLocation } from '../../types/domain.js';
import { AppError } from '../../utils/errors.js';
import { assertSafeId } from '../../utils/validation.js';

export const locationRouter = Router();

locationRouter.get('/search', requireAuth, async (req, res, next) => {
  try {
    const q = String(req.query.q ?? '');
    if (q.trim().length < 2) {
      res.json({ results: [] });
      return;
    }
    const results = await searchLocations(q);
    res.json({ results });
  } catch (err) {
    next(err);
  }
});

locationRouter.get('/', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const raw = (await dbGet<Record<string, SavedLocation>>(`users/${uid}/locations`)) ?? {};
    const locations = Object.values(raw).sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
    res.json({ locations });
  } catch (err) {
    next(err);
  }
});

const createLocationSchema = z.object({
  name: z.string().min(1).max(120),
  city: z.string().min(1).max(100),
  country: z.string().min(1).max(100),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  isDefault: z.boolean().optional(),
});

locationRouter.post('/', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const body = createLocationSchema.parse(req.body);
    const existing = (await dbGet<Record<string, SavedLocation>>(`users/${uid}/locations`)) ?? {};
    const shouldBeDefault = body.isDefault ?? Object.keys(existing).length === 0;

    if (shouldBeDefault) {
      for (const loc of Object.values(existing)) {
        if (loc.isDefault) {
          await dbUpdate(`users/${uid}/locations/${loc.id}`, { isDefault: false });
        }
      }
    }

    const newLoc: Omit<SavedLocation, 'id'> = {
      name: body.name,
      city: body.city,
      country: body.country,
      latitude: body.latitude,
      longitude: body.longitude,
      isDefault: shouldBeDefault,
      createdAt: Date.now(),
    };

    const id = await dbPush(`users/${uid}/locations`, newLoc);
    const saved: SavedLocation = { ...newLoc, id };

    if (shouldBeDefault) {
      await dbUpdate(`users/${uid}/preferences`, { defaultLocationId: id });
    }

    res.status(201).json({ location: saved });
  } catch (err) {
    next(err);
  }
});

locationRouter.patch('/:id', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const id = assertSafeId(String(req.params.id), 'locationId');
    const existing = await dbGet<SavedLocation>(`users/${uid}/locations/${id}`);
    if (!existing) {
      throw new AppError(404, 'LOCATION_NOT_FOUND', 'The requested location could not be found.');
    }
    const body = createLocationSchema.partial().parse(req.body);
    const updated: SavedLocation = { ...existing, ...body };
    await dbSet(`users/${uid}/locations/${id}`, updated);
    res.json({ location: updated });
  } catch (err) {
    next(err);
  }
});

locationRouter.delete('/:id', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const id = assertSafeId(String(req.params.id), 'locationId');
    const existing = await dbGet<SavedLocation>(`users/${uid}/locations/${id}`);
    if (!existing) {
      throw new AppError(404, 'LOCATION_NOT_FOUND', 'The requested location could not be found.');
    }
    await dbRemove(`users/${uid}/locations/${id}`);
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

locationRouter.post('/:id/default', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const id = assertSafeId(String(req.params.id), 'locationId');
    const all = (await dbGet<Record<string, SavedLocation>>(`users/${uid}/locations`)) ?? {};
    if (!all[id]) {
      throw new AppError(404, 'LOCATION_NOT_FOUND', 'The requested location could not be found.');
    }
    for (const loc of Object.values(all)) {
      await dbUpdate(`users/${uid}/locations/${loc.id}`, { isDefault: loc.id === id });
    }
    await dbUpdate(`users/${uid}/preferences`, { defaultLocationId: id });
    res.json({ defaultLocationId: id });
  } catch (err) {
    next(err);
  }
});
