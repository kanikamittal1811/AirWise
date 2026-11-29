import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { env } from '../config/env.js';
import { createApp } from '../app.js';
import { clearDevStoreForTesting } from '../services/firebase/database.js';

env.DEV_AUTH_BYPASS = true;
const app = createApp();

describe('AirWise REST API integration', () => {
  beforeEach(() => {
    clearDevStoreForTesting();
  });

  it('returns health status', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('creates and retrieves user profile, locations, and dashboard layout', async () => {
    const meRes = await request(app).get('/api/v1/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.uid).toBe('dev-user-1');

    const locRes = await request(app).post('/api/v1/locations').send({
      name: 'New Delhi',
      city: 'New Delhi',
      country: 'India',
      latitude: 28.6139,
      longitude: 77.209,
    });
    expect(locRes.status).toBe(201);
    expect(locRes.body.location.isDefault).toBe(true);

    const dashRes = await request(app)
      .post('/api/v1/ai/dashboard-builder')
      .send({ prompt: 'I run in the morning and monitor indoor PM2.5' });
    expect(dashRes.status).toBe(200);
    expect(Array.isArray(dashRes.body.dashboard.widgets)).toBe(true);
  });

  it('supports indoor measurements, family profiles, exposure logs, alerts, and community reports', async () => {
    const indoorRes = await request(app).post('/api/v1/indoor-measurements').send({
      room: 'Bedroom',
      pm25: 14.5,
      aqi: 56,
    });
    expect(indoorRes.status).toBe(201);

    const famRes = await request(app).post('/api/v1/family').send({
      name: 'Maya',
      ageRange: 'child',
      sensitivityPreferences: ['dust'],
    });
    expect(famRes.status).toBe(201);

    const expRes = await request(app).post('/api/v1/exposure').send({
      activity: 'Cycling',
      durationMinutes: 40,
      locationName: 'City Park',
      aqi: 68,
      environment: 'outdoor',
    });
    expect(expRes.status).toBe(201);

    const alertRes = await request(app).post('/api/v1/alerts').send({
      name: 'High PM2.5',
      aqiThreshold: 150,
    });
    expect(alertRes.status).toBe(201);

    const repRes = await request(app).post('/api/v1/community/reports').send({
      type: 'construction_dust',
      locationName: 'Main St',
      latitude: 28.61,
      longitude: 77.2,
      description: 'Heavy dust from road resurfacing.',
    });
    expect(repRes.status).toBe(201);
    expect(repRes.body.report.isCommunityReport).toBe(true);
  });

  it('returns consistent 400/403/404 errors and supports account deletion', async () => {
    const notFound = await request(app).delete('/api/v1/locations/missing-id');
    expect(notFound.status).toBe(404);
    expect(notFound.body.error.code).toBe('LOCATION_NOT_FOUND');

    const badValidation = await request(app).post('/api/v1/indoor-measurements').send({
      room: '',
      pm25: -10,
    });
    expect(badValidation.status).toBe(400);
    expect(badValidation.body.error.code).toBe('VALIDATION_ERROR');

    const created = await request(app)
      .post('/api/v1/community/reports')
      .set('x-dev-user-id', 'user-1')
      .send({
        type: 'fire',
        locationName: 'North',
        latitude: 10,
        longitude: 10,
        description: 'Smoke observed near highway.',
      });
    const forbidden = await request(app)
      .patch(`/api/v1/community/reports/${created.body.report.id}`)
      .set('x-dev-user-id', 'user-2')
      .send({ description: 'Tampered' });
    expect(forbidden.status).toBe(403);

    const delMe = await request(app).delete('/api/v1/me');
    expect(delMe.status).toBe(200);
    expect(delMe.body.deleted).toBe(true);
  });
});
