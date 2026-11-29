import type { NextFunction, Request, Response } from 'express';
import { getFirebaseAuth, isFirebaseReady } from '../config/firebase.js';
import { env } from '../config/env.js';
import { sendError } from '../utils/errors.js';
import { SAFE_ID_REGEX } from '../utils/validation.js';

export interface AuthenticatedRequest extends Request {
  user?: {
    uid: string;
    email: string;
    name?: string;
  };
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

  if (!isFirebaseReady() && env.DEV_AUTH_BYPASS && env.NODE_ENV !== 'production') {
    const rawDevUid = req.headers['x-dev-user-id'];
    const devUid = typeof rawDevUid === 'string' && rawDevUid.length > 0 ? rawDevUid : 'dev-user-1';
    if (!SAFE_ID_REGEX.test(devUid)) {
      sendError(res, 400, 'INVALID_ID', 'Invalid x-dev-user-id header format.');
      return;
    }
    req.user = {
      uid: devUid,
      email: 'dev@airwise.local',
      name: 'AirWise Dev User',
    };
    next();
    return;
  }

  if (!token) {
    sendError(res, 401, 'UNAUTHORIZED', 'Authentication token is required.');
    return;
  }

  try {
    const decoded = await getFirebaseAuth().verifyIdToken(token, true);
    req.user = {
      uid: decoded.uid,
      email: decoded.email || '',
      name: decoded.name,
    };
    next();
  } catch {
    sendError(res, 401, 'INVALID_TOKEN', 'Authentication token is invalid or expired.');
  }
}
