import { z } from 'zod';
import { AppError } from './errors.js';

export const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export const safeIdSchema = z
  .string()
  .regex(SAFE_ID_REGEX, 'Identifier must be 1-128 alphanumeric, underscore, or hyphen characters.');

/**
 * Validates a dynamic route or query identifier before using it in a database path.
 */
export function assertSafeId(value: string, label = 'id'): string {
  if (!SAFE_ID_REGEX.test(value)) {
    throw new AppError(400, 'INVALID_ID', `Invalid ${label} format.`);
  }
  return value;
}

/**
 * Defense-in-depth validation for Firebase Realtime Database paths.
 * Rejects path traversal segments and illegal RTDB key characters.
 */
export function assertSafeDbPath(path: string): string {
  const parts = path.split('/').filter(Boolean);
  if (parts.length === 0) {
    throw new AppError(400, 'INVALID_PATH', 'Database path cannot be empty.');
  }
  for (const part of parts) {
    if (part === '.' || part === '..' || /[.#$\[\]\u0000-\u001F\u007F]/.test(part)) {
      throw new AppError(400, 'INVALID_PATH', 'Invalid database path segment.');
    }
  }
  return parts.join('/');
}
