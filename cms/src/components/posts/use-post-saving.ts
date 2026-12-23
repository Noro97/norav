'use client'

import { useCallback, useMemo, useRef, useState } from 'react'
import { apiFetch, isStaleVersion, jsonInit, send } from '@/lib/api-client'
import { refusal, reloaded, sameValue, unsavedText, type HeldConflict } from '@/lib/draft-diff'
import { problemLines } from '@/lib/form-errors'
import { browserStore, differingDrafts, type StoredDraft } from '@/lib/local-drafts'
import { NOTHING_TO_SAVE, OFFLINE, SAVED, type SaveOutcome } from '@/lib/save-outcome'
import type { PostDetail } from '@/app/api/admin/posts/[id]/route'
import { useAutosave } from '../ui/autosave'
import type { Feedback } from '../ui/feedback'
import { discardKept, useKeptDrafts } from '../ui/kept-drafts'
import { useStateRef } from '../ui/state-ref'
import type { Locale } from '@norav/content-schema'
import {
  toDraft,
  toLocalInput,
  toPatch,
  withCopiedFromSource,
  withCopiedKept,
  withCopyEdited,
  type CopyKey,
  type PostCopyDraft,
  type PostDraft,
} from './post-draft'

/** A save refused for a stale version: waiting for a reload, or reloaded with the person's draft kept beside it. */
export type PostConflict = HeldConflict<PostDraft>

export async function fetchPost(id: string): Promise<{ post: PostDetail | null; message?: string }> {
  const { response, body } = await send(() => apiFetch(`/api/admin/posts/${id}`))
  const post = response?.ok ? ((body?.data?.post as PostDetail | undefined) ?? null) : null
  return post ? { post } : { post: null, message: body?.error?.message ?? 'That post did not open.' }
}

/**
 * The open post and its working copy, saved once typing pauses — the body
 * included — and kept on this device until it is. Edits are counted, so a
 * save that comes back while more was typed keeps the newer text unsaved.
 */
