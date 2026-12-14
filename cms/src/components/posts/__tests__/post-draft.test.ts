import { describe, expect, it } from 'vitest'
import type { PostDetail } from '@/app/api/admin/posts/[id]/route'
import { copyIn, toDraft, toPatch, translationPatches, withCopiedFromSource, withCopiedKept, withCopyEdited } from '../post-draft'

const post = (translations: PostDetail['translations'] = {}): PostDetail => ({
  id: 'p1',
  slug: 'first',
  status: 'draft',
  publishedAt: null,
  cover: '',
  tags: [],
  version: 3,
  translations: {
    en: { title: 'First', excerpt: 'Lead', bodyHtml: '<p>Body</p>', seo: { title: 'Search' } },
    ...translations,
  },
})

describe('a post’s translation in the form', () => {
  it('starts from what the server holds, or empty', () => {
    const draft = toDraft(post({ ru: { title: 'Первый', excerpt: '', bodyHtml: '<p>Текст</p>', seo: { description: 'Описание' } } }))
    expect(copyIn(draft, 'ru')).toEqual({
      title: 'Первый',
      excerpt: '',
      bodyHtml: '<p>Текст</p>',
      seoTitle: '',
      seoDescription: 'Описание',
      copied: [],
    })
    expect(copyIn(toDraft(post()), 'ru').title).toBe('')
  })

  it('copies English into the fields asked for, marked, and typing clears a field’s mark', () => {
    const draft = toDraft(post())
    const copied = withCopiedFromSource(draft, 'ru', ['title', 'bodyHtml'])
    expect(copyIn(copied, 'ru')).toMatchObject({ title: 'First', bodyHtml: '<p>Body</p>', excerpt: '', copied: ['title', 'bodyHtml'] })
    const typed = withCopyEdited(copied, 'ru', 'title', 'Первый')
    expect(copyIn(typed, 'ru')).toMatchObject({ title: 'Первый', copied: ['bodyHtml'] })
    expect(copyIn(withCopiedKept(typed, 'ru'), 'ru').copied).toEqual([])
    expect(draft.translations.ru?.title).toBe('')
  })

  it('copies every field by default', () => {
    const all = copyIn(withCopiedFromSource(toDraft(post()), 'ru'), 'ru')
    expect(all).toMatchObject({ title: 'First', excerpt: 'Lead', seoTitle: 'Search', seoDescription: '' })
    expect(all.copied).toHaveLength(5)
  })
})

describe('translationPatches', () => {
  it('sends nothing for a translation never written and still empty, or one as saved', () => {
    expect(translationPatches(post(), toDraft(post()))).toEqual([])
    const saved = post({ ru: { title: 'Первый', excerpt: '', bodyHtml: '', seo: {} } })
    expect(translationPatches(saved, toDraft(saved))).toEqual([])
  })

  it('sends a changed translation whole, behind English when it holds copied text', () => {
    const typed = withCopyEdited(toDraft(post()), 'ru', 'title', 'Первый')
    expect(translationPatches(post(), typed)).toEqual([
      { locale: 'ru', title: 'Первый', excerpt: '', bodyHtml: '', seo: { title: undefined, description: undefined } },
    ])
    const copied = withCopiedFromSource(typed, 'ru', ['excerpt'])
    expect(translationPatches(post(), copied)[0]).toMatchObject({ excerpt: 'Lead', stale: true })
  })

  it('rides along with the English in a save, and stays out of it when unchanged', () => {
    const draft = toDraft(post())
    expect(toPatch(post(), draft)).not.toHaveProperty('translations')
    const typed = withCopyEdited(draft, 'ru', 'excerpt', 'Вступление')
    expect(toPatch(post(), typed)).toMatchObject({ locale: 'en', title: 'First', translations: [{ locale: 'ru', excerpt: 'Вступление' }] })
  })
})
