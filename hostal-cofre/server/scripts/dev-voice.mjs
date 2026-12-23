import fs from 'node:fs'
import path from 'node:path'
import net from 'node:net'
import { randomBytes } from 'node:crypto'
import { spawnSync, spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'
import { PrismaClient } from '@prisma/client'

const server = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const root = path.resolve(server, '../..')
const local = path.join(root, '.local/voice-pilot')
const data = path.join(local, 'postgres')
const profile = path.join(server, '.env.voice-pilot')
fs.mkdirSync(local, { recursive: true })
const pgBin = process.env.COFFEE_PG_BIN || 'D:/PostgreSQL/bin'
const binary = (name) => path.join(pgBin, name + (process.platform === 'win32' ? '.exe' : ''))

function run(command, args, env = process.env) {
  const result = spawnSync(command, args, { cwd: server, env, stdio: 'inherit', windowsHide: true })
  if (result.error || result.status !== 0)
    throw new Error(
      'Fallo un paso del piloto. Revisa el diagnostico anterior; no se modifico la base operativa.',
    )
}
function isListening(port) {
  return new Promise((resolve) => {
    const socket = net.connect({ host: '127.0.0.1', port })
    socket.setTimeout(1000)
    socket.once('connect', () => {
      socket.destroy()
      resolve(true)
    })
    socket.once('error', () => resolve(false))
    socket.once('timeout', () => {
      socket.destroy()
      resolve(false)
    })
  })
}

try {
  if (!fs.existsSync(binary('initdb')) || !fs.existsSync(binary('pg_ctl'))) {
    throw new Error(
      'No se encontraron initdb y pg_ctl. Define COFFEE_PG_BIN con el directorio bin de PostgreSQL.',
    )
  }
  if (process.argv.includes('--stop')) {
    if (fs.existsSync(path.join(data, 'postmaster.pid')))
      run(binary('pg_ctl'), ['-D', data, '-m', 'fast', '-w', '-t', '20', 'stop'])
    process.exit(0)
  }
  if (!process.argv.includes('--prepare') && (await isListening(3312))) {
    throw new Error(
      'El puerto 3312 ya esta ocupado. Si el piloto ya esta abierto, usa http://127.0.0.1:3312/admin/asistente.',
    )
  }
  if (!fs.existsSync(profile)) {
    if (fs.existsSync(path.join(data, 'PG_VERSION')))
      throw new Error(
        'Existe un cluster de piloto sin su perfil. Recupera .env.voice-pilot; no se reemplazaron datos.',
      )
    const dbPassword = randomBytes(32).toString('hex')
    const adminPassword = randomBytes(15).toString('base64url') + 'Aa1!'
    const settings = {
      NODE_ENV: 'development',
      APP_MODE: 'local',
      HOST: '127.0.0.1',
      PORT: '3312',
      CORS_ORIGIN: 'http://127.0.0.1:3312',
      DATABASE_URL: `postgresql://coffee_th_pilot:${dbPassword}@127.0.0.1:55440/coffee_th_voice_test?schema=public`,
      JWT_SECRET: randomBytes(48).toString('hex'),
      ADMIN_EMAIL: 'pilot@coffee-th.local',
      ADMIN_PASSWORD: adminPassword,
      RESTAURANT_NAME: 'Coffee TH · Piloto',
      VOICE_PILOT_ENABLED: 'true',
      VITE_VOICE_PILOT_ENABLED: 'true',
      VOICE_PILOT_PROVIDER: 'local',
      OPENAI_API_KEY: '',
      OPENAI_MODEL: '',
      WOMPI_ENABLED: 'false',
      WOMPI_MODE: 'sandbox',
      RESERVATION_OPEN_TIME: '08:00',
      RESERVATION_CLOSE_TIME: '23:00',
    }
    fs.writeFileSync(
      profile,
      '# Perfil aislado de desarrollo. No contiene datos operativos.\n' +
        Object.entries(settings)
          .map(([key, value]) => `${key}=${JSON.stringify(value)}`)
          .join('\n') +
        '\n',
      { mode: 0o600 },
    )
    fs.writeFileSync(
      path.join(local, 'access.txt'),
      `Coffee TH - acceso exclusivo al piloto\nURL: http://127.0.0.1:3312/login\nCorreo: ${settings.ADMIN_EMAIL}\nClave: ${adminPassword}\n\nArchivo privado: no publiques su contenido.\n`,
      { mode: 0o600 },
    )
  }
  const parsed = dotenv.parse(fs.readFileSync(profile))
  const target = new URL(parsed.DATABASE_URL)
  if (
    target.hostname !== '127.0.0.1' ||
    target.port !== '55440' ||
    target.pathname !== '/coffee_th_voice_test' ||
    parsed.NODE_ENV !== 'development' ||
    parsed.HOST !== '127.0.0.1' ||
    parsed.PORT !== '3312'
  )
    throw new Error('Perfil de piloto no aislado. No se inicio.')
  const env = {
    ...process.env,
    ...parsed,
    DOTENV_CONFIG_PATH: profile,
    TEST_INSTANCE: '',
    WOMPI_ENABLED: 'false',
    WOMPI_PUBLIC_KEY: '',
    WOMPI_PRIVATE_KEY: '',
    WOMPI_INTEGRITY_SECRET: '',
    WOMPI_EVENTS_SECRET: '',
    WHATSAPP_API_TOKEN: '',
    WHATSAPP_PHONE_NUMBER_ID: '',
    WHATSAPP_PHONE: '',
    RESEND_API_KEY: '',
    MAIL_FROM: '',
    BACKUP_MIRROR_DIR: '',
    OPENAI_API_KEY: parsed.OPENAI_API_KEY || '',
    OPENAI_MODEL: parsed.OPENAI_MODEL || '',
    VITE_WHATSAPP_PHONE: '',
  }
  if (!fs.existsSync(path.join(data, 'PG_VERSION'))) {
    const pwfile = path.join(local, 'initial-password.tmp')
    fs.writeFileSync(pwfile, decodeURIComponent(target.password), { mode: 0o600 })
    try {
      run(binary('initdb'), [
        '-D',
        data,
        '-U',
        'coffee_th_pilot',
        '--pwfile=' + pwfile,
        '--auth=scram-sha-256',
        '--encoding=UTF8',
        '--locale=C',
        '--no-instructions',
      ])
    } finally {
      fs.unlinkSync(pwfile)
    }
  }
  const status = spawnSync(binary('pg_ctl'), ['-D', data, 'status'], {
    stdio: 'ignore',
    windowsHide: true,
  })
  if (status.status !== 0) {
    if (await isListening(55440))
      throw new Error('El puerto 55440 pertenece a otro proceso; no se utilizo ni modifico.')
    run(binary('pg_ctl'), [
      '-D',
      data,
      '-l',
      path.join(local, 'postgres.log'),
      '-o',
      '-p 55440 -h 127.0.0.1',
      '-w',
      '-t',
      '30',
      'start',
    ])
  }
  const adminUrl = new URL(target)
  adminUrl.pathname = '/postgres'
  const db = new PrismaClient({ datasources: { db: { url: adminUrl.toString() } } })
  try {
    const [cluster] = await db.$queryRaw`SELECT current_setting('data_directory') AS directory`
    if (path.resolve(cluster.directory).toLowerCase() !== path.resolve(data).toLowerCase())
      throw new Error('Cluster inesperado. No se prepararon datos.')
    const exists =
      await db.$queryRaw`SELECT 1 FROM pg_database WHERE datname='coffee_th_voice_test'`
    if (!exists.length) await db.$executeRawUnsafe('CREATE DATABASE coffee_th_voice_test')
  } finally {
    await db.$disconnect()
  }
  run(
    process.execPath,
    ['node_modules/prisma/build/index.js', 'migrate', 'deploy', '--schema=prisma/schema.prisma'],
    env,
  )
  run(process.execPath, ['scripts/seed-voice-pilot.mjs'], env)
  console.log('\nPiloto aislado listo: http://127.0.0.1:3312/admin/asistente')
  console.log('Credenciales locales: .local/voice-pilot/access.txt (no se muestran en la consola).')
  console.log(
    'Base: coffee_th_voice_test, puerto PostgreSQL 55440. Coffee TH operativo y WINMEN conservan su configuracion.',
  )
  if (process.argv.includes('--prepare')) process.exit(0)
  console.log(
    'Ctrl+C detiene esta aplicacion. Para detener el cluster de pruebas: npm run pilot:stop\n',
  )
  const app = spawn(process.execPath, ['--import', 'tsx', 'src/index.ts'], {
    cwd: server,
    env,
    stdio: 'inherit',
    windowsHide: true,
  })
  let stopped = false
  const stop = () => {
    if (!stopped) {
      stopped = true
      app.kill('SIGTERM')
    }
  }
  process.on('SIGINT', stop)
  process.on('SIGTERM', stop)
  process.on('message', (message) => {
    if (message?.type === 'stop-pilot') stop()
  })
  process.on('disconnect', stop)
  app.once('error', () => {
    console.error('No se pudo iniciar la aplicacion del piloto.')
    process.exitCode = 1
  })
  app.once('exit', (code) => {
    process.exitCode = stopped ? 0 : (code ?? 1)
    if (process.connected) process.disconnect()
  })
} catch (error) {
  // Do not print provider errors containing connection strings.
  console.error(
    error instanceof Error && !('clientVersion' in error)
      ? error.message
      : 'No se pudo preparar el cluster aislado. Revisa .local/voice-pilot/postgres.log.',
  )
  process.exitCode = 1
}
