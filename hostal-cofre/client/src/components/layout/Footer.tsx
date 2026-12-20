import { useRestaurantConfig } from '../../hooks/useRestaurantConfig'
import { Link } from 'react-router-dom'
import { FiMessageCircle, FiPhone } from 'react-icons/fi'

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
              Donde el sabor se encuentra con la tradición. Experiencia gastronómica única desde
              2020.
            </p>
          </div>
          <div>
            <h4 className="font-display text-xl mb-4">Enlaces</h4>
            <ul className="space-y-2">
              {[
                { to: '/menu', label: 'Menú' },
                { to: '/reservas', label: 'Reservas' },
                { to: '/carrito', label: 'Carrito' },
                { to: '/privacidad', label: 'Privacidad' },
                { to: '/terminos', label: 'Términos de uso' },
              ].map((l) => (
                <li key={l.to}>
                  <Link to={l.to} className="text-white/60 hover:text-primary transition-colors">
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
        <div className="border-t border-white/10 mt-8 pt-8 text-center text-white/40 text-sm">
          <p>
            &copy; {new Date().getFullYear()} {config.name}. Todos los derechos reservados.
          </p>
        </div>
      </div>
    </footer>
  )
}
