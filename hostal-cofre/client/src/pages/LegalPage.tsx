import { useLocation } from 'react-router-dom'
import privacy from '../../../../PRIVACY.md?raw'
import terms from '../../../../TERMS.md?raw'

export default function LegalPage() {
  const content = useLocation().pathname === '/privacidad' ? privacy : terms
  const lines = content
    .split('\n')
    .filter((line) => !line.startsWith('[![') && !line.startsWith('![') && line.trim() !== '---')
  return (
    <article className="section-padding pt-28">
      <div className="container-main max-w-3xl space-y-4">
        {lines.map((line, index) => {
          const text = line
            .replace(/^>\s?/, '')
            .replace(/\*\*/g, '')
            .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
          if (text.startsWith('# '))
            return (
              <h1 key={index} className="text-3xl font-display">
                {text.slice(2)}
              </h1>
            )
          if (text.startsWith('## '))
            return (
              <h2 key={index} className="text-2xl font-display pt-5">
                {text.slice(3)}
              </h2>
            )
          if (text.startsWith('### '))
            return (
              <h3 key={index} className="text-xl font-semibold pt-3">
                {text.slice(4)}
              </h3>
            )
          return text.trim() ? <p key={index}>{text}</p> : null
        })}
      </div>
    </article>
  )
}
