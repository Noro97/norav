'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { slugify } from '@/lib/post-html'
import { problemLines } from '@/lib/form-errors'
import { dateTime } from '@/lib/format'
import { apiFetch, isStaleVersion, jsonInit, send } from '@/lib/api-client'
import { refusal, reloaded, sameValue, type HeldConflict } from '@/lib/draft-diff'
import type { PostSummary } from '@/app/api/admin/posts/route'
import type { PostDetail } from '@/app/api/admin/posts/[id]/route'
import { useAdmin, useUnsaved } from '../shell/admin-context'
import { FeedbackNotice, Notice, SaveState, type Feedback } from '../ui/feedback'
import { ScreenBar, ScreenHead, Skeleton, useSaveShortcut } from '../ui/screen'
import { ChevronLeftIcon, PenIcon, PlusIcon, TrashIcon } from '../ui/icons'
import { Dialog } from '../ui/Dialog'
import { useConfirm } from '../ui/confirm'
import { Panel } from '../form/BlockForm'
import { ConflictNotice, ConflictPanel, type ConflictLine } from '../form/ConflictPanel'
import { MediaField } from '../form/MediaField'
import { PostBodyEditor } from './PostBodyEditor'
import { dateLabel, toDraft, toLocalInput, toPatch, type PostDraft } from './post-draft'
import { PostHistory } from '../admin/PostHistory'

type Busy = 'save' | 'create' | 'delete' | 'reload'

/** A save refused for a stale version: waiting for a reload, or reloaded with the person's draft kept beside it. */
type Conflict = HeldConflict<PostDraft>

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
}

