'use client'

import { toEditorHtml } from '@/lib/post-html'
import { HistoryButton } from './HistoryDrawer'
import { POST_LOCALE, toLocalInput, type PostDraft } from '../posts/post-draft'

type Copy = Pick<PostDraft, 'title' | 'excerpt' | 'bodyHtml' | 'seoTitle' | 'seoDescription'>
type Meta = Pick<PostDraft, 'slug' | 'status' | 'date' | 'tags' | 'cover'>

interface StoredCopy {
  title?: string
  excerpt?: string
  bodyHtml?: string
  seo?: { title?: string; description?: string }
}

interface StoredMeta {
  slug?: string
  status?: PostDraft['status']
  publishedAt?: string | null
  cover?: string
  tags?: string[]
}

const copyOf = (draft: PostDraft): Copy => ({
  title: draft.title,
  excerpt: draft.excerpt,
  bodyHtml: draft.bodyHtml,
  seoTitle: draft.seoTitle,
  seoDescription: draft.seoDescription,
})

const metaOf = (draft: PostDraft): Meta => ({
  slug: draft.slug,
  status: draft.status,
  date: draft.date,
  tags: draft.tags,
  cover: draft.cover,
})

/** A post's earlier text and earlier settings, each into the form as the editor holds it. */
export function PostHistory({
  postId,
  draft,
  disabled,
  onUse,
}: {
  postId: string
  draft: PostDraft
  disabled?: boolean
  onUse: (part: Partial<PostDraft>, replacedAt: string) => void
}) {
  return (
    <>
      <HistoryButton
        target={{ type: 'post', id: postId, locale: POST_LOCALE }}
        label={`The post's ${POST_LOCALE.toUpperCase()} text`}
        current={copyOf(draft)}
        toForm={(data): Copy => {
          const stored = (data ?? {}) as StoredCopy
          return {
            title: stored.title ?? '',
            excerpt: stored.excerpt ?? '',
            bodyHtml: toEditorHtml(stored.bodyHtml ?? ''),
            seoTitle: stored.seo?.title ?? '',
            seoDescription: stored.seo?.description ?? '',
          }
        }}
        disabled={disabled}
        onUse={onUse}
      >
        Earlier text
      </HistoryButton>
      <HistoryButton
        target={{ type: 'post', id: postId, key: 'meta' }}
        label="The post's address, status, date, tags and cover"
        current={metaOf(draft)}
        toForm={(data): Meta => {
          const stored = (data ?? {}) as StoredMeta
          return {
            slug: stored.slug ?? '',
            status: stored.status ?? 'draft',
            date: stored.publishedAt ? toLocalInput(stored.publishedAt) : '',
            tags: (stored.tags ?? []).join(', '),
            cover: stored.cover ?? '',
          }
        }}
        disabled={disabled}
        onUse={onUse}
      >
        Earlier settings
      </HistoryButton>
    </>
  )
}
