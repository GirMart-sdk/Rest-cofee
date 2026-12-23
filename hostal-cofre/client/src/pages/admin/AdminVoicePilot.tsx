import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { FiMic, FiSquare } from 'react-icons/fi'
import { api } from '../../services/api'
import { usePilotSpeech } from '../../hooks/usePilotSpeech'

type Result = {
  kind: 'query' | 'draft' | 'clarification' | 'confirmed'
  id?: string
  title?: string
  message?: string
  lines?: string[]
  expiresAt?: string
}
type PilotStatus = {
  enabled: boolean
  provider: 'local' | 'openai'
  modelConfigured: boolean
  speechReady?: boolean
}
const examples = [
  'Muestra el menú',
  'Muestra las mesas',
  'Agrega dos cafés americanos y un desayuno tradicional a la mesa cuatro',
  'Muestra los pedidos de la mesa cuatro',
  'Reserva la mesa dos mañana a las 19:00 para dos personas',
  'Muestra las reservas',
]

export default function AdminVoicePilot() {
  const [status, setStatus] = useState<PilotStatus | null>(null)
  const [text, setText] = useState('')
  const [fields, setFields] = useState({
    tableNumber: '',
    name: '',
    phone: '',
    date: '',
    time: '',
    guests: '',
  })
  const [result, setResult] = useState<Result | null>(null)
  const [history, setHistory] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [consent, setConsent] = useState(false)
  const generation = useRef(0)
  const mounted = useRef(true)
  const inFlight = useRef(false)
  const voice = usePilotSpeech(
    (transcript) => {
      setText(transcript)
      setResult(null)
      generation.current++
    },
    { provider: status?.speechReady ? 'local' : 'browser' },
  )

  useEffect(() => {
    mounted.current = true
    let active = true
    api
      .get('/voice-pilot/status')
      .then(({ data }) => {
        if (active) setStatus(data.data)
      })
      .catch(() => {
        if (active)
          setError(
            'El piloto requiere el entorno aislado. Inícialo con npm run dev:voice y abre su dirección en el puerto 3312.',
          )
      })
    return () => {
      active = false
      mounted.current = false
    }
  }, [])

  function editText(value: string) {
    setText(value)
    setResult(null)
    generation.current++
  }
  function editField(key: keyof typeof fields, value: string) {
    setFields((current) => ({ ...current, [key]: value }))
    setResult(null)
    generation.current++
  }
  function errorMessage(value: unknown) {
    const response = (
      value as { response?: { data?: { error?: string; errors?: Array<{ message: string }> } } }
    ).response?.data
    return (
      response?.error ||
      response?.errors?.map((item) => item.message).join('. ') ||
      'No se pudo completar la solicitud. No confirmes otro borrador sin comprobar el resultado.'
    )
  }
  async function plan() {
    if (inFlight.current || !text.trim()) return
    inFlight.current = true
    setBusy(true)
    setError('')
    setResult(null)
    const version = generation.current
    const context = Object.fromEntries(
      Object.entries(fields)
        .filter(([, value]) => value !== '')
        .map(([key, value]) => [
          key,
          ['tableNumber', 'guests'].includes(key) ? Number(value) : value,
        ]),
    )
    try {
      const response = await api.post('/voice-pilot/plan', { text, context })
      if (mounted.current && generation.current === version) setResult(response.data.data)
    } catch (err) {
      if (mounted.current && generation.current === version) setError(errorMessage(err))
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }
  async function confirm() {
    if (inFlight.current || result?.kind !== 'draft' || !result.id) return
    inFlight.current = true
    setBusy(true)
    setError('')
    try {
      const response = await api.post('/voice-pilot/confirm', { draftId: result.id })
      setResult(response.data.data)
      setHistory((current) => [response.data.data.message, ...current].slice(0, 10))
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-display text-gray-900">Asistente de voz · Piloto</h1>
        <p className="text-gray-600 mt-2">
          Prueba órdenes habladas o escritas y revisa lo que el sistema entendió.
        </p>
      </div>
      <div className="rounded-xl bg-amber-50 border border-amber-300 p-4 text-amber-950">
        <strong>Base de pruebas independiente.</strong> Los registros de esta pantalla pertenecen al
        piloto. No se procesan pagos ni notificaciones externas. Usa nombres y teléfonos ficticios.
      </div>
      {error && (
        <p role="alert" className="rounded-lg bg-red-50 text-red-800 p-4">
          {error}
        </p>
      )}
      {!status ? (
        <p>Esperando el entorno del piloto…</p>
      ) : (
        <>
          <div className="text-sm bg-white border rounded-lg p-4">
            Interpretación:{' '}
            <strong>
              {status.provider === 'local' ? 'Comandos locales (sin modelo de IA)' : 'IA de OpenAI'}
            </strong>
            .{' '}
            {status.provider === 'openai' &&
              !status.modelConfigured &&
              'Faltan la clave y el modelo del proveedor.'}{' '}
            {status.provider === 'local' &&
              'Utiliza los ejemplos para empezar; la conversación libre requiere configurar el proveedor.'}
          </div>
          <div className="flex flex-wrap gap-2">
            {examples.map((example) => (
              <button
                key={example}
                type="button"
                disabled={busy}
                onClick={() => editText(example)}
                className="text-sm text-left rounded-full border bg-white px-3 py-2 hover:bg-amber-50 disabled:opacity-50"
              >
                {example}
              </button>
            ))}
          </div>
          <section className="bg-white rounded-xl border p-5 space-y-4">
            <label className="block font-semibold" htmlFor="voice-command">
              Comando o transcripción
            </label>
            <textarea
              id="voice-command"
              value={text}
              maxLength={1000}
              disabled={busy || voice.listening || voice.transcribing}
              onChange={(event) => editText(event.target.value)}
              rows={3}
              className="input-field w-full border rounded-lg p-3"
              placeholder="Agrega dos cafés americanos a la mesa cuatro"
            />
            <label className="flex gap-2 text-sm text-gray-600">
              <input
                type="checkbox"
                checked={consent}
                disabled={voice.listening || voice.transcribing}
                onChange={(event) => setConsent(event.target.checked)}
              />
              {status.speechReady
                ? 'Permito grabar este comando y transcribirlo en este computador. Usaré datos ficticios.'
                : 'Permito el reconocimiento de voz del navegador para esta prueba. Puede enviar el audio a su proveedor; no dictaré datos reales de clientes.'}
            </label>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={!voice.supported || !consent || busy || voice.transcribing}
                onClick={voice.listening ? voice.stop : voice.start}
                className="btn-outline flex items-center gap-2 disabled:opacity-50"
              >
                {voice.listening ? <FiSquare /> : <FiMic />}
                {voice.transcribing
                  ? 'Transcribiendo…'
                  : voice.listening
                    ? 'Detener micrófono'
                    : 'Dictar comando'}
              </button>
              <button
                type="button"
                disabled={!text.trim() || busy || voice.listening || voice.transcribing}
                onClick={() => void plan()}
                className="btn-primary disabled:opacity-50"
              >
                {busy ? 'Procesando…' : 'Interpretar y revisar'}
              </button>
            </div>
            {!voice.supported && (
              <p className="text-sm text-gray-600">
                El reconocimiento de voz no está disponible en este navegador o contexto. Puedes
                probar todo el flujo escribiendo.
              </p>
            )}
            {voice.listening && <p role="status">Escuchando… habla y espera la transcripción.</p>}
            {voice.transcribing && (
              <p role="status">
                Transcribiendo en este computador… la primera vez puede tardar un poco más.
              </p>
            )}
            {status.speechReady && (
              <p className="text-sm text-gray-600">
                Voz local con Whisper. Habla hasta 20 segundos y pulsa «Detener micrófono». El audio
                no se envía al servicio de voz del navegador.
              </p>
            )}
            {voice.error && (
              <p role="alert" className="text-red-700">
                {voice.error}
              </p>
            )}
            <fieldset
              disabled={busy || voice.listening || voice.transcribing}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
            >
              <legend className="font-semibold mb-3">
                Datos adicionales (prevalecen sobre el comando)
              </legend>
              {(
                [
                  ['tableNumber', 'Mesa', 'number'],
                  ['name', 'Nombre ficticio', 'text'],
                  ['phone', 'Teléfono ficticio', 'tel'],
                  ['date', 'Fecha de reserva', 'date'],
                  ['time', 'Hora Colombia', 'time'],
                  ['guests', 'Personas', 'number'],
                ] as const
              ).map(([key, label, type]) => (
                <label key={key} className="text-sm">
                  {label}
                  <input
                    type={type}
                    min={type === 'number' ? 1 : undefined}
                    maxLength={100}
                    value={fields[key]}
                    onChange={(event) => editField(key, event.target.value)}
                    className="mt-1 w-full border rounded-lg p-2"
                  />
                </label>
              ))}
            </fieldset>
          </section>
          {result && (
            <section aria-live="polite" className="rounded-xl border bg-white p-5 space-y-3">
              <h2 className="font-display text-xl">
                {result.kind === 'draft'
                  ? 'Revisa antes de registrar'
                  : result.title || 'Respuesta del asistente'}
              </h2>
              {result.message && <p>{result.message}</p>}
              {result.lines?.length === 0 && <p>No hay registros para esta consulta.</p>}
              <ul className="space-y-2">
                {result.lines?.map((line, index) => (
                  <li key={index}>{line}</li>
                ))}
              </ul>
              {result.kind === 'draft' && (
                <>
                  <p className="text-sm text-gray-500">
                    Caduca en 10 minutos. No se ha creado todavía el pedido ni la reserva.
                  </p>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      disabled={busy || voice.listening || voice.transcribing}
                      onClick={() => void confirm()}
                      className="btn-primary disabled:opacity-50"
                    >
                      Confirmar en base de pruebas
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setResult(null)}
                      className="btn-outline"
                    >
                      Descartar borrador
                    </button>
                  </div>
                </>
              )}
            </section>
          )}
          <div className="flex gap-4 text-primary underline">
            <Link to="/admin/pedidos">Ver pedidos de prueba</Link>
            <Link to="/admin/reservas">Ver reservas de prueba</Link>
            <Link to="/admin/menu">Ver menú de prueba</Link>
          </div>
          {history.length > 0 && (
            <section>
              <h2 className="font-semibold">Confirmaciones de esta sesión</h2>
              <ul className="mt-2 space-y-2">
                {history.map((item, index) => (
                  <li key={index} className="text-sm text-gray-700">
                    {item}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  )
}
