import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { createInterface } from 'node:readline'
import { randomUUID } from 'node:crypto'

const server = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const directory = path.resolve(server, '../../.local/voice-pilot/speech-model')
const error = (message: string, statusCode: number) =>
  Object.assign(new Error(message), { statusCode })
let worker: ChildProcessWithoutNullStreams | null = null
let pending: {
  id: string
  resolve: (text: string) => void
  reject: (reason: Error) => void
  timer: ReturnType<typeof setTimeout>
} | null = null

export function localSpeechReady(): boolean {
  return (
    fs.existsSync(path.join(directory, 'ready.json')) &&
    fs.existsSync(path.join(directory, 'model.bin'))
  )
}

export function stopLocalSpeech() {
  const current = worker
  worker = null
  current?.stdin.end()
  current?.kill()
  if (pending) {
    clearTimeout(pending.timer)
    pending.reject(error('La transcripción se interrumpió.', 503))
    pending = null
  }
}

function ensureWorker() {
  if (worker) return worker
  const current = spawn(
    process.env.VOICE_PILOT_PYTHON || 'python',
    ['-u', path.join(server, 'scripts/voice-speech.py'), 'serve', directory],
    {
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...process.env, HF_HUB_OFFLINE: '1', HF_HUB_DISABLE_IMPLICIT_TOKEN: '1' },
    },
  )
  worker = current
  // Drain diagnostics without logging recordings, transcriptions or provider output.
  current.stderr.resume()
  createInterface({ input: current.stdout }).on('line', (line) => {
    let result: { id?: string; text?: string; error?: string }
    try {
      result = JSON.parse(line)
    } catch {
      return
    }
    if (!pending || result.id !== pending.id) return
    const request = pending
    pending = null
    clearTimeout(request.timer)
    if (typeof result.text === 'string' && result.text.trim())
      request.resolve(result.text.trim().slice(0, 1000))
    else {
      const messages: Record<string, string> = {
        no_speech: 'No se detectó voz clara. Acércate al micrófono e intenta de nuevo.',
        audio_duration: 'Graba un comando de hasta 20 segundos.',
        audio_limit: 'El audio supera el límite del piloto.',
      }
      request.reject(
        error(
          messages[result.error ?? ''] || 'No se pudo leer el audio. Intenta grabar otra vez.',
          422,
        ),
      )
    }
  })
  const failed = () => {
    if (worker !== current) return
    worker = null
    if (pending) {
      clearTimeout(pending.timer)
      pending.reject(
        error(
          'No se pudo iniciar la voz local. Ejecuta npm run pilot:speech:setup y reinicia el piloto.',
          503,
        ),
      )
      pending = null
    }
  }
  current.once('error', failed)
  current.once('exit', failed)
  current.stdin.on('error', failed)
  return current
}

export async function transcribeLocalAudio(audio: Buffer): Promise<string> {
  if (!localSpeechReady()) throw error('Prepara la voz local con npm run pilot:speech:setup.', 503)
  if (pending) throw error('Hay otra transcripción en curso. Espera y vuelve a intentar.', 429)
  const current = ensureWorker()
  return new Promise((resolve, reject) => {
    const id = randomUUID()
    const timer = setTimeout(() => {
      stopLocalSpeech()
    }, 120000)
    timer.unref()
    pending = { id, resolve, reject, timer }
    current.stdin.write(JSON.stringify({ id, audio: audio.toString('base64') }) + '\n')
  })
}
