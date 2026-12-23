import 'dotenv/config'
import { z } from 'zod'

const env = z
  .object({
    APP_MODE: z.enum(['local', 'public']).default('local'),
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3001),
    DATABASE_URL: z
      .string()
      .url()
      .refine((value) => /^postgres(ql)?:/.test(value)),
    CORS_ORIGIN: z.string().url().default('http://localhost:5173'),
    WOMPI_MODE: z.enum(['sandbox', 'production']).default('sandbox'),
    WOMPI_ENABLED: z.enum(['true', 'false']).default('false'),
    HOST: z.string().default('0.0.0.0'),
    RESERVATION_OPEN_TIME: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
      .default('12:00'),
    RESERVATION_CLOSE_TIME: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
      .default('23:00'),
  })
  .parse(process.env)

if (env.RESERVATION_CLOSE_TIME <= env.RESERVATION_OPEN_TIME)
  throw new Error('Reservation closing time must be after opening time')
if (
  env.APP_MODE === 'public' &&
  env.NODE_ENV === 'production' &&
  !env.CORS_ORIGIN.startsWith('https://')
)
  throw new Error('CORS_ORIGIN must use HTTPS in production')
if (env.WOMPI_ENABLED === 'true') {
  if (env.NODE_ENV === 'production' && !/^https:\/\//.test(process.env.WOMPI_WEBHOOK_URL || ''))
    throw new Error('Wompi requires a publicly reachable HTTPS webhook URL')
  const prefix = env.WOMPI_MODE === 'production' ? 'pub_prod_' : 'pub_test_'
  if (
    !process.env.WOMPI_PUBLIC_KEY?.startsWith(prefix) ||
    !process.env.WOMPI_INTEGRITY_SECRET ||
    !process.env.WOMPI_EVENTS_SECRET
  )
    throw new Error('Wompi requires matching public key, integrity secret and events secret')
  if (env.NODE_ENV === 'production' && env.WOMPI_MODE !== 'production')
    throw new Error('Disable Wompi or configure production payments')
}

if (process.env.TEST_INSTANCE === 'e2e' && !new URL(env.DATABASE_URL).pathname.endsWith('_test'))
  throw new Error('E2E requires an isolated _test database')

const JWT_MIN_LENGTH = 32

const voicePilotEnabled = process.env.VOICE_PILOT_ENABLED === 'true'
if (voicePilotEnabled) {
  const target = new URL(env.DATABASE_URL)
  if (
    env.NODE_ENV !== 'development' ||
    env.HOST !== '127.0.0.1' ||
    target.hostname !== '127.0.0.1' ||
    target.port !== '55440' ||
    target.pathname !== '/coffee_th_voice_test'
  ) {
    throw new Error(
      'El piloto de voz exige desarrollo, loopback y la base aislada coffee_th_voice_test:55440. Usa npm run dev:voice.',
    )
  }
}
const JWT_PLACEHOLDER_PATTERN =
  /change[-_\s]?me|your[-_\s]?(secret|password|key)|reemplaza|cambia[-_\s]?esta|placeholder|example[-_\s]?(secret|key)|tu[-_\s]?clave|test[-_\s]?secret/i

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET || ''

  if (!secret || secret === 'fallback-secret') {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        "[FATAL] JWT_SECRET must be set in production. Generate one with: node -e \"console.log(require('crypto').randomBytes(64).toString('hex'))\"",
      )
    }
    console.warn('[SECURITY] Using default JWT_SECRET — NOT secure for production!')
  }

  if (JWT_PLACEHOLDER_PATTERN.test(secret)) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        "[FATAL] JWT_SECRET looks like a template/placeholder value. Generate a real one with: node -e \"console.log(require('crypto').randomBytes(64).toString('hex'))\"",
      )
    }
    console.warn('[SECURITY] JWT_SECRET looks like a placeholder — NOT secure for production!')
  }

  if (secret.length < JWT_MIN_LENGTH) {
    throw new Error(
      `[FATAL] JWT_SECRET must be at least ${JWT_MIN_LENGTH} characters. Current length: ${secret.length}`,
    )
  }

  return secret
}

export const config = {
  voicePilotEnabled,
  port: env.PORT,
  host: env.HOST,
  nodeEnv: env.NODE_ENV,
  appMode: env.APP_MODE,
  secureCookies: env.CORS_ORIGIN.startsWith('https://'),
  jwtSecret: getJwtSecret(),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  corsOrigin: new URL(env.CORS_ORIGIN).origin,
  wompi: {
    enabled: env.WOMPI_ENABLED === 'true',
    integritySecret: process.env.WOMPI_INTEGRITY_SECRET || '',
    mode: (process.env.WOMPI_MODE === 'production' ? 'production' : 'sandbox') as
      'production' | 'sandbox',
    publicKey: process.env.WOMPI_PUBLIC_KEY || '',
    privateKey: process.env.WOMPI_PRIVATE_KEY || '',
    eventsSecret: process.env.WOMPI_EVENTS_SECRET || '',
    baseUrl:
      process.env.WOMPI_BASE_URL ||
      (process.env.WOMPI_MODE === 'production'
        ? 'https://production.wompi.co/v1'
        : 'https://sandbox.wompi.co/v1'),
  },
  whatsapp: {
    phone: process.env.WHATSAPP_PHONE || '',
    apiToken: process.env.WHATSAPP_API_TOKEN || '',
    phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || '',
    apiVersion: process.env.WHATSAPP_API_VERSION || '',
  },
  adminEmail: process.env.ADMIN_EMAIL || '',
  adminPassword: process.env.ADMIN_PASSWORD || '',
  clientEmail: process.env.CLIENT_EMAIL || '',
  clientPassword: process.env.CLIENT_PASSWORD || '',
  restaurant: {
    name: process.env.RESTAURANT_NAME || 'Coffee TH',
    nit: process.env.RESTAURANT_NIT || '',
    phone: process.env.RESTAURANT_PHONE || '',
    address: process.env.RESTAURANT_ADDRESS || '',
    hours: process.env.RESTAURANT_HOURS || '',
    email: process.env.RESTAURANT_EMAIL || '',
    reservationOpen: env.RESERVATION_OPEN_TIME,
    reservationClose: env.RESERVATION_CLOSE_TIME,
  },
  email: { apiKey: process.env.RESEND_API_KEY || '', from: process.env.MAIL_FROM || '' },
  lockout: {
    maxAttempts: parseInt(process.env.LOCKOUT_MAX_ATTEMPTS || '5'),
    windowMs: parseInt(process.env.LOCKOUT_WINDOW_MS || '900000'), // 15 min
    lockoutMs: parseInt(process.env.LOCKOUT_DURATION_MS || '900000'), // 15 min
    ipMaxAttempts: parseInt(process.env.LOCKOUT_IP_MAX_ATTEMPTS || '10'),
  },
}
