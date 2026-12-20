import { request } from '@playwright/test'

export default async function setup() {
  const baseURL = process.env.E2E_BASE_URL || 'http://127.0.0.1:3001'
  const api = await request.newContext({ baseURL })
  try {
    const result = await api.get('/api/health')
    const health = await result.json()
    if (!result.ok() || health.testInstance !== true) throw new Error('E2E requiere un servidor aislado con TEST_INSTANCE=e2e y una base terminada en _test. No se ejecutan escrituras contra la base operativa.')
  } finally { await api.dispose() }
}
