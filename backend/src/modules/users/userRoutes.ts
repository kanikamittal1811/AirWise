import { Router } from 'express';
import { z } from 'zod';
import { getFirebaseAuth, isFirebaseReady } from '../../config/firebase.js';
import { requireAuth, type AuthenticatedRequest } from '../../middleware/auth.js';
import { dbGet, dbRemove, dbSet, dbUpdate } from '../../services/firebase/database.js';
import type { UserPreferences, UserProfile } from '../../types/domain.js';
import { safeIdSchema } from '../../utils/validation.js';

export const userRouter = Router();

const defaultPreferences: UserPreferences = {
  preferredAQIStandard: 'US',
  preferredUnits: 'metric',
  defaultLocationId: null,
  outdoorActivities: ['walking', 'running'],
  householdPreferences: {
    hasAirPurifier: false,
    hasIndoorPlants: false,
    naturalVentilationPreferred: true,
    sensitiveGroupInHousehold: false,
  },
};

userRouter.get('/me', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    let profile = await dbGet<UserProfile>(`users/${uid}/profile`);
    if (!profile) {
      profile = {
        name: req.user!.name || req.user!.email.split('@')[0] || 'AirWise User',
        email: req.user!.email,
        createdAt: Date.now(),
        onboardingCompleted: false,
      };
      await dbSet(`users/${uid}/profile`, profile);
    }
    const preferences = (await dbGet<UserPreferences>(`users/${uid}/preferences`)) ?? defaultPreferences;
    res.json({ uid, profile, preferences });
  } catch (err) {
    next(err);
  }
});

const patchMeSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  onboardingCompleted: z.boolean().optional(),
});

userRouter.patch('/me', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const body = patchMeSchema.parse(req.body);
    const existing = await dbGet<UserProfile>(`users/${uid}/profile`);
    const updated: UserProfile = {
      name: body.name ?? existing?.name ?? req.user!.name ?? 'AirWise User',
      email: existing?.email ?? req.user!.email,
      createdAt: existing?.createdAt ?? Date.now(),
      onboardingCompleted: body.onboardingCompleted ?? existing?.onboardingCompleted ?? false,
    };
    await dbSet(`users/${uid}/profile`, updated);
    res.json({ profile: updated });
  } catch (err) {
    next(err);
  }
});

userRouter.delete('/me', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    await dbRemove(`users/${uid}`);
    if (isFirebaseReady()) {
      const auth = getFirebaseAuth();
      await auth.revokeRefreshTokens(uid).catch(() => undefined);
      await auth.deleteUser(uid).catch(() => undefined);
    }
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

userRouter.get('/preferences', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const prefs = (await dbGet<UserPreferences>(`users/${uid}/preferences`)) ?? defaultPreferences;
    res.json({ preferences: prefs });
  } catch (err) {
    next(err);
  }
});

const preferencesSchema = z.object({
  preferredAQIStandard: z.enum(['US', 'IN', 'EU']).optional(),
  preferredUnits: z.enum(['metric', 'imperial']).optional(),
  defaultLocationId: safeIdSchema.nullable().optional(),
  outdoorActivities: z.array(z.string().min(1).max(50)).max(12).optional(),
  householdPreferences: z
    .object({
      hasAirPurifier: z.boolean().optional(),
      hasIndoorPlants: z.boolean().optional(),
      naturalVentilationPreferred: z.boolean().optional(),
      sensitiveGroupInHousehold: z.boolean().optional(),
    })
    .optional(),
});

userRouter.put('/preferences', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const body = preferencesSchema.parse(req.body);
    const existing = (await dbGet<UserPreferences>(`users/${uid}/preferences`)) ?? defaultPreferences;
    const merged: UserPreferences = {
      ...existing,
      ...body,
      householdPreferences: {
        ...existing.householdPreferences,
        ...(body.householdPreferences ?? {}),
      },
    };
    await dbSet(`users/${uid}/preferences`, merged);
    res.json({ preferences: merged });
  } catch (err) {
    next(err);
  }
});

userRouter.post('/me/onboarding', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const schema = z.object({
      name: z.string().min(1).max(100),
      preferences: preferencesSchema.optional(),
    });
    const body = schema.parse(req.body);
    await dbUpdate(`users/${uid}/profile`, {
      name: body.name,
      onboardingCompleted: true,
    });
    if (body.preferences) {
      const existing = (await dbGet<UserPreferences>(`users/${uid}/preferences`)) ?? defaultPreferences;
      await dbSet(`users/${uid}/preferences`, {
        ...existing,
        ...body.preferences,
        householdPreferences: {
          ...existing.householdPreferences,
          ...(body.preferences.householdPreferences ?? {}),
        },
      });
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
