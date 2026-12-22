import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import { config } from './config.js';
import { createRequireAuth } from './middleware/auth.js';
import { createLimiters } from './middleware/rateLimit.js';
import { createAuthRouter } from './routes/auth.js';
import { createDuasRouter } from './routes/duas.js';
import { JsonStore } from './services/storage.js';
import { UsageGuard } from './services/usageGuard.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

if (config.trustProxy > 0) {
  app.set('trust proxy', config.trustProxy);
}

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", 'https://challenges.cloudflare.com'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:', 'blob:'],
        connectSrc: ["'self'", 'https://challenges.cloudflare.com'],
        frameSrc: ['https://challenges.cloudflare.com'],
        objectSrc: ["'none'"],
        upgradeInsecureRequests: config.isProd ? [] : null,
      },
    },
    crossOriginEmbedderPolicy: false,
  }),
);

if (!config.isProd) {
  app.use(
    cors({
      origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
      credentials: true,
    }),
  );
}

app.use(cookieParser());
app.use(express.json({ limit: '100kb' }));

const store = new JsonStore(config.dataDir);
const usageGuard = new UsageGuard(store, {
  dailyRequestCap: config.dailyRequestCap,
  dailyTokenCap: config.dailyTokenCap,
});
const requireAuth = createRequireAuth(config.sessionSecret);
const limiters = createLimiters({
  maxProcessPerHour: config.maxProcessPerHour,
  trustCloudflare: config.trustCloudflare,
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'dua-print-studio',
    timestamp: new Date().toISOString(),
  });
});

app.use(
  '/api/auth',
  createAuthRouter({
    usageGuard,
    loginLimiter: limiters.loginLimiter,
  }),
);

app.use(
  '/api',
  createDuasRouter({
    store,
    usageGuard,
    requireAuth,
    processLimiter: limiters.processLimiter,
    apiLimiter: limiters.apiLimiter,
  }),
);

// Serve built frontend in production
if (config.isProd) {
  const clientDist = path.resolve(__dirname, '../../client');
  app.use(express.static(clientDist));
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api/')) {
      res.status(404).json({ error: 'API route not found.' });
      return;
    }
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

// Generic error handler — never leak internals or API keys
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[server] Unhandled error:', err);
  res.status(500).json({ error: 'Something went wrong on the server.' });
});

app.listen(config.port, () => {
  console.log(
    `[server] Dua Print Studio listening on http://localhost:${config.port} (${config.nodeEnv})`,
  );
  console.log(`[server] Data directory: ${config.dataDir}`);
  console.log(
    `[server] Daily caps: ${config.dailyRequestCap} requests / ${config.dailyTokenCap} tokens`,
  );
});
