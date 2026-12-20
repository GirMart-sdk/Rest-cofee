import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../services/api'
import { formatCOP } from '../utils/format'

type Payment = { id: string; receiptNumber: string; paymentStatus: string; total: number }

export default function PaymentReturnPage() {
  const [params] = useSearchParams()
  const orderId = params.get('order') || ''
  const [payment, setPayment] = useState<Payment | null>(null)
  const [error, setError] = useState('')
  const [paymentLink, setPaymentLink] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!orderId) {
      setError('Falta la referencia del pedido.')
      return
    }
    let active = true
    let timer: ReturnType<typeof setTimeout> | undefined
    let count = 0
    const controller = new AbortController()
    const poll = async () => {
      try {
        const result = await api.get(`/payments/orders/${encodeURIComponent(orderId)}`, {
          headers: { 'X-Order-Token': sessionStorage.getItem(`order-token:${orderId}`) || '' },
          signal: controller.signal,
        })
        if (!active) return
        setPayment(result.data.data)
        if (result.data.data.paymentStatus === 'pending' && ++count < 60)
          timer = setTimeout(() => {
            void poll()
          }, 5000)
      } catch {
        if (active)
          setError(
            'No pudimos consultar este pedido. Inicia sesión con la cuenta que lo creó o usa el navegador donde realizaste la compra.',
          )
      }
    }
    void poll()
    return () => {
      active = false
      controller.abort()
      if (timer) clearTimeout(timer)
    }
  }, [orderId])
  const retry = async () => {
    setBusy(true)
    setError('')
    try {
      const result = await api.post(
        '/payments/create-transaction',
        { orderId },
        { headers: { 'X-Order-Token': sessionStorage.getItem(`order-token:${orderId}`) || '' } },
      )
      if (result.data.data.alreadyPaid)
        setPayment((current) => current && { ...current, paymentStatus: 'paid' })
      else setPaymentLink(result.data.data.payment_link)
    } catch {
      setError('El pago no está disponible. Tu pedido sigue guardado; contacta al restaurante.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="section-padding pt-28">
      <div className="container-main max-w-xl space-y-5">
        <h1 className="text-3xl font-display">Estado del pago</h1>
        {error && <p role="alert">{error}</p>}
        {!error && !payment && <p role="status">Consultando confirmación…</p>}
        {payment && (
          <>
            <p>Pedido: {payment.receiptNumber || payment.id}</p>
            <p>Total: {formatCOP(payment.total)}</p>
            <p role="status">
              {payment.paymentStatus === 'paid'
                ? 'Pago confirmado'
                : payment.paymentStatus === 'failed'
                  ? 'El pago no fue aprobado'
                  : 'Pago pendiente de confirmación. No vuelvas a pagar si ya recibiste un débito.'}
            </p>
            {payment.paymentStatus !== 'paid' && (
              <button className="btn-primary" disabled={busy} onClick={() => void retry()}>
                Consultar opciones de pago
              </button>
            )}
            {paymentLink && (
              <a className="block underline" href={paymentLink}>
                Continuar al pago seguro
              </a>
            )}
          </>
        )}
        <Link className="block underline" to="/menu">
          Volver al menú
        </Link>
      </div>
    </section>
  )
}
