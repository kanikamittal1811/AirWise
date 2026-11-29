import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthenticatedRequest } from '../../middleware/auth.js';
import { dbGet, dbPush, dbRemove, dbSet } from '../../services/firebase/database.js';
import type { FamilyMember } from '../../types/domain.js';
import { AppError } from '../../utils/errors.js';
import { assertSafeId } from '../../utils/validation.js';

export const familyRouter = Router();

const familySchema = z.object({
  name: z.string().min(1).max(80),
  ageRange: z.enum(['child', 'teen', 'adult', 'senior']),
  activityPreferences: z.array(z.string()).max(10).default([]),
  sensitivityPreferences: z.array(z.string()).max(10).default([]),
  outdoorSchedule: z.string().max(200).optional(),
});

familyRouter.get('/', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const raw = (await dbGet<Record<string, FamilyMember>>(`users/${uid}/family`)) ?? {};
    res.json({ members: Object.values(raw) });
  } catch (err) {
    next(err);
  }
});

familyRouter.post('/', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const body = familySchema.parse(req.body);
    const record: Omit<FamilyMember, 'id'> = {
      ...body,
      createdAt: Date.now(),
    };
    const id = await dbPush(`users/${uid}/family`, record);
    res.status(201).json({ member: { ...record, id } });
  } catch (err) {
    next(err);
  }
});

familyRouter.patch('/:id', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const id = assertSafeId(String(req.params.id), 'familyMemberId');
    const existing = await dbGet<FamilyMember>(`users/${uid}/family/${id}`);
    if (!existing) throw new AppError(404, 'FAMILY_MEMBER_NOT_FOUND', 'Family member not found.');
    const body = familySchema.partial().parse(req.body);
    const updated: FamilyMember = { ...existing, ...body };
    await dbSet(`users/${uid}/family/${id}`, updated);
    res.json({ member: updated });
  } catch (err) {
    next(err);
  }
});

familyRouter.delete('/:id', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const id = assertSafeId(String(req.params.id), 'familyMemberId');
    await dbRemove(`users/${uid}/family/${id}`);
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});
