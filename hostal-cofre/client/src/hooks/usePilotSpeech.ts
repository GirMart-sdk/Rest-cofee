import { useEffect, useRef, useState } from 'react'
import { useLocalPilotSpeech } from './useLocalPilotSpeech'

interface Recognition {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult:
    | ((event: {
        results: ArrayLike<{ isFinal: boolean; [index: number]: { transcript: string } }>
      }) => void)
    | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}
type SpeechWindow = Window & {
  SpeechRecognition?: new () => Recognition
  webkitSpeechRecognition?: new () => Recognition
}

function useBrowserPilotSpeech(onTranscript: (text: string) => void) {
  const [listening, setListening] = useState(false)
  const [error, setError] = useState('')
  const recognition = useRef<Recognition | null>(null)
  const callback = useRef(onTranscript)
  callback.current = onTranscript
  const browser = window as SpeechWindow
  const Constructor = browser.SpeechRecognition ?? browser.webkitSpeechRecognition
  const supported = Boolean(Constructor && window.isSecureContext)

  useEffect(
    () => () => {
      const current = recognition.current
      if (current) {
        current.onresult = null
        current.onerror = null
        current.onend = null
        current.abort()
      }
    },
    [],
  )

  function start() {
    if (!Constructor || !window.isSecureContext || listening) return
    setError('')
    const current = new Constructor()
    current.lang = 'es-CO'
    current.continuous = false
    current.interimResults = false
    current.onresult = (event) => {
      const transcript = Array.from(event.results)
        .filter((result) => result.isFinal)
        .map((result) => result[0].transcript)
        .join(' ')
      if (transcript.trim()) callback.current(transcript)
    }
    current.onerror = (event) => {
      const messages: Record<string, string> = {
        'not-allowed': 'No se autorizó el micrófono. Puedes escribir el comando.',
        'service-not-allowed':
          'El navegador no permite este servicio de voz. Utiliza la entrada de texto.',
        network: 'No se pudo conectar al reconocimiento del navegador. Puedes escribir el comando.',
        'no-speech': 'No se detectó voz. Intenta nuevamente o escribe el comando.',
        'audio-capture': 'No se encontró un micrófono disponible.',
      }
      setError(messages[event.error] ?? 'No se pudo reconocer la voz. Utiliza la entrada de texto.')
      setListening(false)
    }
    current.onend = () => {
      setListening(false)
    }
    recognition.current = current
    try {
      current.start()
      setListening(true)
    } catch {
      setError('No se pudo iniciar el micrófono. Puedes escribir el comando.')
      setListening(false)
    }
  }
  return {
    supported,
    listening,
    error,
    transcribing: false,
    start,
    stop: () => {
      recognition.current?.stop()
      setListening(false)
    },
  }
}

export function usePilotSpeech(
  onTranscript: (text: string) => void,
  options?: { provider: 'local' | 'browser' },
) {
  const browser = useBrowserPilotSpeech(onTranscript)
  const local = useLocalPilotSpeech(onTranscript)
  return options?.provider === 'local' ? local : browser
}
