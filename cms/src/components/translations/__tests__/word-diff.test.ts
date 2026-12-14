import { describe, expect, it } from 'vitest'
import { wordDiff } from '../word-diff'

const text = (parts: { text: string }[]) => parts.map((part) => part.text).join('')

describe('wordDiff', () => {
  it('marks the words added and taken out, in reading order', () => {
    const parts = wordDiff('Things built for teams.', 'Tools built for small teams.')
    expect(parts).toEqual([
      { kind: 'removed', text: 'Things ' },
      { kind: 'added', text: 'Tools ' },
      { kind: 'same', text: 'built for ' },
      { kind: 'added', text: 'small ' },
      { kind: 'same', text: 'teams.' },
    ])
  })

  it('joins back into the new text once the removed words are left out, and into the old words without the added', () => {
    const before = 'One two three four'
    const after = 'One three four five'
    const parts = wordDiff(before, after)
    expect(text(parts.filter((part) => part.kind !== 'removed'))).toBe(after)
    // The kept words carry the new text's spacing.
    expect(text(parts.filter((part) => part.kind !== 'added')).trim()).toBe(before)
  })

  it('treats a word whose trailing space moved as the same word', () => {
    expect(wordDiff('end', 'end more')).toEqual([
      { kind: 'same', text: 'end ' },
      { kind: 'added', text: 'more' },
    ])
  })

  it('has one part for the same text and none for two empties', () => {
    expect(wordDiff('Same line', 'Same line')).toEqual([{ kind: 'same', text: 'Same line' }])
    expect(wordDiff('', '')).toEqual([])
  })

  it('counts a field that was empty as all added, and one emptied as all removed', () => {
    expect(wordDiff('', 'New words')).toEqual([{ kind: 'added', text: 'New words' }])
    expect(wordDiff('Old words', '')).toEqual([{ kind: 'removed', text: 'Old words' }])
  })

  it('replaces a very long text whole rather than build a table that large', () => {
    const long = Array.from({ length: 700 }, (_, index) => `w${index}`).join(' ')
    expect(wordDiff(long, `${long} more`)).toEqual([
      { kind: 'removed', text: long },
      { kind: 'added', text: `${long} more` },
    ])
  })
})
