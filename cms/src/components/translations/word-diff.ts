/**
 * What changed between two versions of a line, word by word: the words kept,
 * the words added and the words taken out, in reading order, so side-by-side
 * editing can mark them in the English.
 */
export interface DiffPart {
  kind: 'same' | 'added' | 'removed'
  text: string
}

/** Past this many words on a side, the whole line counts as replaced: the table would be too large. */
const MOST_WORDS = 600

/** Words with the spaces after them, so the parts join back into the text. */
function words(text: string): string[] {
  return text.match(/\S+\s*|\s+/g) ?? []
}

function joined(parts: DiffPart[]): DiffPart[] {
  const out: DiffPart[] = []
  for (const part of parts) {
    const last = out[out.length - 1]
    if (last?.kind === part.kind) out[out.length - 1] = { kind: part.kind, text: last.text + part.text }
    else out.push(part)
  }
  return out
}

export function wordDiff(before: string, after: string): DiffPart[] {
  if (before === after) return after ? [{ kind: 'same', text: after }] : []
  const a = words(before)
  const b = words(after)
  if (a.length > MOST_WORDS || b.length > MOST_WORDS) {
    return [
      ...(before ? [{ kind: 'removed' as const, text: before }] : []),
      ...(after ? [{ kind: 'added' as const, text: after }] : []),
    ]
  }
  // The longest common run of words, by the usual table, compared without trailing spaces.
  const key = (word: string) => word.trimEnd()
  const lengths: number[][] = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      lengths[i]![j] = key(a[i]!) === key(b[j]!) ? lengths[i + 1]![j + 1]! + 1 : Math.max(lengths[i + 1]![j]!, lengths[i]![j + 1]!)
    }
  }
  const parts: DiffPart[] = []
  let i = 0
  let j = 0
  while (i < a.length && j < b.length) {
    if (key(a[i]!) === key(b[j]!)) {
      parts.push({ kind: 'same', text: b[j]! })
      i += 1
      j += 1
    } else if (lengths[i + 1]![j]! >= lengths[i]![j + 1]!) {
      parts.push({ kind: 'removed', text: a[i]! })
      i += 1
    } else {
      parts.push({ kind: 'added', text: b[j]! })
      j += 1
    }
  }
  while (i < a.length) parts.push({ kind: 'removed', text: a[i++]! })
  while (j < b.length) parts.push({ kind: 'added', text: b[j++]! })
  return joined(parts)
}
