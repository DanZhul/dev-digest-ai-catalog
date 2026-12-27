// Turns Markdown from the repository into safe HTML.
import DOMPurify from 'dompurify'
import { Marked } from 'marked'

const TAGS = ('h1 h2 h3 h4 h5 h6 p a ul ol li blockquote pre code em strong b i s u del kbd sub sup hr br ' +
  'table thead tbody tr th td details summary dl dt dd').split(' ')

const escape = (text: string) =>
  text.replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]!)

const marked = new Marked({
  async: false,
  renderer: {
    image: ({ text }) => escape(text),
    checkbox: ({ checked }) => (checked ? '\u2611 ' : '\u2610 '),
    // The page itself has the level 1 heading.
    heading({ tokens, depth }) {
      const level = Math.min(depth + 1, 6)
      return `<h${level}>${this.parser.parseInline(tokens)}</h${level}>\n`
    },
  },
})

/** `resolve` turns a relative link into a full address. */
export function renderMarkdown(text: string, resolve: (path: string) => string): string {
  const body = DOMPurify.sanitize(marked.parse(text) as string, {
    ALLOWED_TAGS: TAGS, ALLOWED_ATTR: ['href', 'start', 'align'], ALLOW_ARIA_ATTR: false, ALLOW_DATA_ATTR: false, RETURN_DOM: true,
  })
  if (!body) return ''
  for (const link of body.querySelectorAll('a[href]')) {
    const href = link.getAttribute('href')!.trim()
    const address = href.startsWith('//') ? `https:${href}` : href
    const hasScheme = /^[a-z][a-z\d+.-]*:/i.test(address)
    // A "#section" address would replace the app's own address.
    if (!address || address.startsWith('#') || (hasScheme && !/^(https?|mailto):/i.test(address))) {
      link.removeAttribute('href')
      continue
    }
    link.setAttribute('href', hasScheme ? address : resolve(address))
    link.setAttribute('target', '_blank')
    link.setAttribute('rel', 'noopener noreferrer')
  }
  return body.innerHTML
}

/** The text under "## Examples", up to the next heading of level 1 or 2. */
export function extractExamples(text: string): string | null {
  let fence: string | null = null
  let found: string[] | null = null
  for (const line of text.split('\n')) {
    const marker = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1]
    if (marker && !fence) fence = marker
    else if (marker && fence && marker.startsWith(fence)) fence = null
    else if (!fence && /^#{1,2}\s/.test(line)) {
      if (found) break
      if (/^##\s+Examples\s*#*\s*$/i.test(line)) {
        found = []
        continue
      }
    }
    found?.push(line)
  }
  const examples = found?.join('\n')
  return examples?.trim() ? examples : null
}
