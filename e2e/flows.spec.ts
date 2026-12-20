import { test, expect } from '@playwright/test'

test.describe('Flujos reales con datos de prueba', () => {
  test('crea un pedido desde un QR de mesa', async ({ page }) => {
    await page.goto('/mesa?t=1')
    await expect(page.getByRole('heading', { name: 'Mesa #1' })).toBeVisible()
    await page.getByRole('button', { name: 'Agregar', exact: true }).first().click()
    await page.getByRole('button', { name: 'Enviar Pedido a Cocina' }).click()
    const response = page.waitForResponse((result) => result.url().endsWith('/api/orders/table') && result.request().method() === 'POST')
    await page.getByRole('button', { name: 'Confirmar', exact: true }).click()
    expect((await response).status()).toBe(201)
    await expect(page.getByText('Pedido enviado a la cocina')).toBeVisible()
    await expect(page.getByText('Agrega platos del menú para ordenar')).toBeVisible()
  })
  test('crea una reserva válida y confirma su persistencia', async ({ page }) => {
    await page.goto('/reservas')
    await page.getByPlaceholder('Tu nombre').fill('Cliente E2E')
    await page.getByPlaceholder('Tu teléfono').fill('3001234567')
    const date = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10)
    await page.getByLabel('Fecha *').fill(date)
    await page.getByRole('combobox').selectOption('18:00')
    await page.getByRole('button', { name: 'Seleccionar Mesa' }).click()
    await page.getByRole('button', { name: /Mesa 1 2 personas/ }).click()
    await page.getByRole('button', { name: 'Confirmar Reserva' }).click()
    const response = page.waitForResponse((result) => result.url().endsWith('/api/reservations') && result.request().method() === 'POST')
    await page.getByRole('button', { name: 'Confirmar reserva' }).click()
    const saved = await response
    expect(saved.status()).toBe(201)
    expect((await saved.json()).data.name).toBe('Cliente E2E')
    await expect(page.getByText('¡Reserva registrada! El restaurante confirmará su disponibilidad.')).toBeVisible()
  })
})

test.describe('Navegación del admin', () => {
  test('redirige a login si no autenticado', async ({ page }) => {
    await page.goto('/admin')
    await expect(page).toHaveURL(/login/)
  })

  test('login como admin muestra el dashboard', async ({ page }) => {
    await page.goto('/login')

    await page.getByPlaceholder('Email').fill(process.env.ADMIN_EMAIL || 'admin@test.local')
    await page.getByPlaceholder('Contraseña').fill(process.env.ADMIN_PASSWORD || 'AdminTest123!')
    await page.getByRole('button', { name: 'Iniciar Sesión', exact: true }).click()

    await expect(page.getByText('¡Bienvenido!')).toBeVisible()
    await page.goto('/admin')
    await expect(page).toHaveURL(/admin/, { timeout: 10000 })
    await page.reload()
    await expect(page).toHaveURL(/admin/, { timeout: 10000 })
    await expect(page.getByRole('heading', { name: 'Panel de Administración' })).toBeVisible({ timeout: 10000 })
  })
})

test.describe('Puntos de venta y turnos', () => {
  test('la página de POS requiere auth', async ({ page }) => {
    await page.goto('/admin/pos')
    await expect(page).toHaveURL(/login/)
  })

  test('la página de turnos requiere auth', async ({ page }) => {
    await page.goto('/admin/turnos')
    await expect(page).toHaveURL(/login/)
  })
})

test.describe('Página de pagos', () => {
  test('la página de pagos requiere auth', async ({ page }) => {
    await page.goto('/admin/pagos')
    await expect(page).toHaveURL(/login/)
  })
})

test.describe('PWA manifest', () => {
  test('el manifest.json es accesible', async ({ page }) => {
    const response = await page.goto('/manifest.json')
    expect(response?.status()).toBe(200)
  })
})

test.describe('Health check', () => {
  test('la API de health responde', async ({ page }) => {
    const response = await page.goto('/api/health')
    expect(response?.status()).toBe(200)
    const body = await response?.json()
    expect(body.status).toBe('ok')
  })
})
