const introductions = {
  account: 'Antes de crear o utilizar tu cuenta,',
  order: 'Antes de enviar tu pedido,',
  reservation: 'Antes de confirmar tu reserva,',
}

// Open in another tab so reviewing the documents does not discard form state.
export default function LegalNotice({ context }: { context: keyof typeof introductions }) {
  const className =
    'font-semibold text-primary-dark underline underline-offset-4 hover:text-primary rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
  return (
    <p className="my-4 text-left text-sm leading-6 text-slate-600">
      {introductions[context]} consulta los{' '}
      <a href="/terminos" target="_blank" rel="noopener noreferrer" className={className}>
        Términos de uso<span className="sr-only"> (se abre en otra pestaña)</span>
      </a>{' '}
      y cómo se utilizan tus datos en la{' '}
      <a href="/privacidad" target="_blank" rel="noopener noreferrer" className={className}>
        Política de privacidad<span className="sr-only"> (se abre en otra pestaña)</span>
      </a>
      .
    </p>
  )
}
