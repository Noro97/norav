/**
 * The words of stored HTML, for reading and comparing: no tags, the common
 * entities decoded. Shared by the server and the editor, so nothing here may
 * reach for the DOM.
 */

/** Where a block of text ends, which reads as a paragraph break. */
const BLOCK_END = /<\/(?:p|h[1-6]|li|blockquote|pre|figcaption|figure|ul|ol)>|<br\s*\/?>/gi

function decode(text: string): string {
  return text
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
}

/** One line of words: for search, where layout doesn't matter. */
export function plainText(html: string): string {
  return decode(html.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim()
}

/** The words with their paragraphs kept apart, a blank line between: for reading beside a translation. */
export function paragraphsOf(html: string): string {
  return decode(html.replace(BLOCK_END, '\n\n').replace(/<[^>]*>/g, ''))
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n\n')
}
