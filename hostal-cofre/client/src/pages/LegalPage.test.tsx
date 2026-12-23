import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import LegalPage from './LegalPage'
import { legalInline } from '../components/legal/LegalDocument'

const config = vi.hoisted(() => ({
  name: 'Establecimiento de prueba',
  nit: '',
  address: '',
  email: '',
}))
vi.mock('../hooks/useRestaurantConfig', () => ({ useRestaurantConfig: () => config }))

beforeEach(() => {
  config.email = ''
})
function show(route = '/privacidad') {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <LegalPage />
    </MemoryRouter>,
  )
}

describe('legal information', () => {
  it('renders readable content and real links without preparation notices or a sidebar', () => {
    show()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Privacidad y protección de datos',
    )
    expect(screen.queryByRole('note')).toBeNull()
    expect(screen.queryByRole('complementary')).toBeNull()
    expect(screen.queryByRole('navigation', { name: 'En esta página' })).toBeNull()
    const official = screen.getByRole('link', { name: /Ley 1581 de 2012/ })
    expect(official).toHaveAttribute(
      'href',
      'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=49981',
    )
    expect(official).toHaveAttribute('rel', 'noopener noreferrer')
    expect(screen.getByRole('link', { name: 'Privacidad y datos' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.getByText('Cuenta:').tagName).toBe('STRONG')
  })

  it('renders only available contact data without inventing identifiers or email links', () => {
    show()
    expect(
      screen.getByText('Puedes presentar tu consulta directamente al establecimiento.'),
    ).toBeInTheDocument()
    expect(document.querySelector('a[href^="mailto:"]')).toBeNull()
    expect(screen.queryByText('Identificación')).toBeNull()
    expect(screen.queryByText('Dirección de contacto')).toBeNull()
    cleanup()
    config.email = 'privacidad@example.com'
    show()
    expect(screen.getByRole('link', { name: config.email })).toHaveAttribute(
      'href',
      `mailto:${config.email}?subject=${encodeURIComponent('Solicitud sobre mis datos personales')}`,
    )
  })

  it('keeps terms separate from privacy and preserves internal document links', () => {
    show('/terminos')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Términos de uso')
    expect(screen.getByText('Versión 2026-12-23.2')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Guardar una copia (.txt)' })).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Alcance local y acceso por Internet' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Términos de uso' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.getAllByRole('link', { name: 'Política de privacidad' })[0]).toHaveAttribute(
      'href',
      '/privacidad',
    )
    expect(
      screen.queryByRole('heading', { name: 'Cookies y almacenamiento en tu dispositivo' }),
    ).toBeNull()
  })

  it('does not render HTML or unsafe Markdown links as executable content', () => {
    render(
      <MemoryRouter>
        <div>
          {legalInline(
            '<script>test</script> [peligroso](javascript:alert) [externo](//example.com)',
          )}
        </div>
      </MemoryRouter>,
    )
    expect(document.querySelector('script')).toBeNull()
    expect(screen.queryByRole('link')).toBeNull()
    expect(screen.getByText(/<script>test<\/script>/)).toBeInTheDocument()
  })
})
