import { describe, expect, it } from 'vitest'
import express from 'express'
import request from 'supertest'
import { trustedOrigin } from '../src/middleware/origin.js'

const app = express()
app.use(trustedOrigin)
app.all('*', (_req, res) => res.json({ ok: true }))

describe('local browser origin checks', () => {
  it('allows same-origin LAN requests and native clients', async () => {
    expect(
      (
        await request(app)
          .post('/api/auth/refresh')
          .set('Host', '192.168.1.5:3001')
          .set('Origin', 'http://192.168.1.5:3001')
      ).status,
    ).toBe(200)
    expect((await request(app).post('/api/auth/refresh')).status).toBe(200)
  })
  it('rejects cross-site cookie mutations', async () => {
    expect(
      (await request(app).post('/api/auth/logout').set('Origin', 'https://unrelated.example'))
        .status,
    ).toBe(403)
    expect(
      (await request(app).post('/api/auth/refresh').set('Sec-Fetch-Site', 'cross-site')).status,
    ).toBe(403)
  })
  it('allows public reads and lets the payment webhook validate its provider signature', async () => {
    expect(
      (await request(app).get('/api/menu').set('Origin', 'https://unrelated.example')).status,
    ).toBe(200)
    expect(
      (await request(app).post('/api/payments/webhook').set('Origin', 'https://provider.example'))
        .status,
    ).toBe(200)
  })
})
