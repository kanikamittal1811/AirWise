import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthenticatedRequest } from '../../middleware/auth.js';
import { dbGet, dbPush, dbQueryLast, dbSet } from '../../services/firebase/database.js';
import type { CommunityReport } from '../../types/domain.js';
import { AppError } from '../../utils/errors.js';
import { assertSafeId } from '../../utils/validation.js';

export const communityRouter = Router();

const reportSchema = z.object({
  type: z.enum([
    'construction_dust',
    'waste_burning',
    'traffic_congestion',
    'industrial_smoke',
    'fire',
    'other',
  ]),
  locationName: z.string().min(2).max(120),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  description: z.string().min(5).max(500),
  imageUrl: z
    .string()
    .url()
    .max(500)
    .refine((u) => u.startsWith('https://'), 'Must be a valid HTTPS URL')
    .optional(),
  reportedAqi: z.number().min(0).max(500).nullable().optional(),
  observedAt: z.number().optional(),
});

communityRouter.get('/reports', requireAuth, async (_req, res, next) => {
  try {
    const reports = await dbQueryLast<CommunityReport>('communityReports', 'createdAt', 50);
    res.json({ reports });
  } catch (err) {
    next(err);
  }
});

communityRouter.post('/reports', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const body = reportSchema.parse(req.body);

    const record: Omit<CommunityReport, 'id'> = {
      userId: uid,
      type: body.type,
      locationName: body.locationName,
      latitude: body.latitude,
      longitude: body.longitude,
      description: body.description,
      imageUrl: body.imageUrl,
      reportedAqi: body.reportedAqi ?? null,
      observedAt: body.observedAt ?? Date.now(),
      createdAt: Date.now(),
      moderationStatus: 'approved',
      isCommunityReport: true,
    };

    const id = await dbPush('communityReports', record);
    res.status(201).json({ report: { ...record, id } });
  } catch (err) {
    next(err);
  }
});

communityRouter.get('/reports/:id', requireAuth, async (req, res, next) => {
  try {
    const id = assertSafeId(String(req.params.id), 'reportId');
    const report = await dbGet<CommunityReport>(`communityReports/${id}`);
    if (!report) throw new AppError(404, 'REPORT_NOT_FOUND', 'Community report not found.');
    res.json({ report });
  } catch (err) {
    next(err);
  }
});

const updateReportSchema = reportSchema.omit({ observedAt: true }).partial();

communityRouter.patch('/reports/:id', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const id = assertSafeId(String(req.params.id), 'reportId');
    const existing = await dbGet<CommunityReport>(`communityReports/${id}`);
    if (!existing) throw new AppError(404, 'REPORT_NOT_FOUND', 'Community report not found.');
    if (existing.userId !== uid) {
      throw new AppError(403, 'FORBIDDEN', 'You can only update your own community reports.');
    }
    const body = updateReportSchema.parse(req.body);
    const updated: CommunityReport = { ...existing, ...body };
    await dbSet(`communityReports/${id}`, updated);
    res.json({ report: updated });
  } catch (err) {
    next(err);
  }
});
