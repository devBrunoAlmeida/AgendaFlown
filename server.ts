import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { appRouter } from './server/routes';
import { apiGeneralLimiter } from './server/middlewares/rateLimiter';
import { notificationsService } from './server/modules/notifications/notifications.service';
import { db } from './server/db';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const WEAK_SECRETS = new Set([
  '123456',
  '12345678',
  'password',
  'secret',
  'changeme',
  'sua_chave_evolution_api',
  'sua_global_api_key_evolution',
  'substitua_por_uma_chave_secreta_segura_24_chars',
  'your_production_jwt_secret_here_min_24_chars',
  'gere_um_segredo_jwt_forte_com_no_minimo_24_caracteres',
  'gere_uma_chave_secreta_forte_para_evolution_api',
]);

function validateProductionEnv(): void {
  const jwtSecret = (process.env.JWT_SECRET || '').trim();
  if (!jwtSecret || jwtSecret.length < 24 || WEAK_SECRETS.has(jwtSecret.toLowerCase())) {
    console.error(
      '[FATAL SECURITY] Em produção (NODE_ENV=production), a variável JWT_SECRET é obrigatória e deve ter no mínimo 24 caracteres fortes.'
    );
    process.exit(1);
  }

  const evolutionApiKey = (process.env.EVOLUTION_API_KEY || '').trim();
  if (
    !evolutionApiKey ||
    evolutionApiKey.length < 8 ||
    WEAK_SECRETS.has(evolutionApiKey.toLowerCase())
  ) {
    console.error(
      '[FATAL SECURITY] Em produção (NODE_ENV=production), a variável EVOLUTION_API_KEY é obrigatória e não pode conter valores fracos ou padrão (ex: "123456").'
    );
    process.exit(1);
  }
}

async function startServer() {
  const isProduction = process.env.NODE_ENV === 'production';

  if (isProduction) {
    validateProductionEnv();
  }

  // Hidrata o estado em memória a partir do PostgreSQL (Prisma) caso o banco já possua dados
  await db.hydrateFromPrisma().catch((err) => {
    console.warn('[AgendaFlow DB] Aviso ao sincronizar cache inicial com PostgreSQL:', err?.message);
  });

  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  // Necessário atrás de proxy reverso (Traefik / Coolify / Dokploy / Cloudflare) para express-rate-limit e IPs reais
  app.set('trust proxy', 1);

  // Hardening de cabeçalhos HTTP (XSS, Clickjacking, MIME-sniffing)
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
    })
  );

  // Configuração restritiva de CORS baseada em FRONTEND_URL
  const allowedOrigins = new Set<string>();
  if (process.env.FRONTEND_URL) {
    process.env.FRONTEND_URL.split(',').forEach((o) => {
      const clean = o.trim().replace(/\/+$/, '');
      if (clean) allowedOrigins.add(clean);
    });
  }
  if (!isProduction) {
    allowedOrigins.add(`http://localhost:${PORT}`);
    allowedOrigins.add('http://localhost:3000');
    allowedOrigins.add('http://127.0.0.1:3000');
  }

  app.use(
    cors({
      origin: (origin, callback) => {
        const cleanOrigin = origin ? origin.replace(/\/+$/, '') : '';
        if (!origin || allowedOrigins.has(cleanOrigin)) {
          callback(null, true);
          return;
        }
        callback(new Error('Origem bloqueada pela política de CORS do AgendaFlow.'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  // Limite estrito de tamanho no payload JSON (100kb) contra ataques de exaustão de memória
  app.use(express.json({ limit: '100kb' }));

  // Mount Layered Architecture REST API routes with global rate limiter
  app.use('/api', apiGeneralLimiter, appRouter);

  // Start automatic WhatsApp reminder scheduler (Evolution API v2 - checks every 10 minutes)
  notificationsService.startReminderScheduler();

  if (!isProduction) {
    // In development: mount Vite dev server as middleware
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        host: '0.0.0.0',
        port: PORT,
        watch: {
          ignored: ['**/data/**', '**/prisma/**', '**/*.db'],
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // In production: serve prebuilt static assets from dist/
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));

    // Fallback SPA apenas para rotas que NÃO comecem com /api
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) {
        next();
        return;
      }
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `[AgendaFlow Pro Monolith] Server running on port ${PORT} (env: ${
        isProduction ? 'production' : 'development'
      })`
    );
  });
}

startServer().catch((err) => {
  console.error('[AgendaFlow Pro Monolith] Server startup error:', err);
  process.exit(1);
});
