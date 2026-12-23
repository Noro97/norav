'use client'

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Locale } from '@norav/content-schema'
import { slugify } from '@/lib/post-html'
import { dateTime } from '@/lib/format'
import { apiFetch, jsonInit, send } from '@/lib/api-client'
import { sameValue } from '@/lib/draft-diff'
import type { PostSummary } from '@/app/api/admin/posts/route'
import { useAdmin } from '../shell/admin-context'
import { FeedbackNotice, Notice, SaveState, type Feedback } from '../ui/feedback'
import { LocalePanel, LocaleSwitch, ScreenBar, ScreenHead, Skeleton } from '../ui/screen'
import { ChevronLeftIcon, CopyIcon, PenIcon, PlusIcon, TrashIcon } from '../ui/icons'
import { Dialog } from '../ui/Dialog'
import { useConfirm } from '../ui/confirm'
import { UNDO_WINDOW, useCopyUndo, useToast } from '../ui/toast'
import { RecoveryBanner } from '../ui/kept-drafts'
import { useDocumentScreen } from '../ui/use-document-screen'
import { PreviewToggle } from '../preview/PreviewSplit'
import { ScreenPreview } from '../preview/ScreenPreview'
import { Panel } from '../form/BlockForm'
import { ConflictNotice, ConflictPanel, type ConflictLine } from '../form/ConflictPanel'
import { MediaField } from '../form/MediaField'
import { ReviewBar } from '../translations/ReviewBar'
import { useSideBySide } from '../translations/side-by-side'
import { useReview } from '../translations/use-review'
import { PostBodyEditor } from './PostBodyEditor'
import { PostTranslationListing, PostTranslationText } from './PostTranslation'
import { copyIn, dateLabel, TRANSLATED_LOCALES, type CopyKey, type PostDraft } from './post-draft'
import { fetchPost, usePostSaving } from './use-post-saving'
import { PostHistory } from '../admin/PostHistory'

type Busy = 'create' | 'delete'

const PANEL_ID = 'post-fields'

const FIELD_LABELS: Record<keyof PostDraft, string> = {
  title: 'Title',
  excerpt: 'Excerpt',
  bodyHtml: 'Body',
  slug: 'Address',
  status: 'Status',
  date: 'Date',
  tags: 'Tags',
  cover: 'Cover',
  seoTitle: 'Search title',
  seoDescription: 'Search description',
  translations: 'Translations',
}

const STATUSES: { value: PostDraft['status']; label: string }[] = [
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'Published' },
  { value: 'archived', label: 'Archived' },
]

/**
 * Where posts are written.
 *
 * Separate from the page editor on purpose. A page is a stack of sections an
 * editor arranges; a post is one document with a date, written top to bottom.
 * What they share is underneath — the media library, the publish step, the
 * snapshot — so a post goes live with the same Publish as everything else.
 */
