import { test, expect } from '@playwright/test'

test('cobra una venta, restaura la sesión y cuadra el turno con el dinero recibido', async ({ page }) => {
  const login = await page.request.post('/api/auth/login', { data: {
    email: process.env.ADMIN_EMAIL || 'admin@test.local', password: process.env.ADMIN_PASSWORD || 'AdminTest123!',
  } })
  expect(login.ok()).toBe(true)
  const token = (await login.json()).data.accessToken
  const headers = { Authorization: `Bearer ${token}` }
  const baseline = (await (await page.request.get('/api/reports/daily', { headers })).json()).data.summary.cashSales
  const opening = await page.request.post('/api/shifts/open', { headers, data: { cashierName: 'Caja E2E', shiftPeriod: 'manana', openingCash: 100000 } })
  expect(opening.status()).toBe(201)
  const shift = (await opening.json()).data
  const menu = (await (await page.request.get('/api/menu')).json()).data
  const product = menu.find((item: { available: boolean }) => item.available)
  expect(product).toBeDefined()
  await page.goto('/admin/pos')
  await expect(page.getByRole('heading', { name: /Punto de Venta/ })).toBeVisible()
  await page.getByRole('button', { name: new RegExp(product.name) }).click()
  await page.getByRole('button', { name: 'Cobrar', exact: true }).click()
  await page.getByPlaceholder('0').fill(String(product.price + 5000))
  const response = page.waitForResponse((result) => result.url().endsWith('/api/orders') && result.request().method() === 'POST')
  await page.getByRole('button', { name: 'Confirmar Cobro' }).click()
  const saved = await response
  expect(saved.status()).toBe(201)
  expect((await saved.json()).data.paymentStatus).toBe('paid')
  await expect(page.getByText('Venta registrada', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: /Punto de Venta/ })).toBeVisible()
  const report = await page.request.get('/api/reports/daily', { headers })
  expect((await report.json()).data.summary.cashSales).toBe(baseline + product.price)
  const closing = await page.request.patch(`/api/shifts/${shift.id}/close`, { headers, data: { closingCash: 100000 + product.price } })
  expect(closing.status()).toBe(200)
  expect((await closing.json()).data.cashMismatch).toBe(0)
})
