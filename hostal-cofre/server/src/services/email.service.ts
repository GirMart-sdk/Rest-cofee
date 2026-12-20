import { config } from '../config/index.js'

export function emailEnabled() {
  return Boolean(config.email.apiKey && config.email.from)
}

export async function sendPasswordReset(to: string, url: string, id: string) {
  if (process.env.NODE_ENV === 'test') return
  if (!emailEnabled())
    throw Object.assign(new Error('Password recovery email is not configured'), { statusCode: 503 })
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    signal: AbortSignal.timeout(10000),
    headers: {
      Authorization: `Bearer ${config.email.apiKey}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': id,
    },
    body: JSON.stringify({
      from: config.email.from,
      to: [to],
      subject: `${config.restaurant.name}: recuperar contraseña`,
      text: `Solicitaste cambiar tu contraseña. Este enlace vence en 15 minutos y solo puede usarse una vez:\n${url}\nSi no lo solicitaste, ignora este mensaje.`,
    }),
  })
  if (!response.ok)
    throw Object.assign(new Error('Password recovery email could not be sent'), { statusCode: 503 })
}
