/**
 * Inline rich text: bold, italic, links and line breaks, and nothing else.
 *
 * It is stored as a string, so a plain-text field can become a rich-text one
 * without touching what is stored: text with no markup in it is already valid.
 * The markup is a tiny subset of HTML that this module reads itself:
 *
 *   <strong>…</strong>  <em>…</em>  <a href="…">…</a>  <br>
 *
 * and the entities `&amp;` `&lt;` `&gt;` `&quot;`. A `<` that doesn't open one
 * of those four (followed by a space, a digit, the end) is a plain character,
 * and so is an `&` that starts no entity. Anything else that looks like a tag
 * is refused by the allowlist, so a pasted `<script>` or `<img onerror>` never
 * reaches the database, let alone a page. The site renders the parsed nodes as
 * React elements and never sets HTML.
 */

export type RichNode =
  | { type: 'text'; text: string }
  | { type: 'strong' | 'em'; children: RichNode[] }
  | { type: 'link'; href: string; children: RichNode[] }
  | { type: 'br' }

const ENTITIES: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"' }
const ENTITY = /&(?:amp|lt|gt|quot);/g

/** Where markup may start: `<` then a letter, `/` or `!`. Anything else is text. */
const TAG_START = /<[A-Za-z/!]/
/** The four tags, exactly as this module writes them. */
const TAG = /^<(?:(strong|em)>|\/(strong|em|a)>|a href="([^"<>]*)">|br\s*\/?>)/

const decode = (text: string): string => text.replace(ENTITY, (entity) => ENTITIES[entity] ?? entity)

export const escapeRichText = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const escapeAttribute = (text: string): string => escapeRichText(text).replace(/"/g, '&quot;')

export interface RichTextParse {
  nodes: RichNode[]
  /** What is wrong with the markup, for a person to fix. None for valid text. */
  problems: string[]
  /** Every link's address, in order, for the link rule to check. */
  hrefs: string[]
}

type Open = { type: 'strong' | 'em' | 'link'; href?: string; children: RichNode[] }

/** Reads stored rich text. Never throws: what it can't read becomes a problem and is kept as text. */
export function parseRichText(value: string): RichTextParse {
  const root: RichNode[] = []
  const stack: Open[] = []
  const problems: string[] = []
  const hrefs: string[] = []
  const current = () => stack[stack.length - 1]?.children ?? root

  let text = ''
  const flush = () => {
    if (!text) return
    const into = current()
    const last = into[into.length - 1]
    const decoded = decode(text)
    if (last?.type === 'text') into[into.length - 1] = { type: 'text', text: last.text + decoded }
    else into.push({ type: 'text', text: decoded })
    text = ''
  }

  let index = 0
  while (index < value.length) {
    const rest = value.slice(index)
    const start = rest.search(TAG_START)
    if (start === -1) {
      text += rest
      break
    }
    text += rest.slice(0, start)
    const candidate = rest.slice(start)
    const match = TAG.exec(candidate)
    if (!match) {
      const shown = candidate.slice(0, candidate.indexOf('>') + 1 || 12)
      problems.push(`“${shown}” is not allowed. Only bold, italic, links and line breaks are.`)
      text += candidate[0]
      index += start + 1
      continue
    }
    flush()
    const [whole, opening, closing, href] = match
    if (opening === 'strong' || opening === 'em') {
      stack.push({ type: opening, children: [] })
    } else if (href !== undefined) {
      if (stack.some((open) => open.type === 'link')) problems.push('A link cannot sit inside another link.')
      const address = decode(href)
      hrefs.push(address)
      stack.push({ type: 'link', href: address, children: [] })
    } else if (closing) {
      const want = closing === 'a' ? 'link' : closing
      const open = stack[stack.length - 1]
      if (open?.type !== want) {
        problems.push(`A closing </${closing}> has nothing open to close.`)
      } else {
        stack.pop()
        const node: RichNode =
          open.type === 'link'
            ? { type: 'link', href: open.href ?? '', children: open.children }
            : { type: open.type, children: open.children }
        current().push(node)
      }
    } else {
      current().push({ type: 'br' })
    }
    index += start + whole.length
  }
  flush()

  // Whatever is still open closes at the end, so the reader sees every word.
  while (stack.length > 0) {
    const open = stack.pop()!
    problems.push(`A <${open.type === 'link' ? 'a' : open.type}> is never closed.`)
    const node: RichNode =
      open.type === 'link'
        ? { type: 'link', href: open.href ?? '', children: open.children }
        : { type: open.type, children: open.children }
    current().push(node)
  }

  return { nodes: root, problems, hrefs }
}

/** The words alone, as a counter or a list label shows them. */
export function richTextToPlain(value: string): string {
  const walk = (nodes: RichNode[]): string =>
    nodes
      .map((node) =>
        node.type === 'text' ? node.text : node.type === 'br' ? '\n' : walk(node.children),
      )
      .join('')
  return walk(parseRichText(value).nodes)
}

/** Writes nodes back in the stored form. `serializeRichText(parseRichText(x).nodes)` is `x` for any valid x written by this module. */
export function serializeRichText(nodes: RichNode[]): string {
  return nodes
    .map((node) => {
      switch (node.type) {
        case 'text':
          return escapeRichText(node.text)
        case 'br':
          return '<br>'
        case 'link':
          return `<a href="${escapeAttribute(node.href)}">${serializeRichText(node.children)}</a>`
        default:
          return `<${node.type}>${serializeRichText(node.children)}</${node.type}>`
      }
    })
    .join('')
}