export function usePostSaving({
  onSaved,
  setFeedback,
}: {
  onSaved: () => void
  setFeedback: (update: Feedback | null | ((current: Feedback | null) => Feedback | null)) => void
}) {
  const [post, postRef, updatePost] = useStateRef<PostDetail | null>(null)
  const [draft, draftRef, updateDraft] = useStateRef<PostDraft | null>(null)
  const [revision, revisionRef, updateRevision] = useStateRef(0)
  const [savedRevision, savedRevisionRef, updateSavedRevision] = useStateRef(0)
  const [conflict, conflictRef, setConflict] = useStateRef<PostConflict | null>(null)
  const [kept, setKept] = useState<StoredDraft[]>([])
  const [reloading, setReloading] = useState(false)
  // The body editor reads its HTML once; a new key gives it text from elsewhere.
  const [bodyKey, setBodyKey] = useState(0)
  /** The status the next save sends instead of the draft's: how Publish post puts a draft live. */
  const pendingStatus = useRef<PostDraft['status'] | null>(null)

  const open = useCallback(
    (next: PostDetail | null) => {
      const fresh = next ? toDraft(next) : null
      updatePost(next)
      updateDraft(fresh)
      updateRevision(0)
      updateSavedRevision(0)
      setConflict(null)
      setBodyKey((key) => key + 1)
      setKept(next && fresh ? differingDrafts(browserStore(), ['post', next.id], (kept) => !sameValue(kept.value, fresh)) : [])
    },
    [updatePost, updateDraft, updateRevision, updateSavedRevision, setConflict],
  )

  const edit = useCallback(
    <K extends keyof PostDraft>(key: K, value: PostDraft[K]) => {
      updateDraft((current) => (current ? { ...current, [key]: value } : current))
      updateRevision((count) => count + 1)
    },
    [updateDraft, updateRevision],
  )

  /** One field of a translation typed. */
  const editCopy = useCallback(
    (locale: Locale, key: CopyKey, value: string) => {
      updateDraft((current) => (current ? withCopyEdited(current, locale, key, value) : current))
      updateRevision((count) => count + 1)
    },
    [updateDraft, updateRevision],
  )

  /** English into a translation's fields; a body copied gives the body editor its new text. */
  const copyFromSource = useCallback(
    (locale: Locale, keys?: readonly CopyKey[]) => {
      updateDraft((current) => (current ? withCopiedFromSource(current, locale, keys) : current))
      updateRevision((count) => count + 1)
      if (!keys || keys.includes('bodyHtml')) setBodyKey((key) => key + 1)
    },
    [updateDraft, updateRevision],
  )

  /** Puts back one language's text as it was before a copy, unless another post is open by now. */
  const restoreCopy = useCallback(
    (postId: string, locale: Locale, copy: PostCopyDraft) => {
      if (postRef.current?.id !== postId) return
      updateDraft((current) => (current ? { ...current, translations: { ...current.translations, [locale]: copy } } : current))
      updateRevision((count) => count + 1)
      setBodyKey((key) => key + 1)
    },
    [updateDraft, updateRevision],
  )

  /** After a review: the copied text stays, no longer marked behind. Nothing becomes unsaved. */
  const keepCopied = useCallback(
    (postId: string, locale: Locale) => {
      if (postRef.current?.id !== postId) return
      updateDraft((current) => (current ? withCopiedKept(current, locale) : current))
    },
    [updateDraft],
  )

  const dirty = draft !== null && revision !== savedRevision

  const flush = useCallback(async (): Promise<SaveOutcome> => {
    const current = postRef.current
    const sent = draftRef.current
    const at = revisionRef.current
    const status = pendingStatus.current ?? undefined
    pendingStatus.current = null
    if (!current || !sent || (at === savedRevisionRef.current && !status)) return NOTHING_TO_SAVE
    if (conflictRef.current?.kind === 'refused') return { kind: 'conflict' }

    const { response, body } = await send(() =>
      apiFetch(`/api/admin/posts/${current.id}`, jsonInit('PATCH', toPatch(current, sent, status))),
    )
    if (!response) return OFFLINE
    // Another post opened while this one was on its way: nothing here is about it any more.
    if (postRef.current?.id !== current.id) return response.ok ? SAVED : NOTHING_TO_SAVE
    if (isStaleVersion(response, body)) {
      setConflict((held) => refusal(held))
      return { kind: 'conflict' }
    }
    const saved = body?.data?.post as PostDetail | undefined
    if (!response.ok || !saved) {
      setFeedback({ kind: 'err', message: body?.error?.message ?? 'Save failed.', details: problemLines(body?.error?.fields) })
      return { kind: 'refused', reason: body?.error?.message ?? 'the server refused it' }
    }
    updatePost(saved)
    // The body keeps what the editor holds; only what the server may have
    // settled — the date a publish filled in — comes back, unless typed over since.
    if (revisionRef.current === at) {
      updateDraft((draft) =>
        draft ? { ...draft, status: saved.status, date: saved.publishedAt ? toLocalInput(saved.publishedAt) : '' } : draft,
      )
    }
    updateSavedRevision(at)
    setFeedback((shown) => (shown?.kind === 'err' ? null : shown))
    onSaved()
    return SAVED
  }, [postRef, draftRef, revisionRef, savedRevisionRef, conflictRef, setConflict, setFeedback, updatePost, updateDraft, updateSavedRevision, onSaved])

  const autosave = useAutosave({ dirty, revision, flush, paused: conflict?.kind === 'refused' })

  /** Saves now with `status`, after any save already on its way. */
  const saveAs = useCallback(
    async (status: PostDraft['status']) => {
      pendingStatus.current = status
      return (await autosave.saveNow()).kind === 'saved'
    },
    [autosave],
  )

  const entries = useMemo(() => {
    if (!post || !draft) return null
    const scope = ['post', post.id]
    const typed = unsavedText(conflict, draft)
    if (typed && !sameValue(typed.text, draft)) return [{ scope, value: typed.text, version: typed.version }]
    return dirty ? [{ scope, value: draft, version: post.version }] : []
  }, [post, draft, dirty, conflict])
  const { adopt } = useKeptDrafts(entries, post?.id, kept)

  const recovery = useMemo(() => {
    const newest = kept[kept.length - 1]
    if (!newest || !post) return null
    return {
      drafts: kept,
      restore: () => {
        adopt(kept)
        if (typeof newest.version === 'number') updatePost({ ...post, version: newest.version })
        updateDraft({ ...toDraft(post), ...(newest.value as Partial<PostDraft>) })
        updateRevision((count) => count + 1)
        setBodyKey((key) => key + 1)
        setKept([])
      },
      discard: () => {
        discardKept(kept)
        setKept([])
      },
    }
  }, [kept, post, adopt, updatePost, updateDraft, updateRevision])

  /** After a refused save: the saved post into the form, the person's draft kept beside it. */
  const reload = useCallback(async () => {
    const current = postRef.current
    const mine = draftRef.current
    if (!current || !mine) return
    await autosave.idle()
    setReloading(true)
    const opened = await fetchPost(current.id)
    setReloading(false)
    if (!opened.post) {
      setFeedback({ kind: 'err', message: `${opened.message ?? 'The post did not load.'} Your edits are still in the form.` })
      return
    }
    const fresh = toDraft(opened.post)
    updatePost(opened.post)
    updateDraft(fresh)
    updateSavedRevision(revisionRef.current)
    setBodyKey((key) => key + 1)
    setConflict((held) => reloaded(held, mine, fresh, current.version))
    setFeedback(null)
  }, [postRef, draftRef, revisionRef, autosave, setFeedback, updatePost, updateDraft, updateSavedRevision, setConflict])

  /** An earlier version's fields into the form, the body editor given them too; autosave keeps them. */
  const takeEarlier = useCallback(
    (part: Partial<PostDraft>) => {
      updateDraft((current) => (current ? { ...current, ...part } : current))
      updateRevision((count) => count + 1)
      setBodyKey((key) => key + 1)
    },
    [updateDraft, updateRevision],
  )

  const bringBackMine = useCallback(
    (key: keyof PostDraft) => {
      const held = conflictRef.current
      if (held?.kind !== 'reloaded') return
      edit(key, held.mine[key])
      if (key === 'bodyHtml' || key === 'translations') setBodyKey((current) => current + 1)
    },
    [conflictRef, edit],
  )

  return {
    post,
    draft,
    dirty,
    conflict,
    setConflict,
    reloading,
    bodyKey,
    autosave,
    recovery,
    open,
    edit,
    editCopy,
    copyFromSource,
    restoreCopy,
    keepCopied,
    saveAs,
    reload,
    takeEarlier,
    bringBackMine,
  }
}
