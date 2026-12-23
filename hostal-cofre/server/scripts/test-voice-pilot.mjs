import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'
import { PrismaClient } from '@prisma/client'
import jwt from 'jsonwebtoken'
import { spawnSync } from 'node:child_process'

const server = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const profile = dotenv.parse(fs.readFileSync(path.join(server, '.env.voice-pilot')))
const target = new URL(profile.DATABASE_URL)
assert.equal(target.hostname, '127.0.0.1')
assert.equal(target.port, '55440')
assert.equal(target.pathname, '/coffee_th_voice_test')
const base = 'http://127.0.0.1:3312'
const db = new PrismaClient({ datasources: { db: { url: target.toString() } } })
const orders = [],
  reservations = [],
  users = []
let token = ''
async function request(route, body, auth = token) {
  const response = await fetch(base + '/api/voice-pilot' + route, {
    method: body ? 'POST' : 'GET',
    signal: AbortSignal.timeout(15000),
    headers: {
      'Content-Type': 'application/json',
      ...(auth ? { Authorization: `Bearer ${auth}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  return { status: response.status, body: await response.json() }
}
try {
  for (const overrides of [
    { NODE_ENV: 'production' },
    { HOST: '0.0.0.0' },
    { DATABASE_URL: 'postgresql://fixture:fixture@127.0.0.1:5432/hostal_cofee' },
  ]) {
    const attempt = spawnSync(
      process.execPath,
      ['--import', 'tsx', '--input-type=module', '-e', "await import('./src/config/index.ts')"],
      {
        cwd: server,
        env: {
          ...process.env,
          ...profile,
          DOTENV_CONFIG_PATH: path.join(server, '.env.voice-pilot'),
          ...overrides,
        },
        encoding: 'utf8',
        windowsHide: true,
      },
    )
    assert.notEqual(attempt.status, 0)
    assert.ok(
      attempt.stderr?.includes('El piloto de voz exige'),
      'La guarda debe rechazar el destino antes de conectar',
    )
  }
  console.log('OK: activación bloqueada en producción, red pública y base operativa.')
  assert.equal((await request('/status', undefined, '')).status, 401)
  const login = await fetch(base + '/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: profile.ADMIN_EMAIL, password: profile.ADMIN_PASSWORD }),
  })
  assert.equal(login.status, 200, 'El acceso piloto debe estar disponible')
  assert.ok(
    login.headers.get('set-cookie')?.startsWith('coffee_th_voice_refresh='),
    'La cookie del piloto debe estar separada de la operación',
  )
  token = (await login.json()).data.accessToken
  assert.equal(typeof token, 'string')
  assert.equal((await request('/status')).body.data.sandbox, true)
  const admin = await db.user.findUniqueOrThrow({ where: { email: profile.ADMIN_EMAIL } })
  for (const role of ['client', 'admin']) {
    const user = await db.user.create({
      data: {
        email: `voice-test-${role}-${Date.now()}@example.invalid`,
        name: 'Prueba automática',
        role,
        password: admin.password,
      },
    })
    users.push(user)
  }
  const actorToken = (user) =>
    jwt.sign(
      { id: user.id, email: user.email, role: user.role, ver: user.tokenVersion },
      profile.JWT_SECRET,
      { expiresIn: '5m' },
    )
  assert.equal((await request('/status', undefined, actorToken(users[0]))).status, 403)
  console.log('OK: autenticación, rol administrador y entorno aislado.')

  const before = await db.order.count()
  let response = await request('/plan', {
    text: 'Agrega dos cafés americanos y un desayuno tradicional a la mesa cuatro',
  })
  assert.equal(response.status, 200)
  assert.equal(response.body.data.kind, 'draft')
  const draft = response.body.data.id
  assert.equal(await db.order.count(), before, 'Interpretar no debe crear registros')
  assert.equal((await request('/confirm', { draftId: draft }, actorToken(users[1]))).status, 410)
  const confirms = await Promise.all([
    request('/confirm', { draftId: draft }),
    request('/confirm', { draftId: draft }),
  ])
  assert.equal(confirms[0].status, 200)
  assert.equal(confirms[1].status, 200)
  const orderId = confirms[0].body.data.id
  orders.push(orderId)
  assert.equal(confirms[1].body.data.id, orderId)
  assert.equal(await db.order.count(), before + 1)
  const order = await db.order.findUniqueOrThrow({ where: { id: orderId } })
  assert.equal(order.total.toString(), '23000')
  assert.equal(order.paymentStatus, 'pending')
  console.log(
    'OK: borrador sin escritura, dueño del borrador, pedido por 23000 y confirmación repetida sin duplicar.',
  )

  response = await request('/plan', { text: 'Agrega un café a la mesa cuatro' })
  assert.equal(response.body.data.kind, 'clarification')
  const reservationBefore = await db.reservation.count()
  response = await request('/plan', {
    text: 'Reserva la mesa dos mañana a las 19:00 para dos personas',
  })
  assert.equal(response.body.data.kind, 'clarification')
  assert.equal(await db.reservation.count(), reservationBefore)
  const reservationText = 'Reserva la mesa dos mañana a las 19:00 para dos personas'
  const context = { name: 'Cliente ficticio de prueba', phone: '3000000000' }
  response = await request('/plan', { text: reservationText, context })
  assert.equal(response.status, 200)
  assert.equal(response.body.data.kind, 'draft')
  const reservationDraft = response.body.data.id
  const results = await Promise.all([
    request('/confirm', { draftId: reservationDraft }),
    request('/confirm', { draftId: reservationDraft }),
  ])
  assert.equal(results[0].status, 200)
  assert.equal(results[1].status, 200)
  reservations.push(results[0].body.data.id)
  assert.equal(results[0].body.data.id, results[1].body.data.id)
  assert.equal(await db.reservation.count(), reservationBefore + 1)
  assert.equal((await request('/plan', { text: reservationText, context })).status, 409)
  assert.equal(
    (await request('/plan', { text: reservationText, context: { ...context, guests: 50 } })).status,
    400,
  )
  assert.equal(
    (await request('/plan', { text: 'Cobra la mesa cuatro' })).body.data.kind,
    'clarification',
  )
  assert.equal(
    (await request('/plan', { text: 'Muestra el menú', confirmPayment: true })).status,
    400,
  )
  console.log(
    'OK: ambigüedad, datos faltantes, reserva sin duplicar, solapamiento, capacidad y exclusión de pagos.',
  )
  console.log(
    'Piloto HTTP verificado. Se retirarán únicamente los registros ficticios de esta comprobación.',
  )
} catch (error) {
  console.error('Fallo la comprobación del piloto:', error.message)
  process.exitCode = 1
} finally {
  const resourceIds = [...orders, ...reservations]
  if (resourceIds.length)
    await db.auditLog.deleteMany({
      where: { action: 'VOICE_PILOT_CONFIRMED', resourceId: { in: resourceIds } },
    })
  for (const id of orders) await db.order.delete({ where: { id } })
  for (const id of reservations) await db.reservation.delete({ where: { id } })
  for (const user of users) await db.user.delete({ where: { id: user.id } })
  await db.$disconnect()
}
