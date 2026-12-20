import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../services/api'

export default function ResetPasswordPage() {
  const [token] = useState(
    () => new URLSearchParams(window.location.hash.slice(1)).get('token') || '',
  )
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [message, setMessage] = useState('')
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    window.history.replaceState(null, '', window.location.pathname)
  }, [])
  return (
    <section className="section-padding pt-28">
      <form
        className="container-main max-w-md space-y-5"
        onSubmit={async (event) => {
          event.preventDefault()
          if (password !== confirm) {
            setMessage('Las contraseñas no coinciden.')
            return
          }
          setBusy(true)
          try {
            await api.post('/auth/reset-password', { token, newPassword: password })
            setDone(true)
            setMessage('Contraseña actualizada. Inicia sesión de nuevo.')
          } catch {
            setMessage(
              'No se pudo cambiar la contraseña. Revisa sus requisitos o solicita un enlace nuevo.',
            )
          } finally {
            setBusy(false)
          }
        }}
      >
        <h1 className="text-3xl font-display">Nueva contraseña</h1>
        {message && <p role="status">{message}</p>}
        {!token && <p>El enlace no es válido. Solicita uno nuevo.</p>}
        {!done && token && (
          <>
            <p>Usa al menos 8 caracteres con mayúscula, minúscula, número y símbolo.</p>
            <label className="block">
              Contraseña
              <input
                className="input-field"
                autoComplete="new-password"
                type="password"
                minLength={8}
                maxLength={100}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </label>
            <label className="block">
              Confirmar contraseña
              <input
                className="input-field"
                autoComplete="new-password"
                type="password"
                required
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
              />
            </label>
            <button className="btn-primary" disabled={busy}>
              Guardar contraseña
            </button>
          </>
        )}
        <Link className="block underline" to="/login">
          Iniciar sesión
        </Link>
      </form>
    </section>
  )
}
