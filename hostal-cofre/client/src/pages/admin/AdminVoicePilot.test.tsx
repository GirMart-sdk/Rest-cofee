import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AdminVoicePilot from './AdminVoicePilot'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  start: vi.fn(),
  stop: vi.fn(),
  supported: false,
  listening: false,
  error: '',
  transcript: null as ((text: string) => void) | null,
}))
vi.mock('../../services/api', () => ({ api: { get: mocks.get, post: mocks.post } }))
vi.mock('../../hooks/usePilotSpeech', () => ({
  usePilotSpeech: (callback: (text: string) => void) => {
    mocks.transcript = callback
    return {
      supported: mocks.supported,
      listening: mocks.listening,
      error: mocks.error,
      start: mocks.start,
      stop: mocks.stop,
    }
  },
}))

beforeEach(() => {
  vi.clearAllMocks()
  mocks.supported = false
  mocks.listening = false
  mocks.error = ''
  mocks.get.mockResolvedValue({
    data: { data: { enabled: true, provider: 'local', modelConfigured: false } },
  })
})
const renderPage = () =>
  render(
    <MemoryRouter>
      <AdminVoicePilot />
    </MemoryRouter>,
  )
const draft = {
  data: {
    data: {
      kind: 'draft',
      id: 'draft-1',
      lines: ['Mesa 4', '2 × Café americano', 'Total: $9000.00. Quedará pendiente de pago.'],
    },
  },
}

