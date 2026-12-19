import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { config } from './config.js';
import { requestLogger } from './lib/logger.js';
import { errorHandler, notFound } from './middleware/errors.js';
import { globalLimiter } from './middleware/rateLimits.js';
import authRoutes from './routes/auth.js';
import dataRoutes from './routes/data.js';
import meRoutes from './routes/me.js';
import providerRoutes from './routes/providers.js';
import { DataService } from './services/dataService.js';

export function createApp() {
  const app = express();
  const dataService = new DataService(config.DATA_DIR);

  app.disable('x-powered-by');
  app.set('trust proxy', config.TRUST_PROXY);

  app.use(requestLogger);
  app.use(helmet());
  app.use(
    cors({
      origin: config.FRONTEND_ORIGIN,
      credentials: true,
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    })
  );
  app.use(globalLimiter);
  app.use(express.json({ limit: '10kb' }));
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      sample_data: Boolean(dataService.meta?.sample),
    });
  });

  app.use('/api', dataRoutes(dataService));
  app.use('/api/auth', authRoutes());
  app.use('/api/me', meRoutes());
  app.use('/api/providers', providerRoutes());

  app.use(notFound);
  app.use(errorHandler);

  return app;
}