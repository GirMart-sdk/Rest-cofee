import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import AdminPayments from './AdminPayments'

const apiMock = vi.hoisted(() => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}))

vi.mock('../../services/api', () => apiMock)

const toastMock = vi.hoisted(() => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

vi.mock('react-hot-toast', () => ({ __esModule: true, default: toastMock.toast }))

const payments = [
  {
    id: 'o1',
    customerName: 'Cliente Uno',
    total: 80000,
    paymentMethod: 'wompi',
    paymentStatus: 'pending',
    receiptNumber: 'R-0001',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'o2',
    customerName: 'Cliente Dos',
    total: 34000,
    paymentMethod: 'wompi',
    paymentStatus: 'paid',
    receiptNumber: 'R-0002',
    paymentId: 'txn-123',
    createdAt: new Date().toISOString(),
  },
]

function mockGet(url?: string) {
  if (url === '/payments/status') {
    return Promise.resolve({ data: { data: { mode: 'test', publicKeyConfigured: true } } })
  }
  if (url === '/payments' || url === '/payments?limit=100') {
    return Promise.resolve({ data: { data: payments } })
  }
  if (url?.startsWith('/payments?status=')) {
    const status = url.split('=')[1]
    return Promise.resolve({ data: { data: payments.filter((p) => p.paymentStatus === status) } })
  }
  if (url?.startsWith('/payments/transactions/')) {
    return Promise.resolve({ data: { data: { id: 'txn-123', status: 'APPROVED' } } })
  }
  return Promise.resolve({ data: { data: [] } })
}

function renderPage() {
  return render(<AdminPayments />)
}

describe('AdminPayments', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    apiMock.api.get.mockImplementation(mockGet)
  })

  it('renders the wompi payments list', async () => {
    renderPage()
    expect(await screen.findByText('Cliente Uno')).toBeInTheDocument()
    expect(screen.getByText('Cliente Dos')).toBeInTheDocument()
    expect(screen.getByText('$80.000')).toBeInTheDocument()
    expect(screen.getByText('Pendiente')).toBeInTheDocument()
    expect(screen.getByText('Pagado')).toBeInTheDocument()
    expect(screen.getByText('Pruebas')).toBeInTheDocument()
  })

  it('filters payments by status', async () => {
    renderPage()
    await screen.findByText('Cliente Uno')

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'paid' } })

    await waitFor(() =>
      expect(apiMock.api.get).toHaveBeenCalledWith('/payments', { params: { status: 'paid' } }),
    )
  })

  it('shows the transaction detail when requested', async () => {
    renderPage()
    await screen.findByText('Cliente Dos')

    fireEvent.click(screen.getByRole('button', { name: /Ver transacción/ }))

    expect(await screen.findByText('Detalle de Transacción')).toBeInTheDocument()
    expect(screen.getByText(/APPROVED/)).toBeInTheDocument()
  })

  it('shows the empty state when there are no payments', async () => {
    apiMock.api.get.mockImplementation((url?: string) => {
      if (url === '/payments/status') {
        return Promise.resolve({ data: { data: { mode: 'test', publicKeyConfigured: true } } })
      }
      return Promise.resolve({ data: { data: [] } })
    })
    renderPage()

    expect(await screen.findByText('Sin pagos Wompi')).toBeInTheDocument()
  })
  it('refreshes the list and opens checkout for a pending order', async () => {
    apiMock.api.post.mockResolvedValue({
      data: { data: { payment_link: 'https://checkout.wompi.co/p/' } },
    })
    renderPage()
    await screen.findByText('Cliente Uno')
    fireEvent.click(screen.getByRole('button', { name: 'Actualizar' }))
    await screen.findByText('Cliente Uno')
    fireEvent.click(screen.getByRole('button', { name: 'Preparar cobro' }))
    expect(await screen.findByRole('link', { name: 'Continuar al pago seguro' })).toHaveAttribute(
      'href',
      'https://checkout.wompi.co/p/',
    )
  })
  it('reports checkout and transaction lookup failures', async () => {
    apiMock.api.get.mockImplementation((url?: string) =>
      url?.includes('/transactions/') ? Promise.reject(new Error('offline')) : mockGet(url),
    )
    apiMock.api.post.mockRejectedValue(new Error('offline'))
    renderPage()
    await screen.findByText('Cliente Uno')
    fireEvent.click(screen.getByRole('button', { name: 'Preparar cobro' }))
    await waitFor(() =>
      expect(toastMock.toast.error).toHaveBeenCalledWith('No se pudo iniciar el pago'),
    )
    fireEvent.click(screen.getByRole('button', { name: /Ver transacción/ }))
    await waitFor(() =>
      expect(toastMock.toast.error).toHaveBeenCalledWith('No se pudo consultar la transacción'),
    )
  })
  it('shows reconciliation warnings and disabled payment configuration', async () => {
    apiMock.api.get.mockImplementation((url?: string) => {
      if (url === '/payments/status')
        return Promise.resolve({
          data: {
            data: {
              mode: 'production',
              enabled: false,
              publicKeyConfigured: false,
              needsReview: 1,
            },
          },
        })
      if (url === '/payments/review')
        return Promise.resolve({
          data: {
            data: [{ id: 'event-1', transactionId: 'txn-review', reason: 'Duplicate payment' }],
          },
        })
      return mockGet(url)
    })
    renderPage()
    expect(await screen.findByRole('alert')).toHaveTextContent('txn-review')
    expect(screen.getByText(/están desactivados/)).toBeInTheDocument()
  })
  it('reports a failed list request', async () => {
    apiMock.api.get.mockRejectedValue(new Error('offline'))
    renderPage()
    await waitFor(() => expect(toastMock.toast.error).toHaveBeenCalledWith('Error al cargar pagos'))
  })
  it('closes transaction details using the overlay', async () => {
    renderPage()
    await screen.findByText('Cliente Dos')
    fireEvent.click(screen.getByRole('button', { name: /Ver transacción/ }))
    const title = await screen.findByText('Detalle de Transacción')
    fireEvent.click(title.closest('.modal-content')!)
    expect(title).toBeInTheDocument()
    fireEvent.click(title.closest('.modal-overlay')!)
    expect(screen.queryByText('Detalle de Transacción')).not.toBeInTheDocument()
  })
})
