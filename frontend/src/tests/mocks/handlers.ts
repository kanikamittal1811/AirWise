import { http, HttpResponse } from 'msw';
import {
  goodAqiFixture,
  mockActivityRecommendations,
  mockAiBriefing,
  mockChatMessages,
  mockDashboardConfig,
  mockForecastFixture,
  mockIndoorMeasurements,
  mockLocations,
  mockUserPreferences,
  mockUserProfile,
  mockWeatherFixture,
  mockWindowAdvice,
} from '../fixtures/airwiseFixtures';

const API = '*/api/v1';

export const handlers = [
  http.get(`${API}/me`, () =>
    HttpResponse.json({
      uid: 'dev-user-1',
      profile: mockUserProfile,
      preferences: mockUserPreferences,
    })
  ),

  http.put(`${API}/preferences`, async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({
      preferences: { ...mockUserPreferences, ...body },
    });
  }),

  http.post(`${API}/me/onboarding`, () => HttpResponse.json({ ok: true })),

  http.get(`${API}/locations`, () => HttpResponse.json({ locations: mockLocations })),

  http.get(`${API}/locations/search`, ({ request }) => {
    const url = new URL(request.url);
    const q = url.searchParams.get('q') || '';
    if (q.toLowerCase().includes('tokyo')) {
      return HttpResponse.json({
        results: [
          {
            id: 'geo-tokyo',
            name: 'Tokyo',
            city: 'Tokyo',
            country: 'Japan',
            latitude: 35.6762,
            longitude: 139.6503,
            displayName: 'Tokyo, Japan',
          },
        ],
      });
    }
    return HttpResponse.json({ results: [] });
  }),

  http.post(`${API}/locations`, async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json(
      {
        location: {
          id: 'loc-new',
          ...body,
          isDefault: true,
          createdAt: Date.now(),
        },
      },
      { status: 201 }
    );
  }),

  http.get(`${API}/air-quality/current`, () =>
    HttpResponse.json({
      current: goodAqiFixture,
      interpretation: 'Air quality is good. Conditions are favorable for normal outdoor activities.',
    })
  ),

  http.get(`${API}/air-quality/forecast`, () =>
    HttpResponse.json({ forecast: mockForecastFixture })
  ),

  http.get(`${API}/weather/current`, () =>
    HttpResponse.json({ current: mockWeatherFixture })
  ),

  http.get(`${API}/dashboard`, () =>
    HttpResponse.json({ dashboard: mockDashboardConfig })
  ),

  http.put(`${API}/dashboard/layout`, async ({ request }) => {
    const body = (await request.json()) as { widgets: typeof mockDashboardConfig.widgets };
    return HttpResponse.json({
      dashboard: { widgets: body.widgets, updatedAt: Date.now() },
    });
  }),

  http.post(`${API}/ai/dashboard-builder`, () =>
    HttpResponse.json({
      dashboard: mockDashboardConfig,
      rationale: 'Customized layout for your routine.',
      modelId: 'gemini-3.1-flash-lite',
    })
  ),

  http.get(`${API}/activities/recommendations`, () =>
    HttpResponse.json({
      location: mockLocations[0],
      current: goodAqiFixture,
      recommendations: mockActivityRecommendations,
    })
  ),

  http.get(`${API}/activities/window-advice`, () =>
    HttpResponse.json({ advice: mockWindowAdvice })
  ),

  http.get(`${API}/indoor-measurements`, () =>
    HttpResponse.json({ measurements: mockIndoorMeasurements })
  ),

  http.post(`${API}/indoor-measurements`, async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json(
      {
        measurement: {
          id: `ind-${Date.now()}`,
          measuredAt: Date.now(),
          ...body,
        },
      },
      { status: 201 }
    );
  }),

  http.get(`${API}/indoor-measurements/purifiers`, () =>
    HttpResponse.json({ purifiers: [] })
  ),

  http.get(`${API}/family`, () => HttpResponse.json({ members: [] })),
  http.get(`${API}/alerts`, () => HttpResponse.json({ alerts: [] })),
  http.post(`${API}/alerts`, async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json(
      { alert: { id: `alert-${Date.now()}`, createdAt: Date.now(), ...body } },
      { status: 201 }
    );
  }),
  http.get(`${API}/exposure`, () => HttpResponse.json({ logs: [] })),
  http.get(`${API}/community/reports`, () => HttpResponse.json({ reports: [] })),

  http.post(`${API}/ai/briefing`, () =>
    HttpResponse.json({ briefing: mockAiBriefing, cached: false })
  ),

  http.get(`${API}/ai/chat`, () => HttpResponse.json({ messages: mockChatMessages })),

  http.post(`${API}/ai/chat`, async ({ request }) => {
    const body = (await request.json()) as { message: string };
    return HttpResponse.json({
      userMessage: {
        id: `u-${Date.now()}`,
        role: 'user',
        content: body.message,
        createdAt: Date.now(),
      },
      assistantMessage: {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: 'Current AQI is 32 (Good). Outdoor conditions are favorable.',
        sources: ['Open-Meteo Air Quality'],
        modelId: 'gemini-3.1-flash-lite',
        createdAt: Date.now(),
      },
    });
  }),
];
