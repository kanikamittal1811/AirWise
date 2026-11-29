import { beforeEach, describe, expect, it } from 'vitest';
import { env } from '../config/env.js';
import {
  clearDevStoreForTesting,
  dbGet,
  dbPush,
  dbQueryLast,
  dbRemove,
  dbSet,
  dbUpdate,
} from '../services/firebase/database.js';

describe('Firebase Realtime Database data access layer', () => {
  beforeEach(() => {
    clearDevStoreForTesting();
    env.DEV_AUTH_BYPASS = true;
    env.NODE_ENV = 'test';
  });

  it('reads and writes user preferences and dashboard config', async () => {
    expect(await dbGet('users/u1/preferences')).toBeNull();

    await dbSet('users/u1/preferences', {
      preferredAQIStandard: 'EU',
      preferredUnits: 'metric',
    });
    const prefs = await dbGet<{ preferredAQIStandard: string }>('users/u1/preferences');
    expect(prefs?.preferredAQIStandard).toBe('EU');

    await dbUpdate('users/u1/preferences', { preferredUnits: 'imperial' });
    const updated = await dbGet<{ preferredUnits: string }>('users/u1/preferences');
    expect(updated?.preferredUnits).toBe('imperial');
  });

  it('isolates user data by UID path', async () => {
    await dbSet('users/user-a/locations/loc1', { name: 'City A', latitude: 10, longitude: 10 });
    await dbSet('users/user-b/locations/loc1', { name: 'City B', latitude: 20, longitude: 20 });

    const a = await dbGet<{ name: string }>('users/user-a/locations/loc1');
    const b = await dbGet<{ name: string }>('users/user-b/locations/loc1');
    expect(a?.name).toBe('City A');
    expect(b?.name).toBe('City B');
  });

  it('pushes, queries last N records in order, and removes records', async () => {
    const k1 = await dbPush('users/u1/indoorMeasurements', { room: 'Kitchen', measuredAt: 100 });
    await dbPush('users/u1/indoorMeasurements', { room: 'Bedroom', measuredAt: 300 });
    await dbPush('users/u1/indoorMeasurements', { room: 'Living', measuredAt: 200 });

    const latestTwo = await dbQueryLast<{ room: string; measuredAt: number }>(
      'users/u1/indoorMeasurements',
      'measuredAt',
      2
    );
    expect(latestTwo.map((x) => x.room)).toEqual(['Bedroom', 'Living']);

    await dbRemove(`users/u1/indoorMeasurements/${k1}`);
    expect(await dbGet(`users/u1/indoorMeasurements/${k1}`)).toBeNull();
  });

  it('throws FIREBASE_NOT_CONFIGURED when bypass is disabled and Firebase is unconfigured', async () => {
    env.DEV_AUTH_BYPASS = false;
    await expect(dbGet('users/u1/profile')).rejects.toThrow(/not configured/i);
  });
});
