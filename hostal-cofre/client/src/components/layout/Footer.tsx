import { useRestaurantConfig } from '../../hooks/useRestaurantConfig'
import { Link } from 'react-router-dom'
import { FiMessageCircle, FiPhone, FiShield } from 'react-icons/fi'

export default function Footer() {
  const config = useRestaurantConfig()
  const whatsappLink = `https://wa.me/${config.whatsappPhone}?text=${encodeURIComponent('Hola, quiero información')}`
  return (
    <footer className="bg-black text-white/80">
      <div className="container-main py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <h3 className="font-display text-2xl mb-4">{config.name}</h3>
            <p className="text-white/60 leading-relaxed">
              Consulta el menú, realiza tu pedido y reserva una mesa con el establecimiento.
            </p>
          </div>
          <div>
            <h4 className="font-display text-xl mb-4">Enlaces</h4>
            <ul className="space-y-2">
              {[
                { to: '/menu', label: 'Menú' },
                { to: '/reservas', label: 'Reservas' },
                { to: '/carrito', label: 'Carrito' },
              ].map((l) => (
                <li key={l.to}>
                  <Link
                    to={l.to}
                    className="text-white/75 hover:text-white transition-colors rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="font-display text-xl mb-4">Contacto</h4>
            <div className="space-y-3 text-white/60">
              {config.phone && (
                <a
                  href={`tel:${config.phone}`}
                  className="flex items-center gap-2 hover:text-primary"
                >
                  <FiPhone /> {config.phone}
                </a>
              )}
              {config.address && <p>{config.address}</p>}
              {config.hours && <p>{config.hours}</p>}
              {config.email && <a href={`mailto:${config.email}`}>{config.email}</a>}
            </div>
            {config.whatsappPhone && (
              <a
                className="inline-flex mt-4 items-center gap-2 hover:text-primary"
                href={whatsappLink}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Escríbenos por WhatsApp"
              >
                <FiMessageCircle /> WhatsApp
              </a>
            )}
          </div>
        </div>
        <div className="border-t border-white/15 mt-8 pt-6 flex flex-col md:flex-row md:items-center md:justify-between gap-5 text-sm text-white/70">
          <p>
            &copy; {new Date().getFullYear()} {config.name}. Todos los derechos reservados.
          </p>
          <nav
            aria-label="Información legal"
            className="flex flex-wrap items-center gap-x-6 gap-y-3"
          >
            <Link
              to="/privacidad"
              className="inline-flex items-center gap-2 underline underline-offset-4 decoration-white/30 hover:text-white hover:decoration-white rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            >
              <FiShield aria-hidden="true" /> Privacidad y datos
            </Link>
            <Link
              to="/terminos"
              className="underline underline-offset-4 decoration-white/30 hover:text-white hover:decoration-white rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            >
              Términos de uso
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  )
}
