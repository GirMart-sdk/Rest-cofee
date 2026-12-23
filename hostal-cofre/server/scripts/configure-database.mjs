import { PrismaClient } from '@prisma/client'
import dotenv from 'dotenv'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const envFile = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../.env')

try {
  const original = fs.readFileSync(envFile, 'utf8')
  const configured = dotenv.parse(original).DATABASE_URL
  const url = new URL(configured)
  if (process.argv.includes('--defaults')) {
    console.log(
      JSON.stringify({
        host: url.hostname,
        port: url.port || '5432',
        username: decodeURIComponent(url.username),
        database: decodeURIComponent(url.pathname.slice(1)),
      }),
    )
  } else {
    if (process.env.DATABASE_URL && process.env.DATABASE_URL !== configured) {
      throw new Error(
        'Una variable DATABASE_URL del proceso reemplaza .env. Abre una terminal limpia antes de configurar.',
      )
    }
    let input = ''
    for await (const chunk of process.stdin) input += chunk
    const fields = JSON.parse(input)
    for (const [field, label] of Object.entries({
      host: 'host',
      username: 'usuario PostgreSQL',
      database: 'base de datos',
    })) {
      if (
        typeof fields[field] !== 'string' ||
        !fields[field].trim() ||
        /[\r\n]/.test(fields[field])
      ) {
        throw new Error(`Campo invalido: ${label}. Vuelve a ejecutar el asistente.`)
      }
    }
    if (!/^\d+$/.test(fields.port) || Number(fields.port) < 1 || Number(fields.port) > 65535) {
      throw new Error('Campo invalido: puerto. Usa un numero entre 1 y 65535.')
    }
    if (typeof fields.password !== 'string' || !fields.password.length) {
      throw new Error(
        'Campo invalido: clave vacia. Escribe la clave PostgreSQL aunque no aparezcan caracteres.',
      )
    }
    if (process.argv.includes('--validate-only')) {
      console.log('OK: Campos recibidos correctamente. No se conecto ni se modifico .env.')
      process.exit(0)
    }
    url.hostname = fields.host
    url.port = fields.port
    url.username = encodeURIComponent(fields.username)
    url.password = encodeURIComponent(fields.password)
    url.pathname = '/' + encodeURIComponent(fields.database)
    const checkUrl = new URL(url)
    checkUrl.searchParams.set('connect_timeout', '5')
    checkUrl.searchParams.set('pool_timeout', '5')
    const db = new PrismaClient({ datasources: { db: { url: checkUrl.toString() } } })
    try {
      await db.$queryRaw`SELECT 1`
    } catch {
      throw new Error(
        'La conexion no fue aceptada. Comprueba usuario, clave, host y base. .env no se modifico.',
      )
    } finally {
      await db.$disconnect().catch(() => {})
    }
    if (fs.readFileSync(envFile, 'utf8') !== original) {
      throw new Error(
        '.env cambio durante la comprobacion; vuelve a intentarlo. No se sobrescribio.',
      )
    }
    const setting = 'DATABASE_URL=' + JSON.stringify(url.toString())
    const pattern = /^[ \t]*(?:export[ \t]+)?DATABASE_URL[ \t]*=.*$/gm
    const updated = pattern.test(original)
      ? original.replace(pattern, () => setting)
      : original + '\n' + setting + '\n'
    fs.writeFileSync(envFile, updated, 'utf8')
    console.log('OK: Conexion SQL validada. Solo DATABASE_URL se actualizo en .env.')
    console.log('No se cambiaron usuarios, claves de PostgreSQL, tablas ni datos.')
    console.log('Continua con npm run doctor y npm start.')
  }
} catch (error) {
  // Only our own errors may be printed; parser/provider errors could contain secrets.
  const safe = [
    'Una variable DATABASE_URL',
    'Campo invalido:',
    'La conexion no fue aceptada',
    '.env cambio',
  ].some((prefix) => error?.message?.startsWith(prefix))
  console.error(
    safe
      ? error.message
      : 'No se pudo preparar la configuracion. Revisa el archivo .env y sus permisos.',
  )
  process.exitCode = 1
}
