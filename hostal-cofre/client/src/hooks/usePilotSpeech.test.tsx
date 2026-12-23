import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { usePilotSpeech } from './usePilotSpeech'

class FakeRecognition {
  static current: FakeRecognition | null = null
  lang = ''
  continuous = true
  interimResults = true
  onresult:
    ((event: { results: Array<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null =
    null
  onerror: ((event: { error: string }) => void) | null = null
  onend: (() => void) | null = null
  start = vi.fn()
  stop = vi.fn()
  abort = vi.fn()
  constructor() {
    FakeRecognition.current = this
  }
}
beforeEach(() => {
  FakeRecognition.current = null
  vi.stubGlobal('isSecureContext', true)
  vi.stubGlobal('SpeechRecognition', undefined)
  vi.stubGlobal('webkitSpeechRecognition', FakeRecognition)
})
afterEach(() => vi.unstubAllGlobals())

describe('captura de voz del piloto', () => {
  it('ofrece entrada escrita si el navegador no expone reconocimiento', () => {
    vi.stubGlobal('webkitSpeechRecognition', undefined)
    const { result } = renderHook(() => usePilotSpeech(vi.fn()))
    expect(result.current.supported).toBe(false)
    act(() => {
      result.current.start()
      result.current.stop()
    })
    expect(FakeRecognition.current).toBeNull()
  })
  it('detiene la escucha al terminar o al pulsar detener', () => {
    const { result } = renderHook(() => usePilotSpeech(vi.fn()))
    act(() => result.current.start())
    act(() => result.current.stop())
    expect(FakeRecognition.current!.stop).toHaveBeenCalledOnce()
    expect(result.current.listening).toBe(false)
    act(() => FakeRecognition.current!.onend?.())
    expect(result.current.listening).toBe(false)
  })
  it('omite transcripciones vacías y explica errores desconocidos', () => {
    const callback = vi.fn()
    const { result } = renderHook(() => usePilotSpeech(callback))
    act(() => result.current.start())
    act(() =>
      FakeRecognition.current!.onresult?.({ results: [{ isFinal: true, 0: { transcript: ' ' } }] }),
    )
    expect(callback).not.toHaveBeenCalled()
    act(() => FakeRecognition.current!.onerror?.({ error: 'unknown' }))
    expect(result.current.error).toContain('Utiliza la entrada de texto')
  })
  it('maneja una excepción al abrir el dispositivo', () => {
    class BrokenRecognition extends FakeRecognition {
      start = vi.fn(() => {
        throw new Error('device unavailable')
      })
    }
    vi.stubGlobal('SpeechRecognition', BrokenRecognition)
    const { result } = renderHook(() => usePilotSpeech(vi.fn()))
    act(() => result.current.start())
    expect(result.current.error).toContain('No se pudo iniciar')
    expect(result.current.listening).toBe(false)
  })
  it('no escucha al montar y entrega solo transcripciones finales en español', () => {
    const callback = vi.fn()
    const { result } = renderHook(() => usePilotSpeech(callback))
    expect(FakeRecognition.current).toBeNull()
    act(() => result.current.start())
    const recognition = FakeRecognition.current!
    expect(recognition.lang).toBe('es-CO')
    expect(recognition.continuous).toBe(false)
    act(() =>
      recognition.onresult?.({
        results: [
          { isFinal: false, 0: { transcript: 'parcial' } },
          { isFinal: true, 0: { transcript: 'Muestra las mesas' } },
        ],
      }),
    )
    expect(callback).toHaveBeenCalledExactlyOnceWith('Muestra las mesas')
  })
  it('ofrece un error legible cuando falla el servicio del navegador', () => {
    const { result } = renderHook(() => usePilotSpeech(vi.fn()))
    act(() => result.current.start())
    act(() => FakeRecognition.current!.onerror?.({ error: 'network' }))
    expect(result.current.error).toContain('Puedes escribir')
    expect(result.current.listening).toBe(false)
  })
  it('libera el micrófono y las devoluciones de llamada al salir', () => {
    const { result, unmount } = renderHook(() => usePilotSpeech(vi.fn()))
    act(() => result.current.start())
    const recognition = FakeRecognition.current!
    unmount()
    expect(recognition.abort).toHaveBeenCalledOnce()
    expect(recognition.onresult).toBeNull()
  })
  it('no inicia reconocimiento en un contexto inseguro', () => {
    vi.stubGlobal('isSecureContext', false)
    const { result } = renderHook(() => usePilotSpeech(vi.fn()))
    act(() => result.current.start())
    expect(result.current.supported).toBe(false)
    expect(FakeRecognition.current).toBeNull()
  })
})
