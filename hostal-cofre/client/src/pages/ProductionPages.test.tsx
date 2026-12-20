import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import PaymentReturnPage from './PaymentReturnPage'
import ResetPasswordPage from './ResetPasswordPage'
import ForgotPasswordPage from './ForgotPasswordPage'
import SecurityQuestionSetup from './SecurityQuestionSetup'
import LegalPage from './LegalPage'
import AdminMonitor from './admin/AdminMonitor'
import Footer from '../components/layout/Footer'
import { getErrorMessage } from '../utils/errors'
import { requestId, submissionKey, completeSubmission } from '../utils/request-id'

const mock = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  navigate: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}))
vi.mock('../services/api', () => ({ api: { get: mock.get, post: mock.post } }))
vi.mock('react-hot-toast', () => ({ default: { success: mock.success, error: mock.error } }))
vi.mock('react-router-dom', async (original) => ({
  ...(await original<typeof import('react-router-dom')>()),
  useNavigate: () => mock.navigate,
}))

function show(component: React.ReactNode, url = '/') {
  return render(<MemoryRouter initialEntries={[url]}>{component}</MemoryRouter>)
}
beforeEach(() => {
  vi.clearAllMocks()
  sessionStorage.clear()
  window.history.replaceState(null, '', '/')
  mock.get.mockResolvedValue({ data: { data: {} } })
})

