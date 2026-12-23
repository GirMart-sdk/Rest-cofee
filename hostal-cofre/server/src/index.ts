import { trustedOrigin } from './middleware/origin.js'
import prisma from './db.js'
import { numericJson } from './middleware/json.js'
import { eventBus } from './utils/events.js'
import 'express-async-errors'
import express from 'express'
import http from 'http'
import path from 'path'
import { fileURLToPath } from 'url'
import cors from 'cors'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import { config } from './config/index.js'
import authRoutes from './routes/auth.js'
import menuRoutes from './routes/menu.js'
import orderRoutes from './routes/orders.js'
import reservationRoutes from './routes/reservations.js'
import paymentRoutes from './routes/payments.js'
import shiftRoutes from './routes/shifts.js'
import tableRoutes from './routes/tables.js'
import reportRoutes from './routes/reports.js'
import auditRoutes from './routes/audit.js'
import { errorHandler } from './middleware/errors.js'
import { sanitize } from './middleware/sanitize.js'
import { requestId } from './middleware/requestId.js'
import { requestLogger } from './middleware/requestLogger.js'
import { authenticate, requireAdmin, AuthRequest } from './middleware/auth.js'
import { metrics } from './utils/metrics.js'
import { logger } from './utils/logger.js'
import { cleanupExpiredTokens } from './middleware/tokenBlacklist.js'
import voicePilotRoutes from './routes/voice-pilot.js'
import { stopLocalSpeech } from './services/voice-speech.service.js'
import { swaggerSpec } from './config/swagger.js'
import swaggerUi from 'swagger-ui-express'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

