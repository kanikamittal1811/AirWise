import { beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '../config/env.js';

const generateContentMock = vi.fn();

vi.mock('@google/genai', () => ({
  GoogleGenAI: vi.fn().mockImplementation(() => ({
    models: {
      generateContent: generateContentMock,
    },
  })),
}));

import {
  generateChatResponse,
  generateDailyBriefing,
  generateDashboardLayoutFromPrompt,
} from '../services/aiService.js';

const sampleAq = {
  locationName: 'San Francisco',
  latitude: 37.77,
  longitude: -122.42,
  aqi: 42,
  aqiStandard: 'US' as const,
  category: 'Good' as const,
  pm25: 9.5,
  pm10: 18,
  ozone: 40,
  no2: 12,
  so2: null,
  co: null,
  dominantPollutant: 'PM2.5',
  measuredAt: Date.now(),
  provider: 'Open-Meteo Air Quality',
  dataQualityStatus: 'live' as const,
};

describe('Gemini AI service (mocked)', () => {
  beforeEach(() => {
    generateContentMock.mockReset();
    env.GEMINI_API_KEY = '';
  });

  it('returns deterministic fallback when GEMINI_API_KEY is missing', async () => {
    const briefing = await generateDailyBriefing({
      airQuality: sampleAq,
      weather: null,
      forecast: [],
      preferences: null,
      latestIndoor: null,
      family: [],
    });
    expect(briefing.modelId).toBe('deterministic-fallback');
    expect(briefing.content.summary).toContain('San Francisco');

    const chat = await generateChatResponse({
      question: 'Should I run?',
      airQuality: sampleAq,
      weather: null,
      forecast: [],
      preferences: null,
      latestIndoor: null,
      family: [],
      history: [],
    });
    expect(chat.modelId).toBe('deterministic-fallback');
    expect(chat.answer).toContain('42');
  });

  it('returns validated structured briefing when Gemini responds with valid JSON', async () => {
    env.GEMINI_API_KEY = 'test-only-key';
    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({
        summary: 'Clean air today in San Francisco.',
        currentConditions: 'AQI is 42 (Good).',
        activityRecommendation: { status: 'recommended', reason: 'Low particulate matter.' },
        bestActivityWindow: '8:00 AM - 11:00 AM',
        indoorRecommendations: ['Natural ventilation is fine.'],
        actions: ['Enjoy outdoor running.'],
        dataTimestamp: new Date().toISOString(),
      }),
    });

    const res = await generateDailyBriefing({
      airQuality: sampleAq,
      weather: null,
      forecast: [],
      preferences: null,
      latestIndoor: null,
      family: [],
    });
    expect(res.modelId).toBe(env.GEMINI_MODEL);
    expect(res.content.summary).toBe('Clean air today in San Francisco.');
  });

  it('falls back safely when Gemini returns invalid JSON or throws rate-limit error', async () => {
    env.GEMINI_API_KEY = 'test-only-key';
    generateContentMock.mockResolvedValue({ text: 'not-valid-json' });

    const briefing = await generateDailyBriefing({
      airQuality: sampleAq,
      weather: null,
      forecast: [],
      preferences: null,
      latestIndoor: null,
      family: [],
    });
    expect(briefing.modelId).toBe('deterministic-fallback');

    generateContentMock.mockRejectedValueOnce(new Error('429 Rate Limit'));
    const chat = await generateChatResponse({
      question: 'Should I open windows?',
      airQuality: sampleAq,
      weather: null,
      forecast: [],
      preferences: null,
      latestIndoor: null,
      family: [],
      history: [],
    });
    expect(chat.modelId).toBe('fallback-error');
    expect(chat.answer).toContain('could not reach');
  });

  it('validates AI dashboard builder widget selections', async () => {
    env.GEMINI_API_KEY = 'test-only-key';
    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({
        widgets: [
          { id: 'w1', type: 'aqi-overview', position: 0, visible: true, size: 'lg' },
          { id: 'w2', type: 'indoor-air', position: 1, visible: true, size: 'md' },
        ],
        rationale: 'Focused on overview and indoor monitoring.',
      }),
    });

    const layout = await generateDashboardLayoutFromPrompt('Monitor indoor air');
    expect(layout.widgets).toHaveLength(2);
    expect(layout.widgets[1].type).toBe('indoor-air');
  });
});
