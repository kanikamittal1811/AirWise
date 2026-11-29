import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthenticatedRequest } from '../../middleware/auth.js';
import {
  generateChatResponse,
  generateDailyBriefing,
  generateDashboardLayoutFromPrompt,
} from '../../services/aiService.js';
import { dbGet, dbPush, dbQueryLast, dbRemove, dbSet } from '../../services/firebase/database.js';
import type {
  AIBriefing,
  AIChatMessage,
  DashboardConfig,
  FamilyMember,
  IndoorMeasurement,
  SavedLocation,
  UserPreferences,
} from '../../types/domain.js';
import { AppError } from '../../utils/errors.js';
import { safeIdSchema } from '../../utils/validation.js';
import { getOrRefreshAirQuality } from '../air-quality/airQualityRoutes.js';
import { getOrRefreshWeather } from '../weather/weatherRoutes.js';

export const aiRouter = Router();

async function gatherUserContext(uid: string, locationId?: string) {
  const [locationsRaw, prefs, indoorList, familyRaw] = await Promise.all([
    dbGet<Record<string, SavedLocation>>(`users/${uid}/locations`),
    dbGet<UserPreferences>(`users/${uid}/preferences`),
    dbQueryLast<IndoorMeasurement>(`users/${uid}/indoorMeasurements`, 'measuredAt', 1),
    dbGet<Record<string, FamilyMember>>(`users/${uid}/family`),
  ]);

  const locations = Object.values(locationsRaw ?? {});
  const loc = locationId
    ? locationsRaw?.[locationId]
    : locations.find((l) => l.isDefault) ?? locations[0];

  let airQuality = null;
  let forecast: Awaited<ReturnType<typeof getOrRefreshAirQuality>>['forecast'] = [];
  let weather = null;

  if (loc) {
    try {
      const aq = await getOrRefreshAirQuality(
        loc.id,
        loc.latitude,
        loc.longitude,
        loc.name,
        prefs?.preferredAQIStandard ?? 'US'
      );
      airQuality = aq.current;
      forecast = aq.forecast;
    } catch {
      // Continue gracefully with null AQ
    }
    try {
      const w = await getOrRefreshWeather(loc.id, loc.latitude, loc.longitude);
      weather = w.current;
    } catch {
      // Continue gracefully with null weather
    }
  }

  return {
    loc: loc ?? null,
    prefs,
    airQuality,
    forecast,
    weather,
    latestIndoor: indoorList[0] ?? null,
    family: Object.values(familyRaw ?? {}),
  };
}

aiRouter.post('/briefing', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const body = z
      .object({
        locationId: safeIdSchema.optional(),
        forceRegenerate: z.boolean().optional(),
      })
      .parse(req.body ?? {});

    const ctx = await gatherUserContext(uid, body.locationId);
    if (!ctx.loc) {
      throw new AppError(400, 'NO_LOCATION_SELECTED', 'Please select or save a location first.');
    }

    const today = new Date().toISOString().slice(0, 10);
    const cachePath = `users/${uid}/aiBriefings/${ctx.loc.id}_${today}`;

    if (!body.forceRegenerate) {
      const existing = await dbGet<AIBriefing>(cachePath);
      if (existing) {
        res.json({ briefing: existing, cached: true });
        return;
      }
    }

    const { content, modelId } = await generateDailyBriefing({
      airQuality: ctx.airQuality,
      weather: ctx.weather,
      forecast: ctx.forecast,
      preferences: ctx.prefs,
      latestIndoor: ctx.latestIndoor,
      family: ctx.family,
    });

    const briefing: AIBriefing = {
      id: `${ctx.loc.id}_${today}`,
      userId: uid,
      locationId: ctx.loc.id,
      date: today,
      dataSnapshot: {
        aqi: ctx.airQuality?.aqi ?? null,
        category: ctx.airQuality?.category ?? 'Unknown',
        pm25: ctx.airQuality?.pm25 ?? null,
        measuredAt: ctx.airQuality?.measuredAt ?? Date.now(),
        provider: ctx.airQuality?.provider ?? 'Unavailable',
      },
      generatedContent: content,
      modelId,
      createdAt: Date.now(),
    };

    await dbSet(cachePath, briefing);
    res.json({ briefing, cached: false });
  } catch (err) {
    next(err);
  }
});

aiRouter.get('/chat', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const messages = await dbQueryLast<AIChatMessage>(`users/${uid}/aiChats`, 'createdAt', 40);
    res.json({ messages: messages.reverse() });
  } catch (err) {
    next(err);
  }
});

aiRouter.delete('/chat', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    await dbRemove(`users/${uid}/aiChats`);
    res.json({ cleared: true });
  } catch (err) {
    next(err);
  }
});

aiRouter.post('/chat', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const uid = req.user!.uid;
    const body = z
      .object({
        message: z.string().min(1).max(1500),
        locationId: safeIdSchema.optional(),
      })
      .parse(req.body);

    const ctx = await gatherUserContext(uid, body.locationId);
    const recent = (await dbQueryLast<AIChatMessage>(`users/${uid}/aiChats`, 'createdAt', 8)).reverse();

    const userMsg: Omit<AIChatMessage, 'id'> = {
      role: 'user',
      content: body.message,
      createdAt: Date.now(),
    };
    const userMsgId = await dbPush(`users/${uid}/aiChats`, userMsg);

    const aiReply = await generateChatResponse({
      question: body.message,
      airQuality: ctx.airQuality,
      weather: ctx.weather,
      forecast: ctx.forecast,
      preferences: ctx.prefs,
      latestIndoor: ctx.latestIndoor,
      family: ctx.family,
      history: recent.map((m) => ({ role: m.role, content: m.content })),
    });

    const assistantMsg: Omit<AIChatMessage, 'id'> = {
      role: 'assistant',
      content: aiReply.answer,
      sources: aiReply.sources,
      modelId: aiReply.modelId,
      createdAt: Date.now(),
    };
    const assistantMsgId = await dbPush(`users/${uid}/aiChats`, assistantMsg);

    res.json({
      userMessage: { ...userMsg, id: userMsgId },
      assistantMessage: { ...assistantMsg, id: assistantMsgId },
    });
  } catch (err) {
    next(err);
  }
});

aiRouter.post('/dashboard-builder', requireAuth, async (req: AuthenticatedRequest, res, next) => {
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
