import { SOURCE_LOCALE } from '@norav/content-schema'
import { toEditorHtml } from '@/lib/post-html'
import type { PostDetail } from '@/app/api/admin/posts/[id]/route'
import type { PostSummary } from '@/app/api/admin/posts/route'
import { shortDate } from '@/lib/format'

/**
 * English is the copy that is written. A Russian translation can be added
 * later; until then the Russian site shows the English post.
 */
export const POST_LOCALE = SOURCE_LOCALE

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
  }
}

export function toPatch(post: PostDetail, draft: PostDraft, status?: PostDraft['status']) {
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
  }
}

/** "12 Dec 2026", "scheduled 3 Jan 2027", or the status for a post that isn't out. */
export function dateLabel(post: Pick<PostSummary, 'status' | 'publishedAt'>, now = new Date()): string {
  if (post.status !== 'published' || !post.publishedAt) return post.status
  const label = shortDate(post.publishedAt)
  return new Date(post.publishedAt) > now ? `scheduled ${label}` : label
}
