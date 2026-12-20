import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const mock = vi.hoisted(() => {
  const state: {
    requestHandler?: (config: { headers: Record<string, string> }) => unknown
    onFulfilled?: (res: unknown) => unknown
    onRejected?: (err: {
      response?: { status?: number }
      config?: Record<string, unknown>
    }) => Promise<unknown>
  } = {}

  const mockRefreshPost = vi.fn()

  const apiCallable = Object.assign(
    vi.fn(() => Promise.resolve({ data: {} })),
    {
      get: vi.fn(() => Promise.resolve({ data: {} })),
      post: vi.fn(() => Promise.resolve({ data: {} })),
      patch: vi.fn(() => Promise.resolve({ data: {} })),
      delete: vi.fn(() => Promise.resolve({ data: {} })),
      interceptors: {
        request: {
          use: vi.fn((fn: typeof state.requestHandler) => {
            state.requestHandler = fn
          }),
        },
        response: {
          use: vi.fn((onOk: typeof state.onFulfilled, onErr: typeof state.onRejected) => {
            state.onFulfilled = onOk
            state.onRejected = onErr
          }),
        },
      },
      defaults: { headers: { common: {} } },
    },
  )

  return { state, mockRefreshPost, apiCallable }
})

vi.mock('axios', () => ({
  __esModule: true,
  default: {
    create: vi.fn(() => mock.apiCallable),
    post: mock.mockRefreshPost,
  },
}))

import {
  api,
  refreshTokens,
  clearTokens,
  setAccessToken,
  getAccessToken,
  whatsappService,
} from './api'

beforeEach(() => {
  clearTokens()
  vi.clearAllMocks()
  vi.stubGlobal('location', { href: '' })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
})