describe('payment confirmation', () => {
  it('shows an actionable error for a missing or inaccessible order', async () => {
    show(<PaymentReturnPage />)
    expect(screen.getByText('Falta la referencia del pedido.')).toBeInTheDocument()
    cleanup()
    mock.get.mockRejectedValue(new Error('no access'))
    show(<PaymentReturnPage />, '/pagos/respuesta?order=order-1')
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos consultar')
  })
  it('waits for server confirmation and allows retry without creating another order', async () => {
    sessionStorage.setItem('order-token:order-1', 'guest-grant')
    mock.get.mockResolvedValue({
      data: {
        data: { id: 'order-1', receiptNumber: 'HC-1', total: 1000, paymentStatus: 'pending' },
      },
    })
    mock.post.mockResolvedValue({
      data: { data: { payment_link: 'https://checkout.wompi.co/p/' } },
    })
    show(<PaymentReturnPage />, '/pagos/respuesta?order=order-1')
    expect(await screen.findByText(/Pago pendiente de confirmación/)).toBeInTheDocument()
    expect(mock.get).toHaveBeenCalledWith(
      '/payments/orders/order-1',
      expect.objectContaining({ headers: { 'X-Order-Token': 'guest-grant' } }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Consultar opciones de pago' }))
    expect(await screen.findByRole('link', { name: 'Continuar al pago seguro' })).toHaveAttribute(
      'href',
      'https://checkout.wompi.co/p/',
    )
    expect(mock.post).toHaveBeenCalledTimes(1)
  })
  it('handles retry failure and a payment confirmed during retry', async () => {
    mock.get.mockResolvedValue({
      data: { data: { id: 'order-1', total: 1000, paymentStatus: 'failed' } },
    })
    mock.post.mockRejectedValueOnce(new Error('provider unavailable'))
    show(<PaymentReturnPage />, '/pagos/respuesta?order=order-1')
    fireEvent.click(await screen.findByRole('button', { name: 'Consultar opciones de pago' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Tu pedido sigue guardado')
    mock.post.mockResolvedValue({ data: { data: { alreadyPaid: true } } })
    fireEvent.click(screen.getByRole('button', { name: 'Consultar opciones de pago' }))
    expect(await screen.findByText('Pago confirmado')).toBeInTheDocument()
  })
})

describe('single-use recovery screen', () => {
  it('handles missing tokens, mismatched passwords, API failure and success', async () => {
    show(<ResetPasswordPage />)
    expect(screen.getByText(/El enlace no es válido/)).toBeInTheDocument()
    cleanup()
    window.history.replaceState(null, '', '/reset-password#token=one-use-token')
    mock.post.mockRejectedValueOnce(new Error('expired'))
    show(<ResetPasswordPage />)
    expect(window.location.hash).toBe('')
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'Password!123' } })
    fireEvent.change(screen.getByLabelText('Confirmar contraseña'), {
      target: { value: 'Different!123' },
    })
    fireEvent.submit(screen.getByRole('button', { name: 'Guardar contraseña' }).closest('form')!)
    expect(screen.getByRole('status')).toHaveTextContent('no coinciden')
    fireEvent.change(screen.getByLabelText('Confirmar contraseña'), {
      target: { value: 'Password!123' },
    })
    fireEvent.submit(screen.getByRole('button', { name: 'Guardar contraseña' }).closest('form')!)
    expect(await screen.findByText(/No se pudo cambiar/)).toBeInTheDocument()
    mock.post.mockResolvedValueOnce({ data: { success: true } })
    fireEvent.submit(screen.getByRole('button', { name: 'Guardar contraseña' }).closest('form')!)
    expect(
      await screen.findByText('Contraseña actualizada. Inicia sesión de nuevo.'),
    ).toBeInTheDocument()
  })
})

describe('account recovery and security question setup', () => {
  async function emailStep() {
    show(<ForgotPasswordPage />)
    fireEvent.change(screen.getByPlaceholderText('Email'), {
      target: { value: 'test@example.com' },
    })
    fireEvent.submit(screen.getByRole('textbox').closest('form')!)
  }
  it('handles unavailable questions and request failures', async () => {
    mock.post.mockResolvedValue({ data: { data: { hasQuestion: false } } })
    await emailStep()
    await waitFor(() => expect(mock.error).toHaveBeenCalled())
    mock.post.mockRejectedValueOnce(new Error('offline'))
    fireEvent.submit(screen.getByRole('textbox').closest('form')!)
    await waitFor(() => expect(mock.error).toHaveBeenCalledTimes(2))
    fireEvent.click(screen.getByRole('button', { name: /Volver/ }))
    expect(mock.navigate).toHaveBeenCalledWith('/login')
  })
  it('requests an email recovery link and reports delivery configuration failures', async () => {
    show(<ForgotPasswordPage />)
    fireEvent.change(screen.getByPlaceholderText('Email'), {
      target: { value: 'test@example.com' },
    })
    mock.post.mockResolvedValueOnce({ data: { success: true } })
    fireEvent.click(screen.getByRole('button', { name: 'Recibir enlace por correo' }))
    await waitFor(() => expect(mock.success).toHaveBeenCalled())
    mock.post.mockRejectedValueOnce(new Error('not configured'))
    fireEvent.click(screen.getByRole('button', { name: 'Recibir enlace por correo' }))
    await waitFor(() => expect(mock.error).toHaveBeenCalled())
  })
  it('recovers through a configured question and preserves retry after errors', async () => {
    mock.post.mockResolvedValueOnce({
      data: { data: { hasQuestion: true, question: 'Pregunta de prueba' } },
    })
    await emailStep()
    expect(await screen.findByText('Pregunta de prueba')).toBeInTheDocument()
    const answer = screen.getByRole('textbox')
    fireEvent.change(answer, { target: { value: 'respuesta' } })
    mock.post.mockRejectedValueOnce(new Error('wrong'))
    fireEvent.submit(answer.closest('form')!)
    await waitFor(() => expect(mock.error).toHaveBeenCalled())
    mock.post.mockResolvedValueOnce({ data: { data: { resetToken: 'one-use' } } })
    fireEvent.submit(answer.closest('form')!)
    const password = await screen.findByPlaceholderText(/contraseña/i)
    fireEvent.change(password, { target: { value: 'Secure!123' } })
    mock.post.mockRejectedValueOnce(new Error('expired'))
    fireEvent.submit(password.closest('form')!)
    await waitFor(() => expect(mock.error).toHaveBeenCalledTimes(2))
    mock.post.mockResolvedValueOnce({ data: { success: true } })
    fireEvent.submit(password.closest('form')!)
    await waitFor(() => expect(mock.navigate).toHaveBeenCalledWith('/login'))
  })
  it('validates question and answer, handles failure, saves and edits', async () => {
    show(<SecurityQuestionSetup />)
    const form = screen.getByRole('combobox').closest('form')!
    fireEvent.submit(form)
    expect(mock.error).toHaveBeenCalledWith('La pregunta debe tener al menos 10 caracteres')
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '__custom__' } })
    fireEvent.change(screen.getByPlaceholderText(/pregunta/), {
      target: { value: 'Mi pregunta personalizada' },
    })
    fireEvent.submit(form)
    expect(mock.error).toHaveBeenCalledWith('La respuesta debe tener al menos 3 caracteres')
    fireEvent.change(screen.getByPlaceholderText(/respuesta/i), {
      target: { value: 'Mi respuesta' },
    })
    mock.post.mockRejectedValueOnce(new Error('offline'))
    fireEvent.submit(form)
    await waitFor(() =>
      expect(mock.error).toHaveBeenCalledWith('Error al configurar la pregunta de seguridad'),
    )
    mock.post.mockResolvedValueOnce({ data: {} })
    fireEvent.submit(form)
    expect(await screen.findByText('Pregunta configurada')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Cambiar|Modificar|Configurar otra/i }))
    expect(screen.getByRole('combobox')).toBeInTheDocument()
  })
})

