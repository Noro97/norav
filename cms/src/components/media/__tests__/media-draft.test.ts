import { describe, expect, it } from 'vitest'
import { rebaseDraft, type MediaDraft } from '../media-draft'

const draft = (over: Partial<MediaDraft> = {}): MediaDraft => ({
  name: 'Desk',
  alt: { en: 'A desk', ru: 'Стол' },
  caption: {},
  source: '',
  licence: '',
  tags: ['office'],
  focal: null,
  posterId: null,
  ...over,
})

describe('rebaseDraft', () => {
  it('keeps what was typed and takes every other field as it is now, language by language', () => {
    const before = draft()
    const mine = draft({ alt: { en: 'My desk', ru: 'Стол' }, tags: ['office', 'wood'] })
    const now = draft({ name: 'Desk, evening', alt: { en: 'Their desk', ru: 'Их стол' }, tags: [], licence: 'CC0' })
    expect(rebaseDraft(mine, before, now)).toEqual({
      ...now,
      alt: { en: 'My desk', ru: 'Их стол' },
      tags: ['office', 'wood'],
    })
  })

  it('keeps a text that was cleared', () => {
    const now = draft({ name: 'Desk, evening' })
    expect(rebaseDraft(draft({ alt: { en: '', ru: 'Стол' } }), draft(), now)).toEqual({ ...now, alt: { en: '', ru: 'Стол' } })
  })
})
