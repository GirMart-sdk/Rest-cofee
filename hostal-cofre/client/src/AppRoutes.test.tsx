import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from './App'
import { CartProvider } from './context/CartContext'

vi.mock('./context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'admin', name: 'Administrador', email: 'test@example.com', role: 'admin' },
    isAdmin: true,
    loading: false,
    logout: vi.fn(),
  }),
}))
vi.mock('./services/events', () => ({ subscribeOrders: vi.fn(() => () => {}) }))
vi.mock('./services/api', () => ({
  api: {
    get: vi.fn(async (url: string) => {
      if (url === '/reports/daily')
        return {
          data: {
            data: {
              summary: {
                totalOrders: 0,
                totalSales: 0,
                cashSales: 0,
                digitalSales: 0,
                deliveryOrders: 0,
                dineInOrders: 0,
                posOrders: 0,
                averageTicket: 0,
              },
              topItems: [],
              hourlySales: [],
              shifts: [],
            },
          },
        }
      if (url === '/reports/weekly')
        return { data: { data: { totalSales: 0, totalOrders: 0, dailyBreakdown: [] } } }
      if (url === '/health') return { data: { status: 'ok' } }
      if (url === '/metrics') return { data: { data: null } }
      if (url === '/config/restaurant') return { data: { data: { name: 'Coffee TH' } } }
      if (url === '/payments/status') return { data: { data: { enabled: false } } }
      if (url === '/auth/2fa/status') return { data: { data: { enabled: false } } }
      return { data: { data: [] } }
    }),
    post: vi.fn(),
  },
  getAccessToken: vi.fn(() => null),
  whatsappService: { sendOrder: vi.fn(), sendReservation: vi.fn() },
}))

describe('all application routes load their real page', () => {
  it.each([
    ['/menu', 'Nuestro Menú'],
    ['/reservas', 'Tu Mesa'],
    ['/carrito', 'Tu carrito está vacío'],
    ['/cuenta', 'Mi Cuenta'],
    ['/cuenta/seguridad', 'Pregunta de seguridad'],
    ['/privacidad', 'Privacidad y protección de datos'],
    ['/terminos', 'Términos de uso'],
    ['/pagos/respuesta', 'Estado del pago'],
    ['/reset-password', 'Nueva contraseña'],
    ['/admin', 'Panel de Administración'],
    ['/admin/menu', 'Gestionar Menú'],
    ['/admin/pedidos', 'Gestionar Pedidos'],
    ['/admin/reservas', 'Gestionar Reservas'],
    ['/admin/pos', 'Punto de Venta'],
    ['/admin/turnos', 'Turnos'],
    ['/admin/reportes', 'Reportes'],
    ['/admin/mesas', 'Gestión de Mesas'],
    ['/admin/auditoria', 'Registro de Auditoría'],
    ['/admin/pagos', 'Pagos Wompi'],
    ['/admin/monitoreo', 'Monitoreo del Servidor'],
  ])('%s renders %s', async (route, title) => {
    render(
      <MemoryRouter initialEntries={[route]}>
        <CartProvider>
          <App />
        </CartProvider>
      </MemoryRouter>,
    )
    expect(await screen.findByRole('heading', { name: title, exact: true })).toBeInTheDocument()
  })
})
