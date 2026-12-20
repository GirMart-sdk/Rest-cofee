import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'

const server = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const envFile = process.argv.find((arg) => arg.startsWith('--env='))?.slice(6) || path.join(server, '.env')
const env = { ...dotenv.parse(fs.readFileSync(envFile)), ...process.env }
const strict = process.argv.includes('--release')
let errors = 0
function check(ok, label, required = true) {
  console.log(`${ok ? 'OK' : required ? 'ERROR' : 'PENDIENTE'}: ${label}`)
  if (!ok && required) errors++
}
check(Number(process.versions.node.split('.')[0]) >= 22, 'Node.js 22 o superior')
check(env.NODE_ENV === 'production', 'NODE_ENV=production', strict)
check(env.JWT_SECRET?.length >= 32 && !/change.me|reemplaza|placeholder/i.test(env.JWT_SECRET), 'JWT_SECRET configurado sin valor de plantilla')
let origin
try { origin = new URL(env.CORS_ORIGIN) } catch {}
check(Boolean(origin && ['http:', 'https:'].includes(origin.protocol)), 'Origen de la aplicación válido')
if (env.APP_MODE === 'public') check(origin?.protocol === 'https:', 'HTTPS para acceso público')
else check(true, 'Modo local: no requiere dominio')
check(/^postgres(ql)?:\/\//.test(env.DATABASE_URL || ''), 'Conexión PostgreSQL configurada')
check(fs.existsSync(path.join(server, 'dist/index.js')), 'Servidor compilado', strict)
check(fs.existsSync(path.join(server, '../client/dist/index.html')), 'Interfaz compilada', strict)
const wompi = env.WOMPI_ENABLED === 'true'
if (wompi) {
  check(env.WOMPI_MODE === 'production' || !strict, 'Wompi en producción para dinero real')
  check(Boolean(env.WOMPI_PUBLIC_KEY?.startsWith(env.WOMPI_MODE === 'production' ? 'pub_prod_' : 'pub_test_') && env.WOMPI_INTEGRITY_SECRET && env.WOMPI_EVENTS_SECRET), 'Credenciales completas de Wompi')
  check(/^https:\/\//.test(env.WOMPI_WEBHOOK_URL || ''), 'URL HTTPS pública para confirmaciones Wompi')
} else check(true, 'Wompi desactivado hasta configurar sus credenciales y webhook')
const whatsapp = Boolean(env.WHATSAPP_API_TOKEN || env.WHATSAPP_PHONE_NUMBER_ID)
if (whatsapp) check(Boolean(env.WHATSAPP_API_TOKEN && env.WHATSAPP_PHONE_NUMBER_ID && /^v\d+\.0$/.test(env.WHATSAPP_API_VERSION || '') && /^\d{10,15}$/.test(env.WHATSAPP_PHONE || '')), 'WhatsApp automático: credenciales, versión y teléfono completos')
else check(true, 'WhatsApp automático desactivado; envío manual opcional')
for (const key of ['RESTAURANT_NIT', 'RESTAURANT_ADDRESS', 'RESTAURANT_PHONE', 'RESTAURANT_EMAIL', 'RESTAURANT_HOURS']) check(Boolean(env[key]), `${key} configurado`, false)
check(Boolean(env.RESEND_API_KEY && env.MAIL_FROM), 'Correo de recuperación configurado (alternativa: administrador)', false)
check(Boolean(env.BACKUP_MIRROR_DIR), 'Segunda ubicación de respaldo configurada', false)
console.log(`Resultado: ${errors} error(es) que impiden la verificación.`)
process.exitCode = errors ? 1 : 0
