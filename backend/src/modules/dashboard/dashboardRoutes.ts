import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthenticatedRequest } from '../../middleware/auth.js';
import {
  aiDashboardBuilderSchema,
  generateDashboardLayoutFromPrompt,
} from '../../services/aiService.js';
import { dbGet, dbSet } from '../../services/firebase/database.js';
import type { DashboardConfig } from '../../types/domain.js';

export const dashboardRouter = Router();

export const DEFAULT_DASHBOARD_CONFIG: DashboardConfig = {
  widgets: [
    { id: 'aqi-overview', type: 'aqi-overview', position: 0, visible: true, size: 'lg' },
    { id: 'daily-briefing', type: 'daily-briefing', position: 1, visible: true, size: 'md' },
    { id: 'weather', type: 'weather', position: 2, visible: true, size: 'sm' },
    { id: 'aqi-trend', type: 'aqi-trend', position: 3, visible: true, size: 'lg' },
    { id: 'smart-window', type: 'smart-window', position: 4, visible: true, size: 'md' },
    { id: 'activity-recommendations', type: 'activity-recommendations', position: 5, visible: true, size: 'md' },
    { id: 'indoor-air', type: 'indoor-air', position: 6, visible: true, size: 'md' },
    { id: 'alerts', type: 'alerts', position: 7, visible: true, size: 'sm' },
  ],
  updatedAt: Date.now(),
};

dashboardRouter.get('/', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const saved = await dbGet<DashboardConfig>(`users/${uid}/dashboard`);
    res.json({ dashboard: saved ?? DEFAULT_DASHBOARD_CONFIG });
  } catch (err) {
    next(err);
  }
});

const layoutSchema = z.object({
  widgets: aiDashboardBuilderSchema.shape.widgets,
});

dashboardRouter.put('/layout', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const body = layoutSchema.parse(req.body);
    const config: DashboardConfig = {
      widgets: body.widgets,
      updatedAt: Date.now(),
    };
    await dbSet(`users/${uid}/dashboard`, config);
    res.json({ dashboard: config });
  } catch (err) {
    next(err);
  }
});

dashboardRouter.post('/ai-personalize', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const { prompt } = z.object({ prompt: z.string().min(3).max(500) }).parse(req.body);
    const result = await generateDashboardLayoutFromPrompt(prompt);
    const config: DashboardConfig = {
      widgets: result.widgets,
      updatedAt: Date.now(),
    };
    await dbSet(`users/${uid}/dashboard`, config);
    res.json({ dashboard: config, rationale: result.rationale, modelId: result.modelId });
  } catch (err) {
    next(err);
  }
});
