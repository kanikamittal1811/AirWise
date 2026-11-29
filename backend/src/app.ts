import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { env } from './config/env.js';
import { getFirebaseInitError, isFirebaseReady } from './config/firebase.js';
import { errorHandler } from './middleware/errorHandler.js';
import { activityRouter } from './modules/activities/activityRoutes.js';
import { aiRouter } from './modules/ai/aiRoutes.js';
import { airQualityRouter } from './modules/air-quality/airQualityRoutes.js';
import { alertRouter } from './modules/alerts/alertRoutes.js';
import { communityRouter } from './modules/community/communityRoutes.js';
import { dashboardRouter } from './modules/dashboard/dashboardRoutes.js';
import { exposureRouter } from './modules/exposure/exposureRoutes.js';
import { familyRouter } from './modules/family/familyRoutes.js';
import { indoorRouter } from './modules/indoor-measurements/indoorRoutes.js';
import { locationRouter } from './modules/locations/locationRoutes.js';
import { routePlannerRouter } from './modules/routes/routePlannerRoutes.js';
import { userRouter } from './modules/users/userRoutes.js';
import { weatherRouter } from './modules/weather/weatherRoutes.js';

export function createApp() {
  const app = express();

  if (process.env.VERCEL || env.NODE_ENV === 'production') {
    app.set('trust proxy', 1);
  }
  app.disable('x-powered-by');
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'none'"],
          frameAncestors: ["'none'"],
        },
      },
      hsts: {
        maxAge: 31536000,
        includeSubDomains: true,
      },
      referrerPolicy: {
        policy: 'strict-origin-when-cross-origin',
      },
    })
  );
  app.use((_req, res, next) => {
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self)');
    next();
  });

  const allowedHeaders =
    env.NODE_ENV === 'production'
      ? ['Content-Type', 'Authorization']
      : ['Content-Type', 'Authorization', 'x-dev-user-id'];

  const corsOrigins = env.CORS_ORIGIN.split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (process.env.VERCEL_URL) {
    corsOrigins.push(`https://${process.env.VERCEL_URL}`);
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    corsOrigins.push(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  }

  app.use(
    cors({
      origin: corsOrigins,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
  });

  const aiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many AI requests. Please wait a minute before trying again.',
      },
    },
  });

  app.get('/health', (_req, res) => {
    if (env.NODE_ENV === 'production') {
      res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
      });
      return;
    }
    res.json({
      status: 'ok',
      firebaseReady: isFirebaseReady(),
      firebaseError: getFirebaseInitError(),
      geminiConfigured: Boolean(env.GEMINI_API_KEY),
      devAuthBypass: env.DEV_AUTH_BYPASS,
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/v1', apiLimiter);
  app.use('/api/v1/ai', aiLimiter);
  app.use('/api/v1/dashboard/ai-personalize', aiLimiter);
  app.use('/api/v1', userRouter);
  app.use('/api/v1/locations', locationRouter);
  app.use('/api/v1/air-quality', airQualityRouter);
  app.use('/api/v1/weather', weatherRouter);
  app.use('/api/v1/dashboard', dashboardRouter);
  app.use('/api/v1/activities', activityRouter);
  app.use('/api/v1/indoor-measurements', indoorRouter);
  app.use('/api/v1/ai', aiRouter);
  app.use('/api/v1/family', familyRouter);
  app.use('/api/v1/exposure', exposureRouter);
  app.use('/api/v1/alerts', alertRouter);
  app.use('/api/v1/community', communityRouter);
  app.use('/api/v1/routes', routePlannerRouter);

  app.use('/api', (_req, res) => {
    res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: 'The requested API endpoint does not exist.',
      },
    });
  });

  app.use(errorHandler);
  return app;
}