describe('piloto de voz', () => {
  it('incorpora la transcripción, permite detener y muestra errores del navegador', async () => {
    mocks.supported = true
    const view = renderPage()
    await screen.findByRole('button', { name: 'Dictar comando' })
    fireEvent.click(screen.getByRole('checkbox'))
    mocks.listening = true
    view.rerender(
      <MemoryRouter>
        <AdminVoicePilot />
      </MemoryRouter>,
    )
    expect(screen.getByRole('status')).toHaveTextContent('Escuchando')
    fireEvent.click(screen.getByRole('button', { name: 'Detener micrófono' }))
    expect(mocks.stop).toHaveBeenCalledOnce()
    act(() => mocks.transcript?.('Muestra el menú'))
    expect(screen.getByLabelText('Comando o transcripción')).toHaveValue('Muestra el menú')
    mocks.listening = false
    mocks.error = 'El dispositivo dejó de responder'
    view.rerender(
      <MemoryRouter>
        <AdminVoicePilot />
      </MemoryRouter>,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('El dispositivo dejó de responder')
  })
  it('un doble clic al interpretar genera una única solicitud', async () => {
    let complete: ((value: unknown) => void) | undefined
    mocks.post.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          complete = resolve
        }),
    )
    renderPage()
    fireEvent.change(await screen.findByLabelText('Comando o transcripción'), {
      target: { value: 'Muestra el menú' },
    })
    const button = screen.getByRole('button', { name: 'Interpretar y revisar' })
    act(() => {
      fireEvent.click(button)
      fireEvent.click(button)
    })
    expect(mocks.post).toHaveBeenCalledOnce()
    await act(async () =>
      complete?.({ data: { data: { kind: 'query', title: 'Menú', lines: ['Café americano'] } } }),
    )
    expect(screen.getByText('Café americano')).toBeInTheDocument()
  })
  it('ignora una respuesta si la pantalla se cerró antes de completarla', async () => {
    let complete: ((value: unknown) => void) | undefined
    mocks.post.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          complete = resolve
        }),
    )
    const view = renderPage()
    fireEvent.change(await screen.findByLabelText('Comando o transcripción'), {
      target: { value: 'Muestra el menú' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Interpretar y revisar' }))
    view.unmount()
    await act(async () =>
      complete?.({ data: { data: { kind: 'query', title: 'Menú', lines: [] } } }),
    )
    expect(screen.queryByText('Menú')).toBeNull()
  })
  it('informa cuando falta configurar la IA opcional', async () => {
    mocks.get.mockResolvedValue({
      data: { data: { enabled: true, provider: 'openai', modelConfigured: false } },
    })
    renderPage()
    expect(await screen.findByText(/Faltan la clave y el modelo/)).toBeInTheDocument()
  })
  it('incluye los datos editables y convierte cantidades numéricas', async () => {
    mocks.post.mockResolvedValue({
      data: { data: { kind: 'query', title: 'Reservas', lines: [] } },
    })
    renderPage()
    await screen.findByLabelText('Comando o transcripción')
    for (const [label, value] of [
      ['Mesa', '2'],
      ['Personas', '2'],
      ['Nombre ficticio', 'Persona ficticia'],
      ['Teléfono ficticio', '3000000000'],
      ['Fecha de reserva', '2026-12-31'],
      ['Hora Colombia', '19:00'],
    ]) {
      fireEvent.change(screen.getByLabelText(label), { target: { value } })
    }
    fireEvent.click(screen.getByRole('button', { name: 'Muestra las reservas' }))
    fireEvent.click(screen.getByRole('button', { name: 'Interpretar y revisar' }))
    expect(await screen.findByText('No hay registros para esta consulta.')).toBeInTheDocument()
    expect(mocks.post).toHaveBeenCalledWith(
      '/voice-pilot/plan',
      expect.objectContaining({
        context: {
          tableNumber: 2,
          guests: 2,
          name: 'Persona ficticia',
          phone: '3000000000',
          date: '2026-12-31',
          time: '19:00',
        },
      }),
    )
  })
  it.each([
    [{ response: { data: { error: 'Producto no disponible' } } }, 'Producto no disponible'],
    [{ response: { data: { errors: [{ message: 'Datos incompletos' }] } } }, 'Datos incompletos'],
    [new Error('network'), 'No se pudo completar la solicitud'],
  ])('muestra el error al interpretar sin ofrecer confirmación', async (failure, message) => {
    mocks.post.mockRejectedValue(failure)
    renderPage()
    fireEvent.change(await screen.findByLabelText('Comando o transcripción'), {
      target: { value: 'Muestra el menú' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Interpretar y revisar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(message as string)
    expect(screen.queryByRole('button', { name: 'Confirmar en base de pruebas' })).toBeNull()
  })
  it('conserva el borrador si falla confirmar y permite descartarlo', async () => {
    mocks.post
      .mockResolvedValueOnce(draft)
      .mockRejectedValueOnce({ response: { data: { error: 'Conflicto de reserva' } } })
    renderPage()
    fireEvent.change(await screen.findByLabelText('Comando o transcripción'), {
      target: { value: 'Agrega dos cafés americanos a la mesa cuatro' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Interpretar y revisar' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Confirmar en base de pruebas' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Conflicto de reserva')
    fireEvent.click(screen.getByRole('button', { name: 'Descartar borrador' }))
    expect(screen.queryByText('Revisa antes de registrar')).toBeNull()
  })
  it('habilita dictado solo después del consentimiento del usuario', async () => {
    mocks.supported = true
    renderPage()
    const button = await screen.findByRole('button', { name: 'Dictar comando' })
    expect(button).toBeDisabled()
    fireEvent.click(screen.getByRole('checkbox'))
    expect(button).not.toBeDisabled()
    fireEvent.click(button)
    expect(mocks.start).toHaveBeenCalledTimes(1)
  })
  it('permite probar por texto cuando no hay reconocimiento', async () => {
    renderPage()
    expect(await screen.findByText(/Comandos locales/)).toBeInTheDocument()
    expect(screen.getByText(/Puedes probar todo el flujo escribiendo/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Dictar comando' })).toBeDisabled()
  })
  it('no registra al interpretar y pide una confirmación separada', async () => {
    mocks.post.mockResolvedValueOnce(draft).mockResolvedValueOnce({
      data: { data: { kind: 'confirmed', message: 'Pedido piloto registrado' } },
    })
    renderPage()
    fireEvent.change(await screen.findByLabelText('Comando o transcripción'), {
      target: { value: 'Agrega dos cafés americanos a la mesa cuatro' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Interpretar y revisar' }))
    expect(await screen.findByText('Revisa antes de registrar')).toBeInTheDocument()
    expect(mocks.post).toHaveBeenCalledTimes(1)
    expect(mocks.post.mock.calls[0][0]).toBe('/voice-pilot/plan')
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar en base de pruebas' }))
    await waitFor(() =>
      expect(mocks.post).toHaveBeenCalledWith('/voice-pilot/confirm', { draftId: 'draft-1' }),
    )
    expect(await screen.findAllByText('Pedido piloto registrado')).toHaveLength(2)
  })
  it('editar el comando invalida el borrador antes de confirmar', async () => {
    mocks.post.mockResolvedValue(draft)
    renderPage()
    const input = await screen.findByLabelText('Comando o transcripción')
    fireEvent.change(input, { target: { value: 'Agrega dos cafés americanos a la mesa cuatro' } })
    fireEvent.click(screen.getByRole('button', { name: 'Interpretar y revisar' }))
    await screen.findByText('Revisa antes de registrar')
    fireEvent.change(input, { target: { value: 'Agrega tres cafés americanos a la mesa cuatro' } })
    expect(
      screen.queryByRole('button', { name: 'Confirmar en base de pruebas' }),
    ).not.toBeInTheDocument()
  })
  it('muestra cómo iniciar el entorno cuando el piloto está desactivado', async () => {
    mocks.get.mockRejectedValue(new Error('not enabled'))
    renderPage()
    expect(await screen.findByRole('alert')).toHaveTextContent('npm run dev:voice')
  })
})
