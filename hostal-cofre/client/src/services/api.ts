import axios from 'axios'

let accessToken: string | null = null
let sessionGeneration = 0

export function getAccessToken(): string | null {
  return accessToken
}

export function setAccessToken(token: string | null): void {
  sessionGeneration++
  accessToken = token
}

export function clearTokens(): void {
  sessionGeneration++
  accessToken = null
}

let refreshPromise: Promise<boolean> | null = null
export async function refreshTokens(): Promise<boolean> {
  if (refreshPromise) return refreshPromise
  const generation = sessionGeneration
  refreshPromise = (async () => {
    try {
      const res = await axios.post('/api/auth/refresh', {}, { withCredentials: true })
      if (generation !== sessionGeneration) return Boolean(accessToken)
      const nextAccessToken = res.data.data.accessToken
      accessToken = nextAccessToken || null
      return Boolean(nextAccessToken)
    } catch {
      if (generation === sessionGeneration) accessToken = null
      return false
    }
  })()
  try {
    return await refreshPromise
  } finally {
    refreshPromise = null
  }
}

export const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = getAccessToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

let isRefreshing = false
let failedQueue: Array<{ resolve: (value: unknown) => void; reject: (reason?: unknown) => void }> =
  []

const processQueue = (error: unknown, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) prom.reject(error)
    else prom.resolve(token)
  })
  failedQueue = []
}

const isAuthEndpoint = (url?: string) => !!url && url.includes('/auth/')

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config
    if (!originalRequest) return Promise.reject(error)
    if (
      error.response?.status === 401 &&
      !originalRequest._retry &&
      !isAuthEndpoint(originalRequest.url) &&
      Boolean(getAccessToken())
    ) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject })
        }).then((token) => {
          originalRequest.headers.Authorization = `Bearer ${token}`
          return api(originalRequest)
        })
      }

      originalRequest._retry = true
      isRefreshing = true

      try {
        const ok = await refreshTokens()
        if (!ok) {
          processQueue(new Error('Refresh failed'), null)
          window.location.href = '/login'
          return Promise.reject(error)
        }
        const newToken = getAccessToken()
        processQueue(null, newToken)
        originalRequest.headers.Authorization = `Bearer ${newToken}`
        return api(originalRequest)
      } finally {
        isRefreshing = false
      }
    }
    return Promise.reject(error)
  },
)

export const whatsappService = {
  sendOrder: (phone: string, orderSummary: string) => {
    if (!/^\d{10,15}$/.test(phone)) return false
    const message = encodeURIComponent(
      `🍽️ *Nuevo Pedido - Hostal Cofee*\n\n${orderSummary}\n\n¡Gracias por tu pedido!`,
    )
    window.open(`https://wa.me/${phone}?text=${message}`, '_blank')
  },
  sendReservation: (phone: string, reservation: string) => {
    if (!/^\d{10,15}$/.test(phone)) return false
    const message = encodeURIComponent(`📅 *Nueva Reserva - Hostal Cofee*\n\n${reservation}`)
    window.open(`https://wa.me/${phone}?text=${message}`, '_blank')
  },
}