export function PostsScreen() {
  const { view, go, openPublish, refreshPlan, sourceLocale, revealing, revealed } = useAdmin()
  const confirm = useConfirm()
  const toast = useToast()
  const copyUndo = useCopyUndo()
  const viewId = view.kind === 'posts' ? view.id : undefined
  const [posts, setPosts] = useState<PostSummary[] | null>(null)
  const [listFailed, setListFailed] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<Busy | null>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [creating, setCreating] = useState<string | null>(null)
  const [pane, setPane] = useState<'list' | 'editor'>(viewId ? 'editor' : 'list')
  const [locale, setLocale] = useState<Locale>(sourceLocale)
  const [sideBySide, setSideBySide] = useSideBySide()
  const translating = locale !== sourceLocale

  /** The list, or null when it did not load: an empty list would say "nothing written yet", which is not true. */
  const loadList = useCallback(async (): Promise<PostSummary[] | null> => {
    const { response, body } = await send(() => apiFetch('/api/admin/posts'))
    const list = response?.ok ? ((body?.data?.posts as PostSummary[] | undefined) ?? null) : null
    setListFailed(!list)
    if (list) setPosts(list)
    return list
  }, [])

  const onSaved = useCallback(() => {
    void loadList()
    void refreshPlan()
  }, [loadList, refreshPlan])
  const saving = usePostSaving({ onSaved, setFeedback })
  const { post, draft, dirty, conflict, autosave, recovery, bodyKey, open } = saving
  const openPostId = post?.id
  // The Undo of a copy is about the post it was made in.
  useEffect(() => copyUndo.clear, [openPostId, copyUndo])
  const extra = useMemo(() => ({ newPost: () => setCreating('') }), [])
  const saveAll = useDocumentScreen({ autosave, dirty, held: conflict?.kind === 'reloaded', extra })
  // Read for the translation even while English is on screen: its tab marks one behind.
  const reviewLocale = translating ? locale : (TRANSLATED_LOCALES[0] ?? sourceLocale)
  const review = useReview(post ? { type: 'post', id: post.id } : null, reviewLocale, sourceLocale, post?.version)

  // The Translations screen opens a post in a language.
  useEffect(() => {
    if (revealing?.kind !== 'post' || post?.id !== revealing.id) return
    setLocale(revealing.locale ?? sourceLocale)
    revealed()
  }, [revealing, post?.id, sourceLocale, revealed])

  // The list, and whichever post the address names — or the newest.
  useEffect(() => {
    let cancelled = false
    void (async () => {
      setLoading(true)
      const list = await loadList()
      const id = viewId ?? list?.[0]?.id
      if (!id) {
        if (!cancelled) {
          open(null)
          setLoading(false)
        }
        return
      }
      const opened = await fetchPost(id)
      if (cancelled) return
      if (opened.post) {
        open(opened.post)
        setFeedback(null)
      } else {
        setFeedback({ kind: 'err', message: opened.message ?? 'That post did not open.' })
      }
      setLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [viewId, loadList, open])

  function set<K extends keyof PostDraft>(key: K, value: PostDraft[K]) {
    saving.edit(key, value)
    setFeedback((current) => (current?.kind === 'ok' ? null : current))
  }

  const conflictLines: ConflictLine[] = useMemo(() => {
    if (conflict?.kind !== 'reloaded' || !draft) return []
    const mine = conflict.mine
    return (Object.keys(FIELD_LABELS) as (keyof PostDraft)[])
      .filter((key) => !sameValue(mine[key], draft[key]))
      .map((key) => ({ key, label: FIELD_LABELS[key], mine: mine[key] }))
  }, [conflict, draft])

  function bringBackMine(key: string) {
    if (key in FIELD_LABELS) saving.bringBackMine(key as keyof PostDraft)
  }

  async function dismissConflict() {
    if (conflictLines.length > 0) {
      const yes = await confirm({
        title: 'Discard your text?',
        body: 'What you had typed and not brought back into the form is thrown away.',
        confirmLabel: 'Discard',
        danger: true,
      })
      if (!yes) return
    }
    saving.setConflict(null)
  }

  /**
   * Publish, from a draft post, means this post. The site-wide publish alone
   * left a draft a draft — the site went out without it and nothing said why —
   * so the dialog says it will be published too, and saves it as published first.
   */
  function publishPost() {
    if (!draft) return
    const when =
      draft.date && new Date(draft.date) > new Date() ? `on ${dateTime(new Date(draft.date).toISOString())}` : 'now'
    openPublish({
      prepare: () => saving.saveAs('published'),
      notice: (
        <>
          This also publishes “{draft.title || 'Untitled'}”. It appears on the site {when}.
        </>
      ),
    })
  }

  async function create(title: string) {
    setBusy('create')
    const { response, body } = await send(() => apiFetch('/api/admin/posts', jsonInit('POST', { title })))
    setBusy(null)
    const id = body?.data?.id
    if (!response?.ok || !id) {
      setFeedback({ kind: 'err', message: body?.error?.message ?? 'The post could not be started.' })
      return
    }
    setCreating(null)
    setPane('editor')
    go({ kind: 'posts', id })
  }

  /** Into the trash, with a few seconds to take it back. */
  async function remove() {
    if (!post) return
    const name = draft?.title || post.slug
    setBusy('delete')
    // What was typed goes into the trash with it.
    if (dirty) await autosave.saveNow()
    const response = await apiFetch(`/api/admin/posts/${post.id}`, { method: 'DELETE' }).catch(() => null)
    setBusy(null)
    if (!response?.ok) {
      setFeedback({ kind: 'err', message: 'That post could not be deleted.' })
      return
    }
    saving.setConflict(null)
    void refreshPlan()
    void loadList()
    setPane('list')
    go({ kind: 'posts' })
    toast.show({
      kind: 'ok',
      message: `Removed “${name}”. It is in the Trash.`,
      duration: UNDO_WINDOW,
      action: {
        label: 'Undo',
        run: async () => {
          const back = await apiFetch(`/api/admin/trash/post/${post.id}`, { method: 'POST' }).catch(() => null)
          if (!back?.ok) {
            toast.show({ kind: 'err', message: `“${name}” did not come back. The Trash still has it.` })
            return
          }
          void refreshPlan()
          go({ kind: 'posts', id: post.id })
        },
      },
    })
  }

  // Also while another post opens: its text is about to replace the form's.
  const disabled = busy !== null || loading || saving.reloading
  const reviewed = review.review
  /** Every field's source text into the language on screen, marked as not translated, with Undo. */
  function copyAllFromSource() {
    if (!post || !draft) return
    const postId = post.id
    const into = locale
    const before = draft.translations[into]
    saving.copyFromSource(into)
    copyUndo.offer(into, sourceLocale, before && (() => saving.restoreCopy(postId, into, before)))
  }

  async function reloadPost() {
    await saving.reload()
    copyUndo.clear()
  }

  const translationProps =
    post && draft
      ? {
          postId: post.id,
          draft,
          locale,
          sourceLocale,
          sideBySide,
          base: reviewed?.cell.state === 'stale' ? (reviewed.base as Record<string, unknown> | null) : null,
          bodyKey,
          disabled,
          onEdit: (key: CopyKey, value: string) => {
            saving.editCopy(locale, key, value)
            setFeedback((current) => (current?.kind === 'ok' ? null : current))
          },
          onCopy: (key: CopyKey) => saving.copyFromSource(locale, [key]),
        }
      : null

  return (
    <div className="pages-layout" data-pane={pane}>
      <aside className="structure" aria-label="Posts">
        <div className="mb-2 flex items-center justify-between gap-2 pl-2.5">
          <h2 className="label-mono m-0">Posts</h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCreating('')} disabled={disabled}>
            <PlusIcon />
            New post
          </button>
        </div>
        {listFailed && (
          <div className="mx-2.5 mb-2">
            <Notice kind="err">
              <p className="m-0">The list of posts did not load.</p>
              <button type="button" className="btn btn-outline btn-sm mt-3" onClick={() => void loadList()}>
                Try again
              </button>
            </Notice>
          </div>
        )}
        {!posts ? (
          !listFailed && <Skeleton lines={2} />
        ) : posts.length === 0 ? (
          <p className="faint px-2.5" style={{ fontSize: '0.8125rem' }}>
            Nothing written yet.
          </p>
        ) : (
          <ul className="row-list">
            {posts.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className="row-item items-start py-2.5"
                  aria-current={item.id === post?.id}
                  onClick={() => {
                    setPane('editor')
                    go({ kind: 'posts', id: item.id })
                  }}
                >
                  <span className="grid min-w-0 flex-1 gap-1">
                    <span className="row-name">{item.title || 'Untitled'}</span>
                    <span className="flex items-center gap-2">
                      <span className={`dot ${item.status === 'published' ? '' : 'dot-off'}`} aria-hidden="true" />
                      <span className="row-meta">{dateLabel(item)}</span>
                      {item.changed && (
                        <span className="dot dot-warn" title="Edited since the last publish" aria-label="edited" />
                      )}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>

      <ScreenPreview ask={{ page: post ? `writing/${post.slug}` : 'writing' }} saved={post}>
        <div className="editor-pane min-w-0">
          <ScreenBar
            crumbs={['Posts', ...(draft ? [draft.title || 'Untitled'] : [])]}
            lead={
              <button type="button" className="icon-btn mobile-back" aria-label="Back to the posts" onClick={() => setPane('list')}>
                <ChevronLeftIcon size={18} />
              </button>
            }
          >
            {post && draft && (
              <>
                <SaveState status={autosave.status} />
                <PreviewToggle />
                {draft.status !== 'published' && (
                  <button type="button" className="btn btn-outline" onClick={publishPost} disabled={disabled}>
                    Publish post
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={saveAll}
                  disabled={disabled || autosave.status.saving || !dirty}
                  title="Save now (Ctrl/⌘ S). It saves on its own once you pause."
                >
                  Save
                </button>
              </>
            )}
          </ScreenBar>

          <div className="screen">
            {loading && !draft ? (
              <Skeleton lines={3} />
            ) : (!post || !draft) && listFailed ? (
              <>
                <ScreenHead title="Posts" />
                <FeedbackNotice feedback={feedback} />
                <Notice kind="err">
                  <p className="m-0">The posts did not load, so there is nothing to open yet.</p>
                </Notice>
              </>
            ) : !post || !draft ? (
              <>
                <ScreenHead title="Posts" />
                <FeedbackNotice feedback={feedback} />
                <div className="empty">
                  <h2>Nothing written yet</h2>
                  <p>A post gets its own page at /writing/address and a card in the Writing section of the site.</p>
                  <button type="button" className="btn btn-primary" onClick={() => setCreating('')}>
                    <PenIcon />
                    Write the first post
                  </button>
                </div>
              </>
            ) : (
              <>
                <ScreenHead
                  title={draft.title || 'Untitled'}
                  lede={<span className="mono">/writing/{draft.slug}</span>}
                  meta={
                    <>
                      <span className={`badge ${draft.status === 'published' ? 'badge-live' : ''}`}>{draft.status}</span>
                      {post.publishedAt && <span className="label-mono">{dateLabel(post)}</span>}
                      <LocaleSwitch
                        locales={[sourceLocale, ...TRANSLATED_LOCALES]}
                        locale={locale}
                        panelId={PANEL_ID}
                        stale={(code) => code === reviewLocale && review.review?.cell.state === 'stale'}
                        onChange={setLocale}
                      />
                      {translating ? (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={copyAllFromSource}
                          disabled={disabled}
                          title={`Replace the ${locale.toUpperCase()} text with the ${sourceLocale.toUpperCase()}, marked as needing a translation`}
                        >
                          <CopyIcon />
                          Copy all from {sourceLocale.toUpperCase()}
                        </button>
                      ) : (
                        <PostHistory
                          postId={post.id}
                          draft={draft}
                          disabled={disabled || autosave.status.saving}
                          onUse={(part, replacedAt) => {
                            saving.takeEarlier(part)
                            setFeedback({ kind: 'warn', message: `The form holds the post as it was before ${dateTime(replacedAt)}. It saves on its own.` })
                          }}
                        />
                      )}
                    </>
                  }
                />
                {recovery && (
                  <RecoveryBanner drafts={recovery.drafts} what="this post" onRestore={recovery.restore} onDiscard={recovery.discard} />
                )}
                <FeedbackNotice feedback={feedback} />
                {conflict?.kind === 'refused' && (
                  <ConflictNotice what="post" busy={saving.reloading} onReload={() => void reloadPost()} />
                )}
                {conflict?.kind === 'reloaded' && (
                  <ConflictPanel lines={conflictLines} onUse={bringBackMine} onDismiss={() => void dismissConflict()} />
                )}

                <LocalePanel id={PANEL_ID} locale={locale} className="grid gap-5">
                  {translating && (
                    <ReviewBar
                      state={review}
                      locale={locale}
                      sourceLocale={sourceLocale}
                      sideBySide={sideBySide}
                      onSideBySide={setSideBySide}
                      busy={disabled}
                      flush={async () => (await autosave.saveNow()).kind === 'saved'}
                      onReviewed={() => {
                        saving.keepCopied(post.id, locale)
                        void refreshPlan()
                      }}
                    />
                  )}
                  {translating && !post.translations[locale]?.title && (
                    <Notice kind="warn">
                      No {locale.toUpperCase()} title yet. Until it has one, the {locale.toUpperCase()} site shows the{' '}
                      {sourceLocale.toUpperCase()} post.
                    </Notice>
                  )}
                  {translating && copyIn(draft, locale).copied.length > 0 && (
                    <Notice kind="warn">
                      Some fields hold the {sourceLocale.toUpperCase()} text. They count as behind {sourceLocale.toUpperCase()} until
                      you translate them.
                    </Notice>
                  )}
                  <div className="posts-layout" data-compare={(translating && sideBySide) || undefined}>
                    {translating && translationProps ? (
                      <PostTranslationText {...translationProps} />
                    ) : (
                      <Panel title="Text">
                        <div className="field">
                          <label className="field-label" htmlFor="post-title">
                            Title
                          </label>
                          <input
                            id="post-title"
                            className="input"
                            value={draft.title}
                            onChange={(event) => set('title', event.target.value)}
                            disabled={disabled}
                          />
                        </div>
                        <div className="field">
                          <label className="field-label" htmlFor="post-excerpt">
                            Excerpt
                          </label>
                          <textarea
                            id="post-excerpt"
                            className="input"
                            rows={2}
                            value={draft.excerpt}
                            onChange={(event) => set('excerpt', event.target.value)}
                            disabled={disabled}
                          />
                          <p className="field-help">One or two sentences for the card in the Writing section.</p>
                        </div>
                        <div className="field">
                          <span className="field-label">Body</span>
                          <PostBodyEditor
                            key={`${post.id}:${bodyKey}`}
                            initialHtml={draft.bodyHtml}
                            onChange={(html) => set('bodyHtml', html)}
                            disabled={disabled}
                          />
                        </div>
                      </Panel>
                    )}

                    <PostAside
                      draft={draft}
                      disabled={disabled}
                      set={set}
                      onDelete={() => void remove()}
                      listing={translating && translationProps ? <PostTranslationListing {...translationProps} /> : undefined}
                    />
                  </div>
                </LocalePanel>
              </>
            )}
          </div>
        </div>
      </ScreenPreview>

      {creating !== null && (
        <Dialog
          title="New post"
          subtitle="It starts as a draft. The address comes from the title."
          onClose={() => setCreating(null)}
          dirty={Boolean(creating.trim())}
          footer={
            <>
              <span className="spacer" />
              <button type="button" className="btn btn-ghost" onClick={() => setCreating(null)} disabled={disabled}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => void create(creating)}
                disabled={disabled || !creating.trim()}
              >
                Start writing
              </button>
            </>
          }
        >
          <form
            className="field"
            onSubmit={(event) => {
              event.preventDefault()
              if (creating.trim()) void create(creating)
            }}
          >
            <label className="field-label" htmlFor="new-post-title">
              Title
            </label>
            <input
              id="new-post-title"
              className="input"
              value={creating}
              onChange={(event) => setCreating(event.target.value)}
            />
            <p className="field-help mono">/writing/{slugify(creating) || 'address'}</p>
          </form>
        </Dialog>
      )}
    </div>
  )
}

function PostAside({
  draft,
  disabled,
  set,
  onDelete,
  listing,
}: {
  draft: PostDraft
  disabled: boolean
  set: <K extends keyof PostDraft>(key: K, value: PostDraft[K]) => void
  onDelete: () => void
  /** Another language's search listing, in place of the English. */
  listing?: ReactNode
}) {
  return (
    <div className="grid gap-5">
      <Panel title="Publishing">
        <div className="field">
          <span className="field-label" id="post-status">
            Status
          </span>
          <div className="segmented" role="radiogroup" aria-labelledby="post-status">
            {STATUSES.map((option) => (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={draft.status === option.value}
                aria-selected={draft.status === option.value}
                onClick={() => set('status', option.value)}
                disabled={disabled}
              >
                {option.label}
              </button>
            ))}
          </div>
          <p className="field-help">
            {draft.status === 'published'
              ? 'On the site from its date, after the next publish.'
              : 'Stays off the site. Publish post puts it on.'}
          </p>
        </div>
        <div className="field">
          <label className="field-label" htmlFor="post-date">
            Date
          </label>
          <input
            id="post-date"
            className="input input-mono"
            type="datetime-local"
            value={draft.date}
            onChange={(event) => set('date', event.target.value)}
            disabled={disabled}
          />
          <p className="field-help">Empty means the moment it is published. A later date waits for the first publish after it.</p>
        </div>
      </Panel>

      <Panel title="Address and tags">
        <div className="field">
          <label className="field-label" htmlFor="post-slug">
            Address
          </label>
          <input
            id="post-slug"
            className="input input-mono"
            value={draft.slug}
            onChange={(event) => set('slug', event.target.value)}
            onBlur={() => {
              const tidy = slugify(draft.slug) || draft.slug
              if (tidy !== draft.slug) set('slug', tidy)
            }}
            spellCheck={false}
            disabled={disabled}
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="post-tags">
            Tags
          </label>
          <input
            id="post-tags"
            className="input"
            value={draft.tags}
            onChange={(event) => set('tags', event.target.value)}
            placeholder="pipelines, typescript"
            disabled={disabled}
          />
          <p className="field-help">Separated by commas.</p>
        </div>
        <MediaField
          id="post-cover"
          label="Cover"
          value={draft.cover}
          disabled={disabled}
          onChange={(value) => set('cover', value)}
        />
      </Panel>

      {listing ?? (
        <Panel title="Search listing">
          <div className="field">
            <label className="field-label" htmlFor="post-seo-title">
              Title <span className="faint mono">{draft.seoTitle.length}/70</span>
            </label>
            <input
              id="post-seo-title"
              className="input"
              placeholder="The post’s own if empty"
              maxLength={70}
              value={draft.seoTitle}
              onChange={(event) => set('seoTitle', event.target.value)}
              disabled={disabled}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="post-seo-description">
              Description <span className="faint mono">{draft.seoDescription.length}/200</span>
            </label>
            <textarea
              id="post-seo-description"
              className="input"
              rows={3}
              placeholder="The excerpt if empty"
              maxLength={200}
              value={draft.seoDescription}
              onChange={(event) => set('seoDescription', event.target.value)}
              disabled={disabled}
            />
          </div>
        </Panel>
      )}

      <button type="button" className="btn btn-danger justify-self-start" onClick={onDelete} disabled={disabled}>
        <TrashIcon />
        Delete post
      </button>
    </div>
  )
}
