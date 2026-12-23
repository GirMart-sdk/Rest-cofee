import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  FiArrowLeft,
  FiArrowUpRight,
  FiCheckCircle,
  FiDownload,
  FiLock,
  FiMail,
  FiShield,
} from 'react-icons/fi'
import LegalDocument, { parseLegalDocument } from '../components/legal/LegalDocument'
import { useRestaurantConfig } from '../hooks/useRestaurantConfig'
import privacy from '../../../../PRIVACY.md?raw'
import terms from '../../../../TERMS.md?raw'

export default function LegalPage() {
  const isPrivacy = useLocation().pathname === '/privacidad'
  const documentContent = parseLegalDocument(isPrivacy ? privacy : terms)
  const downloadDocument = () => {
    const blob = new Blob([isPrivacy ? privacy : terms], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `coffee-th-${isPrivacy ? 'privacidad' : 'terminos'}-${documentContent.version}.txt`
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const config = useRestaurantConfig()
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(config.email) ? config.email : ''
  useEffect(() => {
    const previous = document.title
    document.title = `${documentContent.title} | Coffee TH`
    return () => {
      document.title = previous
    }
  }, [documentContent.title])

  const summaries = isPrivacy
    ? [
        {
          icon: FiShield,
          title: 'Datos con una finalidad',
          text: 'Cuentas, pedidos, reservas y seguridad del servicio.',
        },
        {
          icon: FiLock,
          title: 'Almacenamiento explicado',
          text: 'Conoce qué guarda tu navegador y cómo controlarlo.',
        },
        {
          icon: FiCheckCircle,
          title: 'Tus derechos, a la vista',
          text: 'Consulta cómo acceder, corregir o solicitar la eliminación.',
        },
      ]
    : [
        {
          icon: FiCheckCircle,
          title: 'Antes de confirmar',
          text: 'Revisa el pedido, su total y las condiciones del establecimiento.',
        },
        {
          icon: FiShield,
          title: 'Condiciones claras',
          text: 'Información sobre cuentas, reservas, pagos y cancelaciones.',
        },
        {
          icon: FiMail,
          title: 'Atención del establecimiento',
          text: 'Un canal para resolver dudas e incidencias de tu operación.',
        },
      ]
  return (
    <article className="bg-[#f7f8f5] min-h-screen pb-20" aria-labelledby="legal-title">
      <header className="bg-primary-dark text-white pt-28 pb-12 md:pt-16 md:pb-4">
        <div className="container-main max-w-4xl">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm text-white/80 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 rounded md:mt-6"
          >
            <FiArrowLeft aria-hidden="true" /> Volver al inicio
          </Link>
          <p className="mt-10 mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-emerald-200">
            Información para ti
          </p>
          <h1
            id="legal-title"
            className="text-4xl md:text-5xl font-display max-w-3xl leading-tight"
          >
            {documentContent.title}
          </h1>
          <p className="mt-5 max-w-2xl text-white/80 leading-7">
            {isPrivacy
              ? 'Qué información utiliza el servicio, para qué la necesita y qué opciones tienes sobre tus datos.'
              : 'Condiciones para utilizar la aplicación, en la red del establecimiento o por Internet, y gestionar cuentas, pedidos y reservas.'}
          </p>
          <p className="mt-6 text-sm text-white/70">
            Última actualización: <time dateTime="2026-12-23">{documentContent.updated}</time>
            {documentContent.version && (
              <span className="block mt-1">Versión {documentContent.version}</span>
            )}
          </p>
          <button
            type="button"
            onClick={downloadDocument}
            className="mt-5 inline-flex items-center gap-2 rounded-lg border border-white/40 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
          >
            <FiDownload aria-hidden="true" /> Guardar una copia (.txt)
          </button>
        </div>
      </header>
      <div className="container-main max-w-4xl">
        <nav
          aria-label="Privacidad y condiciones"
          className="flex gap-6 border-b border-slate-200 mb-8"
        >
          {[
            { to: '/privacidad', label: 'Privacidad y datos' },
            { to: '/terminos', label: 'Términos de uso' },
          ].map((link) => (
            <Link
              key={link.to}
              to={link.to}
              aria-current={
                (isPrivacy ? '/privacidad' : '/terminos') === link.to ? 'page' : undefined
              }
              className={`py-5 text-sm font-semibold border-b-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-4 ${(isPrivacy && link.to === '/privacidad') || (!isPrivacy && link.to === '/terminos') ? 'border-primary text-primary-dark' : 'border-transparent text-slate-500 hover:text-primary-dark'}`}
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="grid md:grid-cols-3 gap-6 mb-10">
          {summaries.map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex items-start gap-3">
              <span className="rounded-full bg-primary/10 p-2.5 text-primary-dark">
                <Icon aria-hidden="true" size={18} />
              </span>
              <div>
                <p className="font-semibold text-slate-900 text-sm">{title}</p>
                <p className="text-sm text-slate-600 leading-6 mt-1">{text}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="min-w-0 rounded-2xl bg-white border border-slate-200 p-6 md:p-10">
          <LegalDocument document={documentContent} />
          <section aria-labelledby="legal-contact" className="mt-12 border-t border-slate-200 pt-8">
            <p className="text-xs uppercase tracking-widest font-semibold text-primary mb-3">
              Atención del establecimiento
            </p>
            <h2 id="legal-contact" className="font-display text-2xl text-slate-900">
              {isPrivacy
                ? '¿Tienes una solicitud sobre tus datos?'
                : '¿Necesitas ayuda con una operación?'}
            </h2>
            <dl className="mt-5 space-y-3 text-sm text-slate-600 break-words">
              <div>
                <dt className="font-semibold text-slate-800">Nombre comercial</dt>
                <dd>{config.name}</dd>
              </div>
              {config.nit && (
                <div>
                  <dt className="font-semibold text-slate-800">Identificación</dt>
                  <dd>{config.nit}</dd>
                </div>
              )}
              {config.address && (
                <div>
                  <dt className="font-semibold text-slate-800">Dirección de contacto</dt>
                  <dd>{config.address}</dd>
                </div>
              )}
            </dl>
            {email ? (
              <a
                href={`mailto:${email}?subject=${encodeURIComponent(isPrivacy ? 'Solicitud sobre mis datos personales' : 'Consulta sobre el servicio')}`}
                className="mt-6 inline-flex max-w-full items-center gap-2 rounded-lg bg-primary-dark px-4 py-3 text-sm font-semibold text-white hover:bg-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
              >
                <FiMail aria-hidden="true" className="shrink-0" />
                <span className="break-all">{email}</span>
                <FiArrowUpRight aria-hidden="true" className="shrink-0" />
              </a>
            ) : (
              <p className="mt-5 text-sm leading-6 text-slate-600">
                Puedes presentar tu consulta directamente al establecimiento.
              </p>
            )}
            <p className="text-xs text-slate-500 leading-5 mt-4">
              Nunca envíes contraseñas ni códigos de autenticación.
            </p>
          </section>
        </div>
      </div>
    </article>
  )
}
