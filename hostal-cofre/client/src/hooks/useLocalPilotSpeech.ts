import { useEffect, useRef, useState } from 'react'
import { api } from '../services/api'

export function useLocalPilotSpeech(onTranscript: (text: string) => void) {
  const [listening, setListening] = useState(false)
  const [transcribing, setTranscribing] = useState(false)
  const [error, setError] = useState('')
  const recorder = useRef<MediaRecorder | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const controller = useRef<AbortController | null>(null)
  const active = useRef(true)
  const busy = useRef(false)
  const callback = useRef(onTranscript)
  callback.current = onTranscript
  const supported = Boolean(
    window.isSecureContext &&
    typeof navigator.mediaDevices?.getUserMedia === 'function' &&
    typeof MediaRecorder !== 'undefined',
  )

  function release() {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    stream.current?.getTracks().forEach((track) => track.stop())
    stream.current = null
  }
  useEffect(() => {
    active.current = true
    return () => {
      active.current = false
      const current = recorder.current
      if (current) {
        current.onstop = null
        current.ondataavailable = null
        current.onerror = null
        if (current.state !== 'inactive') current.stop()
      }
      controller.current?.abort()
      release()
    }
  }, [])

  async function start() {
    if (!supported || busy.current) return
    busy.current = true
    setError('')
    try {
      const input = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
      })
      if (!active.current) {
        input.getTracks().forEach((track) => track.stop())
        busy.current = false
        return
      }
      stream.current = input
      const mime = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/ogg;codecs=opus',
        'audio/mp4',
      ].find((type) => MediaRecorder.isTypeSupported(type))
      const current = new MediaRecorder(input, {
        ...(mime ? { mimeType: mime } : {}),
        audioBitsPerSecond: 64000,
      })
      recorder.current = current
      const chunks: Blob[] = []
      current.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data)
      }
      current.onerror = () => {
        current.onstop = null
        release()
        busy.current = false
        if (active.current) {
          setListening(false)
          setError('No se pudo grabar el micrófono. Intenta nuevamente.')
        }
      }
      current.onstop = () => {
        release()
        if (!active.current) return
        setListening(false)
        const audio = new Blob(chunks, {
          type: current.mimeType || mime || 'application/octet-stream',
        })
        if (!audio.size || audio.size > 2 * 1024 * 1024) {
          busy.current = false
          setError('La grabación está vacía o es demasiado grande. Graba hasta 20 segundos.')
          return
        }
        setTranscribing(true)
        controller.current = new AbortController()
        void api
          .post('/voice-pilot/transcribe', audio, {
            headers: { 'Content-Type': audio.type },
            signal: controller.current.signal,
            timeout: 125000,
          })
          .then(({ data }) => {
            if (typeof data.data?.text !== 'string' || !data.data.text.trim())
              throw new Error('empty_transcript')
            if (active.current) callback.current(data.data.text)
          })
          .catch((failure: unknown) => {
            if (active.current)
              setError(
                (failure as { response?: { data?: { error?: string } } }).response?.data?.error ||
                  'No se pudo transcribir en este computador. Revisa que el piloto siga abierto.',
              )
          })
          .finally(() => {
            busy.current = false
            if (active.current) setTranscribing(false)
          })
      }
      current.start()
      setListening(true)
      timer.current = setTimeout(() => {
        if (current.state === 'recording') current.stop()
      }, 20000)
    } catch (failure) {
      release()
      busy.current = false
      if (active.current) {
        setListening(false)
        setError(
          (failure as { name?: string })?.name === 'NotAllowedError'
            ? 'Autoriza el micrófono en el navegador para grabar el comando.'
            : 'No se pudo abrir el micrófono. Comprueba que esté disponible.',
        )
      }
    }
  }
  function stop() {
    if (recorder.current?.state === 'recording') recorder.current.stop()
  }
  return { supported, listening, transcribing, error, start, stop }
}