async function fetchPost(id: string): Promise<{ post: PostDetail | null; message?: string }> {
  const { response, body } = await send(() => apiFetch(`/api/admin/posts/${id}`))
  const post = response?.ok ? ((body?.data?.post as PostDetail | undefined) ?? null) : null
  return post ? { post } : { post: null, message: body?.error?.message ?? 'That post did not open.' }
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
  const { view, go, openPublish, refreshPlan } = useAdmin()
  const confirm = useConfirm()
  const viewId = view.kind === 'posts' ? view.id : undefined
  const [posts, setPosts] = useState<PostSummary[] | null>(null)
  const [listFailed, setListFailed] = useState(false)
  const [post, setPost] = useState<PostDetail | null>(null)
  const [draft, setDraft] = useState<PostDraft | null>(null)
  const [dirty, setDirty] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<Busy | null>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [creating, setCreating] = useState<string | null>(null)
  const [pane, setPane] = useState<'list' | 'editor'>(viewId ? 'editor' : 'list')
  const [conflict, setConflict] = useState<Conflict | null>(null)
  // The body editor reads its HTML once; a new key gives it the reloaded text.
  const [bodyKey, setBodyKey] = useState(0)
  useUnsaved(dirty || conflict?.kind === 'reloaded')

  /** The list, or null when it did not load: an empty list would say "nothing written yet", which is not true. */
  const loadList = useCallback(async (): Promise<PostSummary[] | null> => {
    const { response, body } = await send(() => apiFetch('/api/admin/posts'))
    const list = response?.ok ? ((body?.data?.posts as PostSummary[] | undefined) ?? null) : null
    setListFailed(!list)
    if (list) setPosts(list)
    return list
  }, [])

  // The list, and whichever post the address names — or the newest.
  useEffect(() => {
    let cancelled = false
    void (async () => {
      setLoading(true)
      const list = await loadList()
      const id = viewId ?? list?.[0]?.id
      if (!id) {
        if (!cancelled) {
          setPost(null)
          setDraft(null)
          setLoading(false)
        }
        return
      }
      const opened = await fetchPost(id)
      if (cancelled) return
      if (opened.post) {
        setPost(opened.post)
        setDraft(toDraft(opened.post))
        setDirty(false)
        setConflict(null)
        setFeedback(null)
      } else {
        setFeedback({ kind: 'err', message: opened.message ?? 'That post did not open.' })
      }
      setLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [viewId, loadList])

  function set<K extends keyof PostDraft>(key: K, value: PostDraft[K]) {
    setDraft((current) => (current ? { ...current, [key]: value } : current))
    setDirty(true)
    setFeedback(null)
  }

  /** `status` overrides the draft's — how Publish post puts a draft live. */
  const save = useCallback(
    async (status?: PostDraft['status']): Promise<boolean> => {
      if (!post || !draft) return false
      setBusy('save')
      setFeedback(null)
      const { response, body } = await send(() =>
        apiFetch(`/api/admin/posts/${post.id}`, jsonInit('PATCH', toPatch(post, draft, status))),
      )
      setBusy(null)
      if (isStaleVersion(response, body)) {
        setConflict((held) => refusal(held, draft))
        return false
      }
      const saved = body?.data?.post as PostDetail | undefined
      if (!response?.ok || !saved) {
        setFeedback({
          kind: 'err',
          message: body?.error?.message ?? 'Save failed.',
          details: problemLines(body?.error?.fields),
        })
        return false
      }
      setPost(saved)
      // The body keeps what the editor holds; only the fields the server may
      // have settled — the date a publish filled in — are taken back.
      setDraft((current) =>
        current
          ? {
              ...current,
              status: saved.status,
              date: saved.publishedAt ? toLocalInput(saved.publishedAt) : '',
            }
          : current,
      )
      setDirty(false)
      await loadList()
      void refreshPlan()
      setFeedback({ kind: 'ok', message: 'Saved. It goes live with the next publish.' })
      return true
    },
    [post, draft, loadList, refreshPlan],
  )

  useSaveShortcut(() => void save(), dirty && busy === null)

  /** After a refused save: the saved post into the form, the person's draft kept beside it. */
  async function reloadPost() {
    if (!post || !draft) return
    const mine = draft
    setBusy('reload')
    const opened = await fetchPost(post.id)
    setBusy(null)
    if (!opened.post) {
      setFeedback({ kind: 'err', message: `${opened.message ?? 'The post did not load.'} Your edits are still in the form.` })
      return
    }
    const fresh = toDraft(opened.post)
    setPost(opened.post)
    setDraft(fresh)
    setBodyKey((key) => key + 1)
    setDirty(false)
    setConflict((held) => reloaded(held, mine, fresh))
    setFeedback(null)
  }

  const conflictLines: ConflictLine[] = useMemo(() => {
    if (conflict?.kind !== 'reloaded' || !draft) return []
    const mine = conflict.mine
    return (Object.keys(FIELD_LABELS) as (keyof PostDraft)[])
      .filter((key) => !sameValue(mine[key], draft[key]))
      .map((key) => ({ key, label: FIELD_LABELS[key], mine: mine[key] }))
  }, [conflict, draft])

  function bringBackMine(key: string) {
    if (conflict?.kind !== 'reloaded' || !(key in FIELD_LABELS)) return
    const field = key as keyof PostDraft
    set(field, conflict.mine[field])
    if (field === 'bodyHtml') setBodyKey((current) => current + 1)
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
    setConflict(null)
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
      prepare: () => save('published'),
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

  async function remove() {
    if (!post) return
    const yes = await confirm({
      title: `Delete “${draft?.title || post.slug}”?`,
      body: dirty
        ? 'It leaves the site with the next publish, and its unsaved edits go with it.'
        : 'It leaves the site with the next publish, and its address is free for a new post.',
      confirmLabel: 'Delete post',
      danger: true,
    })
    if (!yes) return
    setBusy('delete')
    const response = await apiFetch(`/api/admin/posts/${post.id}`, { method: 'DELETE' }).catch(() => null)
    setBusy(null)
    if (!response?.ok) {
      setFeedback({ kind: 'err', message: 'That post could not be deleted.' })
      return
    }
    setDirty(false)
    setConflict(null)
    void refreshPlan()
    setPane('list')
    go({ kind: 'posts' })
  }

  // Also while another post opens: its text is about to replace the form's.
  const disabled = busy !== null || loading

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
              <SaveState dirty={dirty} saving={busy === 'save'} />
              {draft.status !== 'published' && (
                <button type="button" className="btn btn-outline" onClick={publishPost} disabled={disabled}>
                  Publish post
                </button>
              )}
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => void save()}
                disabled={disabled || !dirty}
                title="Save (Ctrl/⌘ S)"
              >
                {busy === 'save' ? 'Saving…' : 'Save'}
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
                    <PostHistory
                      postId={post.id}
                      draft={draft}
                      disabled={busy !== null}
                      onUse={(part, replacedAt) => {
                        setDraft((current) => (current ? { ...current, ...part } : current))
                        setDirty(true)
                        setBodyKey((key) => key + 1)
                        setFeedback({ kind: 'warn', message: `The form holds the post as it was before ${dateTime(replacedAt)}. Save to keep it.` })
                      }}
                    />
                  </>
                }
              />
              <FeedbackNotice feedback={feedback} />
              {conflict?.kind === 'refused' && (
                <ConflictNotice what="post" busy={busy === 'reload'} onReload={() => void reloadPost()} />
              )}
              {conflict?.kind === 'reloaded' && (
                <ConflictPanel lines={conflictLines} onUse={bringBackMine} onDismiss={() => void dismissConflict()} />
              )}

              <div className="posts-layout">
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

                <PostAside draft={draft} disabled={disabled} set={set} onDelete={() => void remove()} />
              </div>
            </>
          )}
        </div>
      </div>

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
}: {
  draft: PostDraft
  disabled: boolean
  set: <K extends keyof PostDraft>(key: K, value: PostDraft[K]) => void
  onDelete: () => void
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

      <button type="button" className="btn btn-danger justify-self-start" onClick={onDelete} disabled={disabled}>
        <TrashIcon />
        Delete post
      </button>
    </div>
  )
}
