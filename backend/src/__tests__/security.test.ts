import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../config/firebase.js', () => ({
  initFirebase: vi.fn(),
  isFirebaseReady: () => false,
  getFirebaseInitError: () => 'Mocked unconfigured in security test',
  getFirebaseAuth: () => ({
    verifyIdToken: vi.fn().mockRejectedValue(new Error('Invalid token')),
    revokeRefreshTokens: vi.fn(),
    deleteUser: vi.fn(),
  }),
  getFirebaseDatabase: () => {
    throw new Error('Should not hit live RTDB in security tests');
  },
}));

import { createApp } from '../app.js';
import { env } from '../config/env.js';
import { clearDevStoreForTesting } from '../services/firebase/database.js';
import { assertSafeDbPath, assertSafeId } from '../utils/validation.js';

const app = createApp();

describe('Security Controls & Hardening', () => {
  beforeEach(() => {
    clearDevStoreForTesting();
    env.DEV_AUTH_BYPASS = true;
    env.NODE_ENV = 'test';
  });

  describe('Path & ID Validation', () => {
    it('accepts valid alphanumeric, underscore, and hyphen IDs', () => {
      expect(assertSafeId('loc_123-abc')).toBe('loc_123-abc');
      expect(assertSafeDbPath('users/u1/locations/loc_123')).toBe('users/u1/locations/loc_123');
    });

    it('rejects path traversal and illegal RTDB characters', () => {
      expect(() => assertSafeId('../other')).toThrow();
      expect(() => assertSafeId('a/b')).toThrow();
      expect(() => assertSafeId('id$1')).toThrow();
      expect(() => assertSafeId('id#1')).toThrow();
      expect(() => assertSafeId('id[0]')).toThrow();
      expect(() => assertSafeDbPath('users/../admin')).toThrow();
      expect(() => assertSafeDbPath('users/u1/profile$')).toThrow();
    });
  });

  describe('Authentication & Authorization', () => {
    it('rejects unauthenticated requests when DEV_AUTH_BYPASS is disabled', async () => {
      env.DEV_AUTH_BYPASS = false;
      const res = await request(app).get('/api/v1/me');
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects invalid Bearer tokens when DEV_AUTH_BYPASS is disabled', async () => {
      env.DEV_AUTH_BYPASS = false;
      const res = await request(app)
        .get('/api/v1/me')
        .set('Authorization', 'Bearer invalid.jwt.token');
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('INVALID_TOKEN');
    });

    it('rejects malformed x-dev-user-id header to prevent path injection', async () => {
      const res = await request(app)
        .get('/api/v1/me')
        .set('x-dev-user-id', '../victim-uid');
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_ID');
    });

    it('prevents cross-user modification of community reports (IDOR)', async () => {
      const createRes = await request(app)
        .post('/api/v1/community/reports')
        .set('x-dev-user-id', 'user-alice')
        .send({
          type: 'waste_burning',
          locationName: 'Park Ave',
          latitude: 28.61,
          longitude: 77.2,
          description: 'Smoke observed near park entrance.',
        });
      expect(createRes.status).toBe(201);
      const reportId = createRes.body.report.id;

      const patchRes = await request(app)
        .patch(`/api/v1/community/reports/${reportId}`)
        .set('x-dev-user-id', 'user-bob')
        .send({ description: 'Tampered by Bob' });
      expect(patchRes.status).toBe(403);
      expect(patchRes.body.error.code).toBe('FORBIDDEN');
    });

    it('isolates user-scoped resources between users', async () => {
      const locRes = await request(app)
        .post('/api/v1/locations')
        .set('x-dev-user-id', 'user-alice')
        .send({
          name: 'Alice Home',
          city: 'Delhi',
          country: 'India',
          latitude: 28.61,
          longitude: 77.2,
        });
      expect(locRes.status).toBe(201);
      const locId = locRes.body.location.id;

      const bobPatch = await request(app)
        .patch(`/api/v1/locations/${locId}`)
        .set('x-dev-user-id', 'user-bob')
        .send({ name: 'Hijacked' });
      expect(bobPatch.status).toBe(404);
    });
  });

  describe('Input Validation & API Hardening', () => {
    it('rejects encoded path traversal in :id route params', async () => {
      const res = await request(app).patch('/api/v1/locations/..%2Fprofile').send({ name: 'X' });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_ID');
    });

    it('rejects non-HTTPS imageUrl in community reports', async () => {
      const res = await request(app).post('/api/v1/community/reports').send({
        type: 'other',
        locationName: 'Test Area',
        latitude: 28.61,
        longitude: 77.2,
        description: 'Testing image URL validation.',
        imageUrl: 'http://insecure.example.com/img.png',
      });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects invalid coordinates and invalid AQI standard', async () => {
      const badCoords = await request(app).get('/api/v1/air-quality/current?lat=999&lon=77');
      expect(badCoords.status).toBe(400);

      const badStd = await request(app).get('/api/v1/air-quality/current?lat=28&lon=77&standard=INVALID');
      expect(badStd.status).toBe(400);
    });

    it('returns JSON 404 for unknown API endpoints', async () => {
      const res = await request(app).get('/api/v1/does-not-exist');
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('Security Headers & Information Disclosure', () => {
    it('sets security headers and removes x-powered-by', async () => {
      const res = await request(app).get('/health');
      expect(res.status).toBe(200);
      expect(res.headers['x-powered-by']).toBeUndefined();
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['content-security-policy']).toContain("frame-ancestors 'none'");
      expect(res.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
      expect(res.headers['permissions-policy']).toContain('camera=()');
    });

    it('redacts internal details from /health in production', async () => {
      env.NODE_ENV = 'production';
      const res = await request(app).get('/health');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
      expect(res.body.firebaseError).toBeUndefined();
      expect(res.body.devAuthBypass).toBeUndefined();
    });
  });
});
