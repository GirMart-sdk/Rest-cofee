import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'

const server = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const local = path.resolve(server, '../../.local/voice-pilot')
const directory = path.join(local, 'speech-model')
fs.mkdirSync(directory, { recursive: true })
console.log(
  'Preparando Whisper base local. La primera vez descarga el modelo; el audio se procesara en este computador.',
)
const child = spawn(
  process.env.VOICE_PILOT_PYTHON || 'python',
  ['-u', path.join(server, 'scripts/voice-speech.py'), 'setup', directory],
  {
    stdio: 'inherit',
    windowsHide: true,
    env: {
      ...process.env,
      HF_HOME: path.join(local, 'speech-cache'),
      HF_HUB_DISABLE_IMPLICIT_TOKEN: '1',
      HF_HUB_DISABLE_XET: '1',
    },
  },
)
child.once('error', () => {
  console.error('No se pudo iniciar Python. Se requiere Python y faster-whisper para la voz local.')
  process.exitCode = 1
})
child.once('exit', (code) => {
  process.exitCode = code ?? 1
})
