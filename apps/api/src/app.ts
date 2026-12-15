import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import type { Db } from './db/client';
import { loadUser, requireJson } from './auth';
import { errorHandler, HttpError, requestLog } from './lib/http';
import { authRoutes } from './routes/auth';
import { publicRoutes } from './routes/public';
import { businessRoutes } from './routes/business';
import { adminRoutes } from './routes/admin';

export function createApp(db: Db) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  // Saugumo antraštės (CSP, HSTS, X-Frame-Options ir kt.).
  app.use(helmet({ crossOriginEmbedderPolicy: false }));
  app.use(requestLog);
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  const api = express.Router();
  api.use(requireJson);
  api.use(loadUser(db));
  api.get('/health', (_req, res) => {
    res.json({ ok: true });
  });
  api.use('/auth', authRoutes(db));
  api.use('/public', publicRoutes(db));
  api.use('/business', businessRoutes(db));
  api.use('/admin', adminRoutes(db));
  api.use((_req, _res, next) => next(new HttpError(404, 'Nerasta')));
  api.use(errorHandler);
  app.use('/api', api);

  return app;
}
