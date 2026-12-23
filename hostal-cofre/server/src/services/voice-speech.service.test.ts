import { PassThrough } from 'node:stream'
import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest'
import { localSpeechReady, transcribeLocalAudio, stopLocalSpeech } from './voice-speech.service.js'
import { EventEmitter } from 'node:events'

const mocks = vi.hoisted(() => ({ ready: vi.fn(), spawn: vi.fn() }))
vi.mock('node:fs', () => ({ default: { existsSync: mocks.ready } }))
vi.mock('node:child_process', () => ({ spawn: mocks.spawn }))
let child: EventEmitter & {
  stdin: PassThrough
  stdout: PassThrough
  stderr: PassThrough
  kill: ReturnType<typeof vi.fn>
}
beforeEach(() => {
  vi.clearAllMocks()
  mocks.ready.mockReturnValue(true)
  child = Object.assign(new EventEmitter(), {
    stdin: new PassThrough(),
    stdout: new PassThrough(),
    stderr: new PassThrough(),
    kill: vi.fn(),
  })
  mocks.spawn.mockReturnValue(child)
})
afterEach(() => {
  stopLocalSpeech()
  child.stdout.end()
  child.stderr.end()
  vi.useRealTimers()
})
function sentId() {
  return JSON.parse(child.stdin.read().toString()).id as string
}
function answer(value: unknown) {
  child.stdout.write(JSON.stringify(value) + '\n')
}

describe('motor local de transcripción', () => {
  it('exige el modelo preparado antes de iniciar procesos', async () => {
    mocks.ready.mockReturnValue(false)
    expect(localSpeechReady()).toBe(false)
    await expect(transcribeLocalAudio(Buffer.from('fixture'))).rejects.toMatchObject({
      statusCode: 503,
    })
    expect(mocks.spawn).not.toHaveBeenCalled()
  })
  it('envía el audio por entrada estándar y devuelve texto, sin usar argumentos de proceso para el contenido', async () => {
    const result = transcribeLocalAudio(Buffer.from('private-audio-fixture'))
    const id = sentId()
    answer({ ready: true })
    child.stdout.write('not-json\n')
    answer({ id, text: 'Muestra el menú' })
    await expect(result).resolves.toBe('Muestra el menú')
    expect(JSON.stringify(mocks.spawn.mock.calls[0][1])).not.toContain('private-audio-fixture')
  })
  it('limita la inferencia a una grabación simultánea', async () => {
    const result = transcribeLocalAudio(Buffer.from('fixture'))
    const id = sentId()
    await expect(transcribeLocalAudio(Buffer.from('another'))).rejects.toMatchObject({
      statusCode: 429,
    })
    answer({ id, text: 'Muestra las mesas' })
    await expect(result).resolves.toBe('Muestra las mesas')
  })
  it.each(['no_speech', 'audio_duration', 'audio_limit', 'invalid_audio'])(
    'rechaza un resultado no utilizable: %s',
    async (reason) => {
      const result = transcribeLocalAudio(Buffer.from('fixture'))
      answer({ id: sentId(), error: reason })
      await expect(result).rejects.toMatchObject({ statusCode: 422 })
    },
  )
  it('informa si el intérprete local no puede iniciarse', async () => {
    const result = transcribeLocalAudio(Buffer.from('fixture'))
    child.emit('error', new Error('process failed'))
    await expect(result).rejects.toMatchObject({ statusCode: 503 })
  })
  it('interrumpe una inferencia que supera el límite de tiempo', async () => {
    vi.useFakeTimers()
    const result = transcribeLocalAudio(Buffer.from('fixture'))
    const assertion = expect(result).rejects.toMatchObject({ statusCode: 503 })
    vi.advanceTimersByTime(120000)
    await assertion
    expect(child.kill).toHaveBeenCalledOnce()
  })
})
