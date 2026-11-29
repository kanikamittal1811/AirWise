import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { AppError, sendError } from '../utils/errors.js';

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    sendError(res, err.statusCode, err.code, err.message, err.details);
    return;
  }

  if (err instanceof ZodError) {
    sendError(res, 400, 'VALIDATION_ERROR', 'Request validation failed.', err.flatten().fieldErrors);
    return;
  }

  const rawMessage = err instanceof Error ? err.message : 'An unexpected internal error occurred.';
  console.error('[Error]', rawMessage);
  const clientMessage =
    env.NODE_ENV === 'production' ? 'An unexpected internal error occurred.' : rawMessage;
  sendError(res, 500, 'INTERNAL_ERROR', clientMessage);
}