describe('local business information and monitoring', () => {
  it('shows configured contact details and legal documents', async () => {
    mock.get.mockResolvedValue({
      data: {
        data: {
          name: 'Restaurante local',
          phone: '3009876543',
          address: 'Dirección del negocio',
          hours: '12 a 23',
          email: 'contact@example.com',
          whatsappPhone: '573009876543',
        },
      },
    })
    show(<Footer />)
    expect(await screen.findByText('Restaurante local')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '3009876543' })).toHaveAttribute(
      'href',
      'tel:3009876543',
    )
    expect(screen.getByText('Dirección del negocio')).toBeInTheDocument()
    cleanup()
    show(<LegalPage />, '/privacidad')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Privacidad')
    cleanup()
    show(<LegalPage />, '/terminos')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Términos')
  })
  it.each([65, 3661, 90061])('shows monitoring data with uptime %s', async (uptimeSeconds) => {
    mock.get.mockImplementation((url: string) =>
      Promise.resolve(
        url === '/health'
          ? { data: { status: 'ok' } }
          : {
              data: {
                data: {
                  uptimeSeconds,
                  totalRequests: 10,
                  totalErrors: 1,
                  authLogins: 1,
                  authFailedLogins: 1,
                  ordersCreated: 1,
                  ordersCancelled: 1,
                  statusCodes: { 200: 9, 500: 1 },
                },
              },
            },
      ),
    )
    show(<AdminMonitor />)
    expect(await screen.findByText('Activo')).toBeInTheDocument()
    expect(screen.getByText('500')).toBeInTheDocument()
  })
  it('shows unavailable metrics after failure', async () => {
    mock.get.mockRejectedValue(new Error('offline'))
    show(<AdminMonitor />)
    expect(await screen.findByText('Métricas no disponibles')).toBeInTheDocument()
  })
  it('formats validation errors and creates IDs on insecure LAN origins', () => {
    expect(
      getErrorMessage(
        { response: { data: { errors: [{ message: 'Campo requerido' }, { message: '' }, {}] } } },
        'fallback',
      ),
    ).toBe('Campo requerido')
    expect(
      getErrorMessage(
        { response: { data: { errors: [{}], error: 'Error del servidor' } } },
        'fallback',
      ),
    ).toBe('Error del servidor')
    expect(getErrorMessage(null, 'fallback')).toBe('fallback')
    const original = Object.getOwnPropertyDescriptor(crypto, 'randomUUID')
    Object.defineProperty(crypto, 'randomUUID', { value: undefined, configurable: true })
    expect(requestId()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    )
    if (original) Object.defineProperty(crypto, 'randomUUID', original)
    else delete (crypto as Partial<Crypto>).randomUUID
  })
  it('reuses a pending submission across reloads and starts a new key after completion', () => {
    const first = submissionKey('fixture', 'same contents')
    expect(submissionKey('fixture', 'same contents')).toBe(first)
    expect(submissionKey('fixture', 'changed contents')).not.toBe(first)
    completeSubmission('fixture')
    expect(sessionStorage.getItem('fixture:pending-submission')).toBeNull()
  })
})
