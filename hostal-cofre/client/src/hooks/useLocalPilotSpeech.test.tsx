import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { usePilotSpeech } from './usePilotSpeech'

const mocks = vi.hoisted(() => ({ post: vi.fn(), media: vi.fn(), stop: vi.fn() }))
vi.mock('../services/api', () => ({ api: { post: mocks.post } }))
const originalMedia = Object.getOwnPropertyDescriptor(navigator, 'mediaDevices')
class FakeRecorder {
  static current: FakeRecorder | null = null
  static isTypeSupported(type: string) {
    return type.startsWith('audio/webm')
  }
  state = 'inactive'
  mimeType = 'audio/webm'
  payload = new Blob(['fixture audio'])
  onstop: (() => void) | null = null
  onerror: (() => void) | null = null
  ondataavailable: ((event: { data: Blob }) => void) | null = null
  constructor() {
    FakeRecorder.current = this
  }
  start() {
    this.state = 'recording'
  }
  stop() {
    this.state = 'inactive'
    this.ondataavailable?.({ data: this.payload })
    this.onstop?.()
  }
}
const stream = () => ({ getTracks: () => [{ stop: mocks.stop }] })
beforeEach(() => {
  vi.clearAllMocks()
  FakeRecorder.current = null
  vi.stubGlobal('isSecureContext', true)
  vi.stubGlobal('MediaRecorder', FakeRecorder)
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: { getUserMedia: mocks.media },
  })
  mocks.media.mockResolvedValue(stream())
  mocks.post.mockResolvedValue({ data: { success: true, data: { text: 'Muestra el menú' } } })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  if (originalMedia) Object.defineProperty(navigator, 'mediaDevices', originalMedia)
  else Reflect.deleteProperty(navigator, 'mediaDevices')
})
const capture = (callback = vi.fn()) =>
  renderHook(() => usePilotSpeech(callback, { provider: 'local' }))

describe('grabación y transcripción local', () => {
  it('solo abre el micrófono al pulsar grabar y envía el audio al detenerlo', async () => {
    const callback = vi.fn()
    const { result } = capture(callback)
    expect(mocks.media).not.toHaveBeenCalled()
    await act(async () => {
      await result.current.start()
    })
    expect(result.current.listening).toBe(true)
    expect(mocks.post).not.toHaveBeenCalled()
    await act(async () => result.current.stop())
    expect(mocks.post).toHaveBeenCalledWith(
      '/voice-pilot/transcribe',
      expect.any(Blob),
      expect.objectContaining({ headers: { 'Content-Type': 'audio/webm' } }),
    )
    expect(callback).toHaveBeenCalledExactlyOnceWith('Muestra el menú')
    expect(mocks.stop).toHaveBeenCalledOnce()
    expect(result.current.transcribing).toBe(false)
  })
  it('explica la denegación del micrófono sin enviar audio', async () => {
    mocks.media.mockRejectedValue(Object.assign(new Error('denied'), { name: 'NotAllowedError' }))
    const { result } = capture()
    await act(async () => {
      await result.current.start()
    })
    expect(result.current.error).toContain('Autoriza el micrófono')
    expect(mocks.post).not.toHaveBeenCalled()
  })
  it('no envía una grabación vacía', async () => {
    const { result } = capture()
    await act(async () => {
      await result.current.start()
    })
    FakeRecorder.current!.payload = new Blob([])
    await act(async () => result.current.stop())
    expect(mocks.post).not.toHaveBeenCalled()
    expect(result.current.error).toContain('vacía')
  })
  it('muestra un error del motor local y libera las pistas', async () => {
    mocks.post.mockRejectedValue({ response: { data: { error: 'Motor local no disponible' } } })
    const { result } = capture()
    await act(async () => {
      await result.current.start()
    })
    await act(async () => result.current.stop())
    expect(result.current.error).toBe('Motor local no disponible')
    expect(result.current.transcribing).toBe(false)
    expect(mocks.stop).toHaveBeenCalledOnce()
  })
  it('detiene automáticamente una grabación a los veinte segundos', async () => {
    vi.useFakeTimers()
    const { result } = capture()
    await act(async () => {
      await result.current.start()
    })
    await act(async () => {
      vi.advanceTimersByTime(20000)
    })
    expect(result.current.listening).toBe(false)
    expect(mocks.post).toHaveBeenCalledOnce()
  })
  it('libera el micrófono al desmontar sin subir una grabación parcial', async () => {
    const { result, unmount } = capture()
    await act(async () => {
      await result.current.start()
    })
    unmount()
    expect(mocks.stop).toHaveBeenCalledOnce()
    expect(mocks.post).not.toHaveBeenCalled()
  })
  it('no graba en un origen inseguro', async () => {
    vi.stubGlobal('isSecureContext', false)
    const { result } = capture()
    await act(async () => {
      await result.current.start()
    })
    expect(result.current.supported).toBe(false)
    expect(mocks.media).not.toHaveBeenCalled()
  })
})
