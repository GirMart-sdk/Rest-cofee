import { Fragment } from 'react'
import { Link } from 'react-router-dom'

// Deliberately supports the small Markdown subset used by our legal documents.
// Raw HTML is always rendered as text; links accept only local routes and HTTPS.
export function legalInline(text: string) {
  return text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g).map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**'))
      return (
        <strong key={index} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      )
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
    if (!link) return <Fragment key={index}>{part}</Fragment>
    const [, label, href] = link
    const className =
      'font-semibold text-primary-dark underline decoration-primary/40 underline-offset-4 hover:decoration-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary rounded-sm'
    if (href.startsWith('/') && !href.startsWith('//') && !href.includes('\\'))
      return (
        <Link key={index} to={href} className={className}>
          {label}
        </Link>
      )
    if (/^https:\/\//i.test(href))
      return (
        <a key={index} href={href} target="_blank" rel="noopener noreferrer" className={className}>
          {label}
          <span className="sr-only"> (se abre en otra pestaña)</span>
        </a>
      )
    return <Fragment key={index}>{label}</Fragment>
  })
}

export function parseLegalDocument(content: string) {
  const chunks = content.trim().split(/\r?\n\s*\r?\n/)
  const sections: { id: string; title: string; blocks: string[] }[] = []
  let title = '',
    updated = '',
    version = ''
  for (const chunk of chunks) {
    if (chunk.startsWith('# ')) title = chunk.slice(2).trim()
    else if (chunk.startsWith('Última actualización:'))
      updated = chunk.slice('Última actualización:'.length).trim().replace(/\.$/, '')
    else if (chunk.startsWith('Versión:'))
      version = chunk.slice('Versión:'.length).trim().replace(/\.$/, '')
    else if (chunk.startsWith('## ')) {
      const heading = chunk.slice(3).trim()
      const slug = heading
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
      sections.push({ id: `legal-${slug}`, title: heading, blocks: [] })
    } else sections[sections.length - 1]?.blocks.push(chunk)
  }
  return { title, updated, version, sections }
}

export default function LegalDocument({
  document,
}: {
  document: ReturnType<typeof parseLegalDocument>
}) {
  return (
    <div className="space-y-10">
      {document.sections.map((section) => (
        <section key={section.id} aria-labelledby={section.id}>
          <h2
            id={section.id}
            tabIndex={-1}
            className="scroll-mt-28 text-2xl font-display text-slate-900 mb-5 focus:outline-none"
          >
            {section.title}
          </h2>
          <div className="space-y-4 text-slate-600 leading-8 break-words">
            {section.blocks.map((block, index) =>
              block.startsWith('- ') ? (
                <ul key={index} className="list-disc space-y-3 pl-5 marker:text-primary">
                  {block.split(/\r?\n/).map((line, item) => (
                    <li key={item}>{legalInline(line.replace(/^- /, ''))}</li>
                  ))}
                </ul>
              ) : (
                <p key={index}>{legalInline(block.replace(/\r?\n/g, ' '))}</p>
              ),
            )}
          </div>
        </section>
      ))}
    </div>
  )
}
