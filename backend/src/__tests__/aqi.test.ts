import { describe, expect, it } from 'vitest';
import {
  determineDominantPollutant,
  getAqiInterpretation,
  isDataStale,
  mapAqiToCategory,
  pm25ToUsAqi,
} from '../utils/aqi.js';
import {
  findBestActivityWindow,
  generateActivityRecommendations,
  generateSmartWindowAdvice,
} from '../services/recommendationService.js';
import { aiDashboardBuilderSchema, briefingContentSchema } from '../services/aiService.js';

describe('AQI calculations and classification', () => {
  it('converts PM2.5 to US EPA AQI across all boundary ranges', () => {
    expect(pm25ToUsAqi(0)).toBe(0);
    expect(pm25ToUsAqi(12.0)).toBe(50);
    expect(pm25ToUsAqi(12.1)).toBe(51);
    expect(pm25ToUsAqi(35.4)).toBe(100);
    expect(pm25ToUsAqi(35.5)).toBe(101);
    expect(pm25ToUsAqi(55.4)).toBe(150);
    expect(pm25ToUsAqi(150.4)).toBe(200);
    expect(pm25ToUsAqi(250.4)).toBe(300);
    expect(pm25ToUsAqi(500.4)).toBe(500);
    expect(pm25ToUsAqi(600)).toBe(500);
  });

  it('handles invalid, negative, NaN, and null PM2.5 values', () => {
    expect(pm25ToUsAqi(null)).toBeNull();
    expect(pm25ToUsAqi(-5)).toBeNull();
    expect(pm25ToUsAqi(Number.NaN)).toBeNull();
  });

  it('maps AQI boundary values to the exact categories', () => {
    expect(mapAqiToCategory(0)).toBe('Good');
    expect(mapAqiToCategory(50)).toBe('Good');
    expect(mapAqiToCategory(51)).toBe('Moderate');
    expect(mapAqiToCategory(100)).toBe('Moderate');
    expect(mapAqiToCategory(101)).toBe('Poor');
    expect(mapAqiToCategory(150)).toBe('Poor');
    expect(mapAqiToCategory(151)).toBe('Very Poor');
    expect(mapAqiToCategory(200)).toBe('Very Poor');
    expect(mapAqiToCategory(201)).toBe('Severe');
    expect(mapAqiToCategory(null)).toBe('Unknown');
    expect(mapAqiToCategory(Number.NaN)).toBe('Unknown');
  });

  it('provides human-readable interpretations for all categories', () => {
    expect(getAqiInterpretation('Good', 'PM2.5')).toContain('favorable');
    expect(getAqiInterpretation('Moderate', null)).toContain('moderate');
    expect(getAqiInterpretation('Poor', 'O3')).toContain('shortening');
    expect(getAqiInterpretation('Very Poor', 'PM2.5')).toContain('indoors');
    expect(getAqiInterpretation('Severe', 'PM10')).toContain('severe');
    expect(getAqiInterpretation('Unknown', null)).toContain('unavailable');
  });

  it('determines dominant pollutant without treating null as zero', () => {
    expect(determineDominantPollutant({ pm25: 50, pm10: 40, ozone: null, no2: null })).toBe('PM2.5');
    expect(determineDominantPollutant({ pm25: 5, pm10: 150, ozone: null, no2: null })).toBe('PM10');
    expect(determineDominantPollutant({ pm25: null, pm10: null, ozone: null, no2: null })).toBeNull();
  });

  it('detects stale measurements accurately', () => {
    expect(isDataStale(Date.now() - 1000)).toBe(false);
    expect(isDataStale(Date.now() - 5 * 3600 * 1000)).toBe(true);
  });
});

