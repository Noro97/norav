import { LOCALES, SOURCE_LOCALE, type Locale } from '@norav/content-schema'
import { toEditorHtml } from '@/lib/post-html'
import type { PostCopy, PostDetail } from '@/app/api/admin/posts/[id]/route'
import type { PostSummary } from '@/app/api/admin/posts/route'
import { shortDate } from '@/lib/format'

/**
 * English is the copy that is written first. A translation is written beside
 * it; until a language has a title, its site shows the English post.
 */
export const POST_LOCALE = SOURCE_LOCALE
export const TRANSLATED_LOCALES: readonly Locale[] = LOCALES.filter((locale) => locale !== POST_LOCALE)

/** The words of a post a translator writes. The rest is the same in every language. */
export const COPY_KEYS = ['title', 'excerpt', 'bodyHtml', 'seoTitle', 'seoDescription'] as const
export type CopyKey = (typeof COPY_KEYS)[number]

/** One translation of a post as the form holds it, and which fields hold text copied from English. */
export type PostCopyDraft = Record<CopyKey, string> & { copied: CopyKey[] }

export interface PostDraft {
  title: string
  excerpt: string
  bodyHtml: string
  slug: string
  status: PostDetail['status']
  /** datetime-local value, in the browser's time zone. Empty = not yet. */
  date: string
  tags: string
  cover: string
  seoTitle: string
  seoDescription: string
  /** Every language but the source. */
  translations: Partial<Record<Locale, PostCopyDraft>>
}

export function toCopyDraft(copy: PostCopy | undefined): PostCopyDraft {
  return {
    title: copy?.title ?? '',
    excerpt: copy?.excerpt ?? '',
    bodyHtml: toEditorHtml(copy?.bodyHtml ?? ''),
    seoTitle: copy?.seo?.title ?? '',
    seoDescription: copy?.seo?.description ?? '',
    copied: [],
  }
}

export function toLocalInput(iso: string): string {
  const date = new Date(iso)
  const offset = date.getTimezoneOffset() * 60_000
  return new Date(date.getTime() - offset).toISOString().slice(0, 16)
}

export function toDraft(post: PostDetail): PostDraft {
  const copy = post.translations[POST_LOCALE]
  return {
    title: copy?.title ?? '',
    excerpt: copy?.excerpt ?? '',
    bodyHtml: toEditorHtml(copy?.bodyHtml ?? ''),
    slug: post.slug,
    status: post.status,
    date: post.publishedAt ? toLocalInput(post.publishedAt) : '',
    tags: post.tags.join(', '),
    cover: post.cover,
    seoTitle: copy?.seo?.title ?? '',
    seoDescription: copy?.seo?.description ?? '',
    translations: Object.fromEntries(TRANSLATED_LOCALES.map((locale) => [locale, toCopyDraft(post.translations[locale])])),
  }
}

/** The translation in `locale`, as the form holds it. */
export const copyIn = (draft: PostDraft, locale: Locale): PostCopyDraft =>
  draft.translations[locale] ?? toCopyDraft(undefined)

const withCopy = (draft: PostDraft, locale: Locale, copy: PostCopyDraft): PostDraft => ({
  ...draft,
  translations: { ...draft.translations, [locale]: copy },
})

/** One field of a translation typed. Typing clears its copied mark: it is translated now. */
export function withCopyEdited(draft: PostDraft, locale: Locale, key: CopyKey, value: string): PostDraft {
  const copy = copyIn(draft, locale)
  return withCopy(draft, locale, { ...copy, [key]: value, copied: copy.copied.filter((mark) => mark !== key) })
}

/** English into a translation's fields, marked as copied: saved as behind English until translated. */
export function withCopiedFromSource(draft: PostDraft, locale: Locale, keys: readonly CopyKey[] = COPY_KEYS): PostDraft {
  const copy = copyIn(draft, locale)
  const taken = Object.fromEntries(keys.map((key) => [key, draft[key]]))
  const copied = [...copy.copied.filter((mark) => !keys.includes(mark)), ...keys]
  return withCopy(draft, locale, { ...copy, ...taken, copied })
}

/** After a review the copied text is what the translator kept: its next save is not behind. */
export function withCopiedKept(draft: PostDraft, locale: Locale): PostDraft {
  const copy = draft.translations[locale]
  return copy && copy.copied.length > 0 ? withCopy(draft, locale, { ...copy, copied: [] }) : draft
}

const sameCopy = (a: PostCopyDraft, b: PostCopyDraft) => COPY_KEYS.every((key) => a[key] === b[key])
const emptyCopy = (copy: PostCopyDraft) => COPY_KEYS.every((key) => !copy[key].trim())

/**
 * The translations a save sends: each that differs from what the server
 * holds. One never written and still empty is not sent, so opening a post in
 * Russian creates nothing.
 */
export function translationPatches(post: PostDetail, draft: PostDraft) {
  return TRANSLATED_LOCALES.flatMap((locale) => {
    const copy = draft.translations[locale]
    if (!copy) return []
    const saved = post.translations[locale]
    if (saved ? sameCopy(copy, toCopyDraft(saved)) : emptyCopy(copy)) return []
    return [
      {
        locale,
        title: copy.title,
        excerpt: copy.excerpt,
        bodyHtml: copy.bodyHtml,
        seo: { title: copy.seoTitle || undefined, description: copy.seoDescription || undefined },
        ...(copy.copied.length > 0 ? { stale: true as const } : {}),
      },
    ]
  })
}

export function toPatch(post: PostDetail, draft: PostDraft, status?: PostDraft['status']) {
  const translations = translationPatches(post, draft)
  return {
    version: post.version,
    slug: draft.slug,
    status: status ?? draft.status,
    publishedAt: draft.date ? new Date(draft.date).toISOString() : null,
    cover: draft.cover,
    tags: draft.tags
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean),
    locale: POST_LOCALE,
    title: draft.title,
    excerpt: draft.excerpt,
    bodyHtml: draft.bodyHtml,
    seo: { title: draft.seoTitle || undefined, description: draft.seoDescription || undefined },
    ...(translations.length > 0 ? { translations } : {}),
  }
}

/** "12 Dec 2026", "scheduled 3 Jan 2027", or the status for a post that isn't out. */
export function dateLabel(post: Pick<PostSummary, 'status' | 'publishedAt'>, now = new Date()): string {
  if (post.status !== 'published' || !post.publishedAt) return post.status
  const label = shortDate(post.publishedAt)
  return new Date(post.publishedAt) > now ? `scheduled ${label}` : label
}
