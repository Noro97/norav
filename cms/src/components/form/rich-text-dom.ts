import { parseRichText, serializeRichText, type RichNode } from '@norav/content-schema'

/**
 * Between the stored rich text and the editable box. The box is a browser's
 * own `contenteditable`, which writes whatever markup it likes: `<b>` or
 * `<strong>`, a `<div>` per line, spans from a paste. Reading it back keeps
 * only what the field allows, so whatever the browser did, what is saved is
 * the same small subset publish checks.
 */

/** Builds the box's content from stored text, as nodes, never as HTML. */
export function richTextToFragment(value: string, document: Document): DocumentFragment {
  const fragment = document.createDocumentFragment()
  const append = (parent: Node, nodes: RichNode[]) => {
    for (const node of nodes) {
      if (node.type === 'text') parent.appendChild(document.createTextNode(node.text))
      else if (node.type === 'br') parent.appendChild(document.createElement('br'))
      else if (node.type === 'link') {
        const anchor = document.createElement('a')
        anchor.setAttribute('href', node.href)
        append(anchor, node.children)
        parent.appendChild(anchor)
      } else {
        const element = document.createElement(node.type)
        append(element, node.children)
        parent.appendChild(element)
      }
    }
  }
  append(fragment, parseRichText(value).nodes)
  return fragment
}

const BLOCKS = new Set(['DIV', 'P', 'LI', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'PRE'])

/** Merges neighbouring text and drops marks around nothing, so the same words always store the same way. */
function tidy(nodes: RichNode[]): RichNode[] {
  const out: RichNode[] = []
  for (const node of nodes) {
    if (node.type === 'strong' || node.type === 'em' || node.type === 'link') {
      const children = tidy(node.children)
      if (children.length === 0) continue
      const previous = out[out.length - 1]
      if (previous && previous.type === node.type && node.type !== 'link') {
        out[out.length - 1] = { type: node.type, children: tidy([...(previous as { children: RichNode[] }).children, ...children]) }
        continue
      }
      out.push({ ...node, children } as RichNode)
      continue
    }
    if (node.type === 'text') {
      if (!node.text) continue
      const previous = out[out.length - 1]
      if (previous?.type === 'text') {
        out[out.length - 1] = { type: 'text', text: previous.text + node.text }
        continue
      }
    }
    out.push(node)
  }
  return out
}

/** Reads the box back into the stored form. */
export function elementToRichText(root: Node): string {
  const read = (node: Node, insideLink: boolean): RichNode[] => {
    if (node.nodeType === 3) return [{ type: 'text', text: (node.textContent ?? '').replace(/\u00a0/g, ' ') }]
    if (node.nodeType !== 1) return []
    const element = node as Element
    const tag = element.tagName
    const children = () => Array.from(element.childNodes).flatMap((child) => read(child, insideLink || tag === 'A'))
    if (tag === 'BR') return [{ type: 'br' }]
    if (tag === 'STRONG' || tag === 'B') return [{ type: 'strong', children: children() }]
    if (tag === 'EM' || tag === 'I') return [{ type: 'em', children: children() }]
    if (tag === 'A') {
      const href = element.getAttribute('href') ?? ''
      return insideLink || !href ? children() : [{ type: 'link', href, children: children() }]
    }
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'TEMPLATE') return []
    return children()
  }

  // A browser starts a line as a block (`<div>`) rather than a `<br>`: each
  // block after the first becomes a line break, and its trailing `<br>`, which
  // only holds an empty line open, goes.
  const nodes: RichNode[] = []
  Array.from(root.childNodes).forEach((child) => {
    const isBlock = child.nodeType === 1 && BLOCKS.has((child as Element).tagName)
    if (isBlock && nodes.length > 0 && nodes[nodes.length - 1]?.type !== 'br') nodes.push({ type: 'br' })
    const inner = Array.from(isBlock ? child.childNodes : [child]).flatMap((node) => read(node, false))
    if (isBlock && inner[inner.length - 1]?.type === 'br') inner.pop()
    nodes.push(...inner)
  })
  // A line break the box ends on draws nothing; keeping it would change the text on every load.
  while (nodes[nodes.length - 1]?.type === 'br') nodes.pop()
  return serializeRichText(tidy(nodes))
}
