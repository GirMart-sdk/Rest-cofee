import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import net from 'node:net'
import { spawn } from 'node:child_process'
import dotenv from 'dotenv'
import { chromium, expect } from '../../../node_modules/@playwright/test/index.mjs'

expect.configure({ timeout: 45000 })

const server = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const root = path.resolve(server, '../..')
const base = 'http://127.0.0.1:3312'
const directory = path.join(root, '.local/voice-pilot/ui-review')
fs.mkdirSync(directory, { recursive: true })
const audio = process.env.PILOT_TEST_AUDIO && path.resolve(process.env.PILOT_TEST_AUDIO)
if (audio && !fs.existsSync(audio)) throw new Error('No existe el WAV de prueba configurado.')
let browser
let ownedPilot
let startupError
let interrupted = false

async function health() {
  try {
    const response = await fetch(base + '/api/health', { signal: AbortSignal.timeout(2000) })
    if (!response.ok) return false
    const body = await response.json()
    return body.status === 'ok' && body.database === 'ok' && body.voicePilot === true
  } catch {
    return false
  }
}

async function occupied() {
  return new Promise((resolve) => {
    const socket = net.connect({ host: '127.0.0.1', port: 3312 })
    const done = (value) => {
      socket.destroy()
      resolve(value)
    }
    socket.setTimeout(2000)
    socket.once('connect', () => done(true))
    socket.once('error', () => done(false))
    socket.once('timeout', () => done(true))
  })
}