describe('api client', () => {
  it('attaches the Bearer token to outgoing requests', () => {
    setAccessToken('abc123')
    const config = { headers: {} }
    const result = mock.state.requestHandler!(config)
    expect(result).toMatchObject({ headers: { Authorization: 'Bearer abc123' } })
  })

  it('does not attach a token when none is set', () => {
    const config = { headers: {} }
    const result = mock.state.requestHandler!(config)
    expect(result).toMatchObject({ headers: {} })
  })

  it('does not persist the access token to localStorage', () => {
    setAccessToken('abc123')
    expect(localStorage.getItem('hostal-cofee-token')).toBeNull()
    expect(getAccessToken()).toBe('abc123')
  })

  it('refreshes the token on 401 and retries the original request', async () => {
    setAccessToken('old-token')

    mock.mockRefreshPost.mockResolvedValue({
      data: { data: { accessToken: 'new-token' } },
    })

    const originalConfig = {
      url: '/api/menu',
      headers: {},
      _retry: undefined as boolean | undefined,
    }

    await mock.state.onRejected!({
      response: { status: 401 },
      config: originalConfig,
    })

    expect(mock.mockRefreshPost).toHaveBeenCalledWith(
      '/api/auth/refresh',
      {},
      { withCredentials: true },
    )
    expect(getAccessToken()).toBe('new-token')
    expect(mock.apiCallable).toHaveBeenCalledWith(expect.objectContaining({ url: '/api/menu' }))
  })

  it('rejects a 401 when the refresh request fails', async () => {
    setAccessToken('old-token')
    mock.mockRefreshPost.mockRejectedValue(new Error('no cookie'))
    const originalConfig = { url: '/api/menu', headers: {} }
    await expect(
      mock.state.onRejected!({ response: { status: 401 }, config: originalConfig }),
    ).rejects.toBeDefined()
    expect(getAccessToken()).toBeNull()
  })

  it('does not retry twice for the same request', async () => {
    const originalConfig = { url: '/api/menu', headers: {}, _retry: true }

    await expect(
      mock.state.onRejected!({ response: { status: 401 }, config: originalConfig }),
    ).rejects.toBeDefined()
    expect(mock.mockRefreshPost).not.toHaveBeenCalled()
  })

  it('rejects errors that are not 401', async () => {
    const originalConfig = { url: '/api/menu', headers: {} }
    await expect(
      mock.state.onRejected!({ response: { status: 500 }, config: originalConfig }),
    ).rejects.toBeDefined()
  })

  it('does not trigger the refresh flow for auth endpoint 401s (e.g. failed login)', async () => {
    const originalConfig = { url: '/api/auth/login', headers: {} }
    await expect(
      mock.state.onRejected!({ response: { status: 401 }, config: originalConfig }),
    ).rejects.toBeDefined()
    expect(mock.mockRefreshPost).not.toHaveBeenCalled()
    expect(location.href).toBe('')
  })

  it('redirects to login when the refresh fails to produce a token', async () => {
    setAccessToken('old-token')
    mock.mockRefreshPost.mockResolvedValue({ data: { data: {} } })

    const originalConfig = { url: '/api/menu', headers: {}, _retry: undefined }
    await expect(
      mock.state.onRejected!({ response: { status: 401 }, config: originalConfig }),
    ).rejects.toBeDefined()

    expect(location.href).toBe('/login')
  })

  it('queues concurrent 401s and retries them after the refresh completes', async () => {
    setAccessToken('old-token')

    let resolveRefresh!: (value: unknown) => void
    mock.mockRefreshPost.mockReturnValue(
      new Promise((res) => {
        resolveRefresh = res
      }),
    )

    const originalConfig = { url: '/api/menu', headers: {}, _retry: undefined }
    const first = mock.state.onRejected!({ response: { status: 401 }, config: originalConfig })

    const queuedConfig = { url: '/api/orders', headers: {}, _retry: undefined }
    const second = mock.state.onRejected!({ response: { status: 401 }, config: queuedConfig })

    resolveRefresh({ data: { data: { accessToken: 'new-token' } } })
    await Promise.all([first, second])

    expect(getAccessToken()).toBe('new-token')
    expect(mock.apiCallable).toHaveBeenCalledWith(expect.objectContaining({ url: '/api/menu' }))
    expect(mock.apiCallable).toHaveBeenCalledWith(expect.objectContaining({ url: '/api/orders' }))
    expect(mock.apiCallable).toHaveBeenCalledWith(
      expect.objectContaining({ headers: { Authorization: 'Bearer new-token' } }),
    )
  })

  it('is an axios instance with the /api base URL', () => {
    expect(api).toBeDefined()
  })

  it('returns successful responses unchanged through the response interceptor', () => {
    const response = { data: { ok: true } }
    expect(mock.state.onFulfilled!(response)).toBe(response)
  })

  it('clearTokens clears the in-memory access token', () => {
    setAccessToken('abc')
    clearTokens()
    expect(getAccessToken()).toBeNull()
  })

  it('refreshTokens stores the new access token on success', async () => {
    mock.mockRefreshPost.mockResolvedValue({
      data: { data: { accessToken: 'new-token' } },
    })

    const ok = await refreshTokens()

    expect(ok).toBe(true)
    expect(mock.mockRefreshPost).toHaveBeenCalledWith(
      '/api/auth/refresh',
      {},
      { withCredentials: true },
    )
    expect(getAccessToken()).toBe('new-token')
  })

  it('refreshTokens clears the token and returns false when the request fails', async () => {
    setAccessToken('old')
    mock.mockRefreshPost.mockRejectedValue(new Error('nope'))

    const ok = await refreshTokens()

    expect(ok).toBe(false)
    expect(getAccessToken()).toBeNull()
  })

  it('refreshTokens returns false when the response has no access token', async () => {
    mock.mockRefreshPost.mockResolvedValue({ data: { data: {} } })
    const ok = await refreshTokens()
    expect(ok).toBe(false)
    expect(mock.mockRefreshPost).toHaveBeenCalledWith(
      '/api/auth/refresh',
      {},
      { withCredentials: true },
    )
  })

  it('whatsappService opens a WhatsApp chat for orders', () => {
    const openSpy = vi.spyOn(window, 'open').mockReturnValue(null)
    whatsappService.sendOrder('573001234567', 'Resumen del pedido')
    expect(openSpy).toHaveBeenCalledWith(expect.stringContaining('wa.me/573001234567'), '_blank')
  })

  it('whatsappService opens a WhatsApp chat for reservations', () => {
    const openSpy = vi.spyOn(window, 'open').mockReturnValue(null)
    whatsappService.sendReservation('573001234567', 'Reserva confirmada')
    expect(openSpy).toHaveBeenCalledWith(expect.stringContaining('wa.me/573001234567'), '_blank')
  })
  it('does not redirect an anonymous request or retry a missing config', async () => {
    await expect(
      mock.state.onRejected!({
        response: { status: 401 },
        config: { url: '/payments/create-transaction', headers: {} },
      }),
    ).rejects.toBeDefined()
    await expect(mock.state.onRejected!({ response: { status: 401 } })).rejects.toBeDefined()
    expect(mock.mockRefreshPost).not.toHaveBeenCalled()
    expect(location.href).toBe('')
  })
  it('shares one refresh request and never restores a logged-out session', async () => {
    let resolve!: (value: unknown) => void
    mock.mockRefreshPost.mockReturnValueOnce(
      new Promise((done) => {
        resolve = done
      }),
    )
    const first = refreshTokens()
    const second = refreshTokens()
    expect(mock.mockRefreshPost).toHaveBeenCalledTimes(1)
    clearTokens()
    resolve({ data: { data: { accessToken: 'stale-token' } } })
    expect(await first).toBe(false)
    expect(await second).toBe(false)
    expect(getAccessToken()).toBeNull()
  })
  it('preserves a newer login while an older refresh completes or fails', async () => {
    let resolve!: (value: unknown) => void
    mock.mockRefreshPost.mockReturnValueOnce(
      new Promise((done) => {
        resolve = done
      }),
    )
    const pending = refreshTokens()
    setAccessToken('new-session')
    resolve({ data: { data: { accessToken: 'old-session' } } })
    expect(await pending).toBe(true)
    expect(getAccessToken()).toBe('new-session')
    let reject!: (error: Error) => void
    mock.mockRefreshPost.mockReturnValueOnce(
      new Promise((_done, fail) => {
        reject = fail
      }),
    )
    const failing = refreshTokens()
    setAccessToken('latest-session')
    reject(new Error('offline'))
    expect(await failing).toBe(false)
    expect(getAccessToken()).toBe('latest-session')
  })
  it('does not open WhatsApp without a valid destination', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    expect(whatsappService.sendOrder('', 'test')).toBe(false)
    expect(whatsappService.sendReservation('invalid', 'test')).toBe(false)
    expect(open).not.toHaveBeenCalled()
    open.mockRestore()
  })
})
