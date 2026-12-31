import compression from 'compression';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import mongoose from 'mongoose';
import morgan from 'morgan';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from './config/env.js';
import { invalidateCache } from './utils/cache.js';
import { requireAuth, requireCustomer, requireStaff } from './middleware/auth.js';
import { errorHandler, notFound } from './middleware/error.js';
import { uploadRoot } from './middleware/upload.js';
import accountRoutes from './routes/account.js';
import adminCatalogRoutes from './routes/adminCatalog.js';
import adminInventoryRoutes from './routes/adminInventory.js';
import adminMiscRoutes from './routes/adminMisc.js';
import adminOrderRoutes from './routes/adminOrders.js';
import adminReturnRoutes from './routes/adminReturns.js';
import authRoutes from './routes/auth.js';
import catalogRoutes from './routes/catalog.js';
import orderRoutes from './routes/orders.js';
import posRoutes from './routes/pos.js';
import returnRoutes from './routes/returns.js';
import { courierWebhook, razorpayWebhook, shipwayWebhook } from './routes/webhooks.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', env.trustProxy);
  app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: false }));
  app.use(compression());
  const allowedOrigins = new Set(env.nodeEnv === 'production' ? env.clientOrigins : [...env.clientOrigins, 'http://localhost:5173']);
  app.use(
    cors({
      origin(origin, cb) {
        if (!origin) return cb(null, true);
        const clean = origin.replace(/\/+$/, '');
        return cb(null, allowedOrigins.has('*') || allowedOrigins.has(clean));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    }),
  );
  app.post('/api/webhooks/razorpay', express.raw({ type: '*/*', limit: '1mb' }), razorpayWebhook);
  app.use(express.json({ limit: '2mb' }));
  // Courier tracking webhook endpoints (Shipway forward & reverse returns).
  app.post('/api/webhooks/courier', courierWebhook);
  app.post('/api/webhooks/shipway', shipwayWebhook);
  if (env.nodeEnv !== 'test') app.use(morgan('dev'));
  app.use('/uploads', express.static(uploadRoot, { maxAge: '30d', fallthrough: false }));

  const api = express.Router();
  api.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: env.nodeEnv === 'test' ? 100000 : 5000, standardHeaders: true, legacyHeaders: false }));
  api.get('/health', (_req, res) => res.json({ ok: true }));
  api.get('/health/ready', (_req, res) => {
    const ready = mongoose.connection.readyState === 1;
    res.status(ready ? 200 : 503).json({ ok: ready, mongo: ready ? 'connected' : 'unavailable' });
  });
  api.use('/auth', authRoutes);
  api.use('/shop', catalogRoutes);
  api.use('/account', requireAuth, requireCustomer, accountRoutes);
  api.use('/orders', requireAuth, requireCustomer, orderRoutes);
  api.use('/returns', requireAuth, requireCustomer, returnRoutes);
  const invalidateShopOnWrite = (req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.on('finish', () => {
        if (res.statusCode < 400) {
          invalidateCache('shop:');
          invalidateCache('auth:role:');
        }
      });
    }
    next();
  };
  api.use('/admin/catalog', requireAuth, requireStaff, invalidateShopOnWrite, adminCatalogRoutes);
  api.use('/admin/orders', requireAuth, requireStaff, adminOrderRoutes);
  api.use('/admin/returns', requireAuth, requireStaff, adminReturnRoutes);
  api.use('/admin/inventory', requireAuth, requireStaff, invalidateShopOnWrite, adminInventoryRoutes);
  api.use('/admin/pos', requireAuth, requireStaff, posRoutes);
  api.use('/admin', requireAuth, requireStaff, invalidateShopOnWrite, adminMiscRoutes);
  api.use(notFound);
  app.use('/api', api);

  // src/app.ts in dev, dist/src/app.js when compiled.
  const here = path.dirname(fileURLToPath(import.meta.url));
  const clientDist = [path.resolve(here, '../../client/dist'), path.resolve(here, '../../../client/dist')].find((d) => fs.existsSync(path.join(d, 'index.html'))) ?? '';
  if (env.nodeEnv === 'production' && clientDist) {
    app.use(express.static(clientDist));
    app.get(/^\/(?!api\/|uploads\/).*/, (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
  } else {
    app.get('/', (_req, res) => res.json({ ok: true, service: 'worldofunity-api', health: '/api/health' }));
  }

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