async function ensurePilot() {
  if (await health()) {
    console.log('OK: usando el piloto que ya estaba iniciado.')
    return
  }
  if (await occupied())
    throw new Error(
      'El puerto 3312 está ocupado por un servidor que no identifica un piloto listo. Si es un piloto anterior, detenlo con Ctrl+C y ejecuta npm run dev:voice. No se detuvo ningún proceso existente.',
    )
  console.log('El piloto está apagado. Preparando e iniciando el entorno aislado...')
  const log = fs.openSync(path.join(directory, 'startup.log'), 'w')
  try {
    ownedPilot = spawn(process.execPath, [path.join(server, 'scripts/dev-voice.mjs')], {
      cwd: root,
      env: process.env,
      windowsHide: true,
      stdio: ['ignore', log, log, 'ipc'],
    })
    ownedPilot.once('error', (error) => {
      startupError = error
    })
  } finally {
    fs.closeSync(log)
  }
  const deadline = Date.now() + 180000
  while (Date.now() < deadline) {
    if (interrupted) throw new Error('Revisión interrumpida.')
    if (startupError || ownedPilot.exitCode !== null || ownedPilot.signalCode !== null)
      throw new Error(
        'No se pudo iniciar el piloto. Revisa .local/voice-pilot/ui-review/startup.log o ejecuta npm run dev:voice para ver el diagnóstico.',
      )
    if (await health()) {
      console.log('OK: aplicación y PostgreSQL del piloto listos.')
      return
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  throw new Error(
    'El piloto no respondió a tiempo. Revisa .local/voice-pilot/ui-review/startup.log.',
  )
}

async function stopOwnedPilot() {
  if (!ownedPilot || ownedPilot.exitCode !== null || ownedPilot.signalCode !== null) return
  const current = ownedPilot
  ownedPilot = null
  if (current.connected) current.send({ type: 'stop-pilot' }, () => {})
  await new Promise((resolve) => {
    const timer = setTimeout(() => {
      current.kill()
      resolve()
    }, 10000)
    current.once('exit', () => {
      clearTimeout(timer)
      resolve()
    })
  })
  console.log('Piloto iniciado por la prueba detenido. Para usar la aplicación: npm run dev:voice')
}

for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, () => {
    interrupted = true
    process.exitCode = 130
    void browser?.close().catch(() => {})
    void stopOwnedPilot()
  })

async function launchBrowser() {
  return chromium.launch({
    headless: true,
    ...(process.env.PLAYWRIGHT_CHANNEL
      ? { channel: process.env.PLAYWRIGHT_CHANNEL }
      : process.platform === 'win32'
        ? { channel: 'msedge' }
        : {}),
    args: audio
      ? ['--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${audio}%noloop`]
      : [],
  })
}
const report = {
  pages: [],
  speech: 'No ejecutada: define PILOT_TEST_AUDIO con un WAV ficticio.',
  errors: [],
}
try {
  await ensurePilot()
  const profile = dotenv.parse(fs.readFileSync(path.join(server, '.env.voice-pilot')))
  const target = new URL(profile.DATABASE_URL)
  assert.equal(target.hostname, '127.0.0.1')
  assert.equal(target.port, '55440')
  assert.equal(target.pathname, '/coffee_th_voice_test')
  browser = await launchBrowser()
  const context = await browser.newContext({
    baseURL: base,
    locale: 'es-CO',
    viewport: { width: 1440, height: 1000 },
    ...(audio ? { permissions: ['microphone'] } : {}),
  })
  const login = await context.request.post('/api/auth/login', {
    data: { email: profile.ADMIN_EMAIL, password: profile.ADMIN_PASSWORD },
  })
  assert.equal(login.status(), 200)
  const token = (await login.json()).data.accessToken
  const statusResponse = await context.request.get('/api/voice-pilot/status', {
    headers: { Authorization: `Bearer ${token}` },
  })
  assert.equal(statusResponse.status(), 200)
  const status = (await statusResponse.json()).data
  assert.equal(status.sandbox, true)
  const page = await context.newPage()
  page.setDefaultTimeout(45000)
  page.on('pageerror', (error) => report.errors.push(error.message))
  page.on('response', (response) => {
    if (response.url().startsWith(base + '/api/') && response.status() >= 500)
      report.errors.push(`${response.status()} ${new URL(response.url()).pathname}`)
  })
  for (const route of [
    '/admin',
    '/admin/pos',
    '/admin/pedidos',
    '/admin/mesas',
    '/admin/menu',
    '/admin/turnos',
    '/admin/reportes',
    '/admin/reservas',
    '/admin/pagos',
    '/admin/auditoria',
    '/',
    '/menu',
    '/reservas',
  ]) {
    await page.goto(route)
    const heading = page.locator('main h1').first()
    await expect(heading).toBeVisible()
    assert.ok(!page.url().includes('/login'), `La sesión no se restauró en ${route}`)
    report.pages.push({ route, heading: await heading.innerText() })
    console.log('OK: ' + route)
  }
  await page.goto('/admin/asistente')
  await expect(page.getByRole('heading', { name: 'Asistente de voz · Piloto' })).toBeVisible()
  await page.getByRole('button', { name: 'Muestra el menú', exact: true }).click()
  await page.getByRole('button', { name: 'Interpretar y revisar' }).click()
  await expect(page.getByRole('heading', { name: 'Menú de pruebas' })).toBeVisible()
  const field = page.getByLabel('Comando o transcripción')
  await field.fill('Agrega dos cafés americanos a la mesa cuatro')
  await page.getByRole('button', { name: 'Interpretar y revisar' }).click()
  const confirmation = page.getByRole('button', { name: 'Confirmar en base de pruebas' })
  await expect(confirmation).toBeVisible()
  await expect(page.getByText(/Total:.*9000/)).toBeVisible()
  await field.fill('Muestra las mesas')
  await expect(confirmation).toBeHidden()
  console.log('OK: consulta, borrador de $9.000 e invalidación al editar; sin confirmar registros.')
  if (audio) {
    assert.equal(status.speechReady, true, 'Prepara Whisper local antes de la prueba de audio.')
    await page.getByRole('checkbox').check()
    await page.getByRole('button', { name: 'Dictar comando', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Detener micrófono' })).toBeVisible()
    // Fixed fixture duration; this tests recording, not a microphone belonging to the user.
    await page.waitForTimeout(5500)
    const transcription = page.waitForResponse(
      (response) => response.url().endsWith('/api/voice-pilot/transcribe'),
      { timeout: 125000 },
    )
    await page.getByRole('button', { name: 'Detener micrófono' }).click()
    assert.equal((await transcription).status(), 200)
    await expect(field).toHaveValue(/cafés americanos.*mesa (4|cuatro)/i, { timeout: 125000 })
    await page.getByRole('button', { name: 'Interpretar y revisar' }).click()
    await expect(confirmation).toBeVisible()
    report.speech =
      'MediaRecorder → Whisper local → texto → borrador, usando WAV sintético; sin confirmar.'
    console.log('OK: ' + report.speech)
  }
  await page.screenshot({ path: path.join(directory, 'desktop.png'), fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(field).toBeVisible()
  await expect
    .poll(async () => {
      const sidebar = await page.locator('aside').boundingBox()
      return sidebar ? Math.ceil(sidebar.x + sidebar.width) : 0
    })
    .toBeLessThanOrEqual(0)
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    true,
    'Hay desbordamiento horizontal en móvil',
  )
  await page.screenshot({
    path: path.join(directory, 'mobile.png'),
    fullPage: true,
    animations: 'disabled',
  })
  assert.deepEqual(report.errors, [], 'Errores del navegador o de la API')
  console.log('OK: capturas de escritorio y móvil; sin errores JavaScript ni respuestas API 5xx.')
} catch (error) {
  report.errors.push(error.message)
  console.error('Falló revisión de interfaz:', error.message)
  process.exitCode = 1
} finally {
  fs.writeFileSync(path.join(directory, 'report.json'), JSON.stringify(report, null, 2))
  try {
    await browser?.close()
  } finally {
    await stopOwnedPilot()
  }
}
