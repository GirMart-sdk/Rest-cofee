import { PrismaClient } from '@prisma/client'
import dotenv from 'dotenv'
import path from 'node:path'
import net from 'node:net'
import { fileURLToPath } from 'node:url'

const server = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
dotenv.config({ path: path.join(server, '.env'), quiet: true })

export async function checkDatabase() {
  let url
  try {
    url = new URL(process.env.DATABASE_URL)
    if (!['postgres:', 'postgresql:'].includes(url.protocol)) throw new Error()
  } catch {
    console.error('ERROR: DATABASE_URL no esta configurada con una URL PostgreSQL valida.')
    return false
  }

  try {
    await new Promise((resolve, reject) => {
      const socket = net.createConnection({ host: url.hostname, port: Number(url.port || 5432) })
      socket.setTimeout(3000)
      socket.once('connect', () => {
        socket.destroy()
        resolve()
      })
      socket.once('timeout', () => {
        socket.destroy()
        reject(new Error('Database connection timeout'))
      })
      socket.once('error', reject)
    })
  } catch {
    console.error('ERROR: PostgreSQL no responde en el host y puerto configurados.')
    console.error('Comprueba su servicio con Get-Service *postgres* y el destino de DATABASE_URL.')
    console.error(
      'Inicia solo el servicio de esta instalacion desde PowerShell como administrador.',
    )
    return false
  }

  // Bound the check without displaying credentials or changing the persisted URL.
  url.searchParams.set('connect_timeout', '5')
  url.searchParams.set('pool_timeout', '5')
  const db = new PrismaClient({ datasources: { db: { url: url.toString() } } })
  try {
    await db.$queryRaw`SELECT 1`
    const [schema] = await db.$queryRaw`
      SELECT to_regclass('public."MenuItem"') IS NOT NULL
        AND to_regclass('public."RefreshToken"') IS NOT NULL AS ready
    `
    if (!schema?.ready) {
      console.error('ERROR: PostgreSQL responde, pero faltan tablas de Coffee TH.')
      console.error(
        'Revisa la base configurada y las migraciones con un respaldo previo. No se modificaron datos.',
      )
      return false
    }
    console.log('OK: PostgreSQL disponible y tablas principales encontradas.')
    return true
  } catch (error) {
    // Prisma messages can contain connection details; report only known codes.
    const code = error?.errorCode || error?.code
    const message = typeof error?.message === 'string' ? error.message : ''
    if (code === 'P1000' || /authentication failed|password authentication failed/i.test(message)) {
      console.error(
        'ERROR: PostgreSQL rechazo las credenciales. Revisa DATABASE_URL sin compartir su contenido.',
      )
      console.error('Desde la raiz: npm run db:configure (solicita la clave de forma oculta).')
    } else if (code === 'P1003' || /database .* does not exist/i.test(message)) {
      console.error(
        'ERROR: La base configurada no existe. Confirma el destino antes de crear o restaurar datos.',
      )
    } else if (code === 'P1001' || code === 'P1002') {
      console.error(
        'ERROR: PostgreSQL no responde. Comprueba que su servicio este iniciado y que el host y puerto sean correctos.',
      )
    } else {
      console.error(
        'ERROR: No se pudo verificar PostgreSQL. Revisa servicio, credenciales y esquema.',
      )
    }
    return false
  } finally {
    await db.$disconnect().catch(() => {})
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = (await checkDatabase()) ? 0 : 1
}