describe('Recommendation & Window Advisor engines', () => {
  const baseAq = {
    locationName: 'Test City',
    latitude: 0,
    longitude: 0,
    aqi: 30,
    aqiStandard: 'US' as const,
    category: 'Good' as const,
    pm25: 8,
    pm10: 15,
    ozone: 35,
    no2: 10,
    so2: null,
    co: null,
    dominantPollutant: 'PM2.5',
    measuredAt: Date.now(),
    provider: 'Test',
    dataQualityStatus: 'live' as const,
  };

  it('changes running recommendation as AQI worsens from Good to Very Poor', () => {
    const goodRecs = generateActivityRecommendations(baseAq, [], null);
    expect(goodRecs.find((r) => r.activity === 'running')?.status).toBe('recommended');

    const poorRecs = generateActivityRecommendations({ ...baseAq, aqi: 195, category: 'Very Poor' }, [], null);
    const running = poorRecs.find((r) => r.activity === 'running');
    expect(running?.status).toBe('avoid_outdoor');
    expect(running?.suggestedDurationMinutes).toBe(0);
  });

  it('handles missing AQI data with cautious fallback', () => {
    const recs = generateActivityRecommendations({ ...baseAq, aqi: null, category: 'Unknown' }, [], null);
    expect(recs[0].status).toBe('caution');
    expect(recs[0].explanation).toContain('unavailable');
  });

  it('finds best outdoor window from forecast and returns null when all hours exceed 150', () => {
    const now = Date.now();
    expect(findBestActivityWindow([])).toBeNull();
    expect(
      findBestActivityWindow([
        { timestamp: now + 3600000, aqi: 190, category: 'Very Poor', pm25: 100, pm10: null, ozone: null, no2: null, isForecast: true },
      ])
    ).toBeNull();
    expect(
      findBestActivityWindow([
        { timestamp: now + 3600000, aqi: 90, category: 'Moderate', pm25: 30, pm10: null, ozone: null, no2: null, isForecast: true },
        { timestamp: now + 7200000, aqi: 40, category: 'Good', pm25: 10, pm10: null, ozone: null, no2: null, isForecast: true },
      ])
    ).toContain('~40');
  });

  it('handles all smart window advisor branches', () => {
    const indoor = {
      id: 'i1',
      room: 'Living Room',
      pm25: 12,
      pm10: 20,
      aqi: 50,
      temperatureC: 22,
      humidity: 45,
      measuredAt: Date.now(),
    };

    expect(generateSmartWindowAdvice(null, null, null, []).recommendation).toBe('check_indoor_first');
    expect(generateSmartWindowAdvice({ ...baseAq, aqi: 30 }, null, null, []).recommendation).toBe('ventilate_briefly');
    expect(generateSmartWindowAdvice({ ...baseAq, aqi: 130, category: 'Poor' }, null, null, []).recommendation).toBe('check_indoor_first');
    expect(generateSmartWindowAdvice({ ...baseAq, aqi: 30 }, null, indoor, []).recommendation).toBe('open_windows');
    expect(generateSmartWindowAdvice({ ...baseAq, aqi: 180, category: 'Very Poor' }, null, indoor, []).recommendation).toBe('keep_closed');
  });
});

describe('AI output Zod validation', () => {
  it('validates structured briefing JSON and rejects invalid widget types', () => {
    expect(
      briefingContentSchema.safeParse({
        summary: 'Air quality is moderate today.',
        currentConditions: 'PM2.5 is 22 ug/m3.',
        activityRecommendation: { status: 'caution', reason: 'Moderate particulate levels.' },
        bestActivityWindow: '7:00 AM - 9:00 AM',
        indoorRecommendations: ['Monitor indoor PM2.5 if available.'],
        actions: ['Consider shorter outdoor runs.'],
        dataTimestamp: new Date().toISOString(),
      }).success
    ).toBe(true);

    expect(
      aiDashboardBuilderSchema.safeParse({
        widgets: [{ id: 'x', type: 'arbitrary-script-widget', position: 0, visible: true }],
      }).success
    ).toBe(false);
  });
});
