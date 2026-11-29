import { z } from 'zod';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { dbGet } from '../services/firebase/database.js';
import type { AQIStandard, SavedLocation } from '../types/domain.js';
import { AppError } from './errors.js';
import { assertSafeId } from './validation.js';

const aqiStandardSchema = z.enum(['US', 'IN', 'EU']);

/**
 * Resolves a user's saved location by ID, or falls back to their default/first saved location.
 */
export async function resolveUserLocation(
  uid: string,
  locationId?: string | null
): Promise<SavedLocation> {
  if (locationId) {
    const safeId = assertSafeId(locationId, 'locationId');
    const loc = await dbGet<SavedLocation>(`users/${uid}/locations/${safeId}`);
    if (!loc) {
      throw new AppError(404, 'LOCATION_NOT_FOUND', 'The requested location could not be found.');
    }
    return loc;
  }

  const all = (await dbGet<Record<string, SavedLocation>>(`users/${uid}/locations`)) ?? {};
  const list = Object.values(all);
  const resolved = list.find((l) => l.isDefault) ?? list[0];
  if (!resolved) {
    throw new AppError(400, 'NO_LOCATION_SELECTED', 'Please select or save a location first.');
  }
  return resolved;
}

/**
 * Resolves location coordinates and cache key from query params (locationId or lat/lon)
 * or falls back to the user's default saved location.
 */
export async function resolveRequestLocationParams(req: AuthenticatedRequest): Promise<{
  cacheKey: string;
  name: string;
  latitude: number;
  longitude: number;
  standard: AQIStandard;
}> {
  const uid = req.user!.uid;
  const locationId = req.query.locationId ? String(req.query.locationId) : null;
  const hasLat = req.query.lat !== undefined && req.query.lat !== '';
  const hasLon = req.query.lon !== undefined && req.query.lon !== '';
  const latParam = hasLat ? Number(req.query.lat) : null;
  const lonParam = hasLon ? Number(req.query.lon) : null;
  const rawStandard = req.query.standard ? String(req.query.standard) : 'US';
  const parsedStandard = aqiStandardSchema.safeParse(rawStandard);
  if (!parsedStandard.success) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid AQI standard. Must be US, IN, or EU.');
  }
  const standard = parsedStandard.data;

  if (locationId) {
    const loc = await resolveUserLocation(uid, locationId);
    return {
      cacheKey: loc.id,
      name: loc.name,
      latitude: loc.latitude,
      longitude: loc.longitude,
      standard,
    };
  }

  if (latParam !== null && lonParam !== null) {
    if (
      !Number.isFinite(latParam) ||
      !Number.isFinite(lonParam) ||
      latParam < -90 ||
      latParam > 90 ||
      lonParam < -180 ||
      lonParam > 180
    ) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid latitude or longitude coordinates.');
    }
    const cacheKey = `${latParam.toFixed(2)}_${lonParam.toFixed(2)}`.replace(/\./g, '_');
    const rawName = req.query.name ? String(req.query.name).trim() : 'Selected Location';
    return {
      cacheKey,
      name: (rawName || 'Selected Location').slice(0, 120),
      latitude: latParam,
      longitude: lonParam,
      standard,
    };
  }

  const def = await resolveUserLocation(uid);
  return {
    cacheKey: def.id,
    name: def.name,
    latitude: def.latitude,
    longitude: def.longitude,
    standard,
  };
}