async function main() {
  const app = express()

  // Solo confiamos en proxies (p.ej. Caddy) en producción; en dev X-Forwarded-For no altera req.ip.
  app.set('trust proxy', config.appMode === 'public' ? 1 : false)

  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: config.appMode === 'local' ? 10000 : config.nodeEnv === 'production' ? 300 : 2000,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => {
      if (!req.path.startsWith('/api/')) return true
      if (req.path.startsWith('/api/payments/webhook')) return true
      return false
    },
  })

  if (config.nodeEnv !== 'production') {
    app.use(cors({ origin: config.corsOrigin, credentials: true }))
  }

  app.disable('x-powered-by')
  app.use(numericJson)
  app.use(requestId)
  app.use(requestLogger)

  const isDev = config.nodeEnv !== 'production'
  app.use(
    helmet({
      contentSecurityPolicy: isDev
        ? false
        : {
            directives: {
              defaultSrc: ["'self'"],
              scriptSrc: ["'self'"],
              styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
              imgSrc: ["'self'", 'data:', 'https:'],
              fontSrc: ["'self'", 'https://fonts.gstatic.com'],
              connectSrc: isDev ? ["'self'", 'ws://localhost:3001'] : ["'self'"],
              frameSrc: ["'none'"],
              objectSrc: ["'none'"],
              baseUri: ["'self'"],
              formAction: ["'self'"],
              upgradeInsecureRequests: config.secureCookies ? [] : null,
            },
          },
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: 'same-site' },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      hsts: config.secureCookies ? { maxAge: 31536000, includeSubDomains: true } : false,
      noSniff: true,
      xssFilter: true,
      frameguard: { action: 'deny' },
    }),
  )

  app.use(trustedOrigin)
  app.use(limiter)
  app.use(express.json({ limit: '32kb' }))
  app.use(sanitize)
  if (config.nodeEnv === 'production')
    app.use(
      express.static(path.join(__dirname, '../../client/dist'), {
        index: false,
        setHeaders: (res, file) => {
          res.setHeader(
            'Cache-Control',
            file.includes(`${path.sep}assets${path.sep}`)
              ? 'public, max-age=31536000, immutable'
              : 'no-cache',
          )
        },
      }),
    )

  app.get('/api/live', (_req, res) => res.json({ status: 'ok' }))
  app.get('/api/health', async (_req, res) => {
    try {
      await prisma.$transaction(
        async (tx) => {
          await tx.$executeRawUnsafe("SET LOCAL statement_timeout = '3000'")
          await tx.$queryRaw`SELECT 1`
        },
        { maxWait: 3000, timeout: 4000 },
      )
      res.setHeader('Cache-Control', 'no-store')
      res.json({
        status: 'ok',
        database: 'ok',
        ...(process.env.TEST_INSTANCE === 'e2e' ? { testInstance: true } : {}),
        ...(config.voicePilotEnabled ? { voicePilot: true } : {}),
        timestamp: new Date().toISOString(),
      })
    } catch {
      res.status(503).json({ status: 'unavailable', database: 'unavailable' })
    }
  })

  app.get('/api/config/restaurant', (_req, res) => {
    res.json({
      success: true,
      data: {
        ...config.restaurant,
        whatsappPhone: config.whatsapp.phone,
        onlinePayments: config.wompi.enabled,
        whatsappAutomatic: Boolean(
          config.whatsapp.apiToken && config.whatsapp.phoneNumberId && config.whatsapp.apiVersion,
        ),
      },
    })
  })

  app.use(
    '/api/docs',
    ...(config.nodeEnv === 'production' ? [authenticate, requireAdmin] : []),
    swaggerUi.serve,
    swaggerUi.setup(swaggerSpec, {
      customSiteTitle: 'Coffee TH API Docs',
      customCss: '.swagger-ui .topbar { display: none }',
    }),
  )

  app.get(
    '/api/docs.json',
    ...(config.nodeEnv === 'production' ? [authenticate, requireAdmin] : []),
    (_req, res) => {
      res.setHeader('Content-Type', 'application/json')
      res.send(swaggerSpec)
    },
  )

  app.get('/api/metrics', authenticate, requireAdmin, (req: AuthRequest, res) => {
    res.json({ success: true, data: metrics.snapshot() })
  })

  app.use('/api/auth', authRoutes)
  app.use('/api/voice-pilot', voicePilotRoutes)
  app.use('/api/menu', menuRoutes)
  app.use('/api/orders', orderRoutes)
  app.use('/api/reservations', reservationRoutes)
  app.use('/api/payments', paymentRoutes)
  app.use('/api/shifts', shiftRoutes)
  app.use('/api/tables', tableRoutes)
  app.use('/api/reports', reportRoutes)
  app.use('/api/audit', auditRoutes)

  // Rutas /api no encontradas devuelven JSON (antes del fallback SPA)
  app.use('/api', (_req, res) => {
    res.status(404).json({ success: false, error: 'API route not found' })
  })

  const httpServer = http.createServer(app)

  // Dev: Vite middleware (HMR + SPA routing + static)
  if (config.nodeEnv !== 'production') {
    const { createServer: createViteServer } = await import('vite')
    const react = (await import('@vitejs/plugin-react')).default
    const vite = await createViteServer({
      root: path.resolve(__dirname, '../../client'),
      plugins: [react()],
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '../../client/src'),
        },
      },
      server: {
        middlewareMode: true,
        watch: { ignored: ['**/coverage*/**', '**/test-results/**', '**/.local/**'] },
        hmr: { server: httpServer },
      },
      appType: 'spa',
      configFile: false,
    })
    app.use(vite.middlewares)
  }

  app.use(errorHandler)

  if (config.nodeEnv === 'production') {
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache')
      res.sendFile(path.join(__dirname, '../../client/dist/index.html'))
    })
  }

  let cleanupRunning = false
  const TOKEN_CLEANUP_INTERVAL_MS = 6 * 60 * 60 * 1000

  async function runTokenCleanup() {
    if (cleanupRunning) return
    cleanupRunning = true
    try {
      await cleanupExpiredTokens()
      logger.info('expired refresh tokens cleaned')
    } catch (err) {
      logger.error('token cleanup failed', err as Record<string, unknown>)
    } finally {
      cleanupRunning = false
    }
  }

  void runTokenCleanup()
  const cleanupTimer = setInterval(() => void runTokenCleanup(), TOKEN_CLEANUP_INTERVAL_MS)
  cleanupTimer.unref()

  httpServer.requestTimeout = 30000
  httpServer.headersTimeout = 15000
  httpServer.keepAliveTimeout = 5000
  let stopping = false
  const shutdown = () => {
    if (stopping) return
    stopping = true
    stopLocalSpeech()
    clearInterval(cleanupTimer)
    eventBus.close()
    const deadline = setTimeout(() => process.exit(1), 10000)
    deadline.unref()
    httpServer.close(() => {
      void prisma.$disconnect().then(() => process.exit(0))
    })
    httpServer.closeIdleConnections()
  }
  process.on('SIGTERM', shutdown)
  process.on('SIGINT', shutdown)

  httpServer.listen(config.port, config.host, () => {
    logger.info('server started', {
      port: config.port,
      nodeEnv: config.nodeEnv,
      wompiMode: config.wompi.mode,
      whatsappApiEnabled: config.whatsapp.apiToken && config.whatsapp.phoneNumberId ? true : false,
    })
  })
}

main().catch((error: unknown) => {
  logger.error('server startup failed', {
    message: error instanceof Error ? error.message : 'Unknown error',
  })
  process.exit(1)
})
