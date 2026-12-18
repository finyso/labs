import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import session from 'express-session';
import MongoStore from 'connect-mongo';
import morgan from 'morgan';
import { rateLimit } from 'express-rate-limit';
import env from './config/env.js';
import passport from './config/passport.js';
import authRoutes from './routes/auth.js';
import partRoutes from './routes/parts.js';
import supplierRoutes from './routes/suppliers.js';
import purchaseRoutes from './routes/purchases.js';
import priceChangeRoutes from './routes/priceChanges.js';
import orderRoutes from './routes/orders.js';
import aiRoutes from './routes/ai.js';
import catalogRoutes from './routes/catalog.js';
import { notFound, errorHandler } from './middleware/errors.js';

const here = path.dirname(fileURLToPath(import.meta.url));

export function createApp({ sessionStore } = {}) {
  const app = express();
  app.disable('x-powered-by');
  if (env.isProd) app.set('trust proxy', 1);

  if (!env.isTest) app.use(morgan('dev'));
  app.use(express.json({ limit: '100kb' }));

  app.use(
    session({
      name: 'autoparts.sid',
      secret: env.sessionSecret,
      resave: false,
      saveUninitialized: false,
      store: sessionStore ?? (env.isTest ? undefined : MongoStore.create({ mongoUrl: env.mongoUri, ttl: 7 * 24 * 3600 })),
      cookie: { httpOnly: true, sameSite: 'lax', secure: env.isProd, maxAge: 7 * 24 * 3600 * 1000 },
    }),
  );
  app.use(passport.initialize());
  app.use(passport.session());

  // Ограничение API: анонимным клиентам — в 10 раз меньше запросов, чем авторизованным
  app.use(
    '/api',
    rateLimit({
      windowMs: env.rateLimit.windowMs,
      limit: (req) => (req.isAuthenticated() ? env.rateLimit.authenticated : env.rateLimit.anonymous),
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      message: { message: 'Слишком много запросов. Войдите в аккаунт или повторите позже.' },
    }),
  );

  app.get('/api/health', (req, res) => res.json({ ok: true, time: new Date() }));
  app.use('/api/auth', authRoutes);
  app.use('/api/parts', partRoutes);
  app.use('/api/suppliers', supplierRoutes);
  app.use('/api/purchases', purchaseRoutes);
  app.use('/api/price-changes', priceChangeRoutes);
  app.use('/api/orders', orderRoutes);
  app.use('/api/ai', aiRoutes);
  app.use('/api/catalog', catalogRoutes);
  app.use('/api', notFound);

  // В production сервер сам отдаёт собранный React-клиент (client/dist)
  const dist = path.resolve(here, '../../client/dist');
  if (fs.existsSync(dist)) {
    app.use(express.static(dist));
    app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}
