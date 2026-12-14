'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { isVideo } from '@/lib/media-types'
import { uploadMedia } from '@/lib/upload-media'
import type { MediaKindFilter, MediaSort, MediaStatus } from '@/lib/media-query'

export interface MediaItem {
  id: string
  url: string
  mime: string
  width: number | null
  height: number | null
  size_bytes: string | null
  alt: Record<string, string>
  caption?: Record<string, string>
  name?: string
  source?: string
  licence?: string
  focal_x?: number | null
  focal_y?: number | null
  tags?: string[]
  poster_id?: string | null
  replaced_by?: string | null
  created_at?: string
  deleted_at?: string | null
  /** The row's last change, exact: a save names it so a stale one is refused. */
  version?: string
  /** Blocks, entries, share images, settings and posts whose content names this file. */
  usedBy?: string[]
}

export type MediaKind = 'image' | 'video' | 'document'

export function mediaKind(item: Pick<MediaItem, 'mime'>): MediaKind {
  if (isVideo(item.mime)) return 'video'
  return item.mime.startsWith('image/') ? 'image' : 'document'
}

/** What a file is called on screen: its name, else its alt text, else the name it was stored under. */
export function mediaName(item: MediaItem): string {
  if (item.name?.trim()) return item.name.trim()
  const alt = Object.values(item.alt ?? {}).find((text) => typeof text === 'string' && text.trim())
  if (alt) return alt
  const tail = decodeURIComponent(item.url.split('?')[0]?.split('/').pop() ?? '')
  return tail || 'Untitled'
}

/** The crop's `object-position` for a file, or undefined for the centre. */
export function focusOf(item: Pick<MediaItem, 'focal_x' | 'focal_y'>): string | undefined {
  if (item.focal_x == null || item.focal_y == null) return undefined
  return `${Math.round(item.focal_x * 100)}% ${Math.round(item.focal_y * 100)}%`
}

export interface MediaQuery {
  status: MediaStatus
  q?: string
  kind?: MediaKindFilter
  tag?: string
  sort?: MediaSort
  dir?: 'asc' | 'desc'
}

export interface MediaCounts {
  library: number
  image: number
  video: number
  document: number
  unused: number
  trash: number
}

export interface MediaList {
  items: MediaItem[] | null
  total: number
  counts: MediaCounts | null
  tags: { tag: string; count: number }[]
  storage: string
  trashDays: number
  error: string | null
  loading: boolean
  hasMore: boolean
  loadMore: () => Promise<void>
  reload: () => Promise<void>
  /** Puts a file the drawer just saved into the list without asking the server again. */
  replaceItem: (item: MediaItem) => void
}

function searchOf(query: MediaQuery, page: number): string {
  const params = new URLSearchParams({ status: query.status, page: String(page) })
  for (const key of ['q', 'kind', 'tag', 'sort', 'dir'] as const) {
    const value = query[key]?.trim()
    if (value) params.set(key, value)
  }
  return params.toString()
}

/**
 * One view of the library, a page at a time from the server: search, kind,
 * tag and order are the server's to apply, so the list has no cap. A new
 * question starts again from the first page; an answer to an older one that
 * arrives late is dropped.
 */
export function useMediaList(query: MediaQuery): MediaList {
  const [items, setItems] = useState<MediaItem[] | null>(null)
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [counts, setCounts] = useState<MediaCounts | null>(null)
  const [tags, setTags] = useState<{ tag: string; count: number }[]>([])
  const [storage, setStorage] = useState('')
  const [trashDays, setTrashDays] = useState(30)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const asked = useRef(0)
  const key = searchOf(query, 1)

  const fetchPage = useCallback(
    async (wanted: number, append: boolean) => {
      const ticket = ++asked.current
      setLoading(true)
      const params = new URLSearchParams(key)
      params.set('page', String(wanted))
      const response = await fetch(`/api/admin/media?${params}`).catch(() => null)
      if (ticket !== asked.current) return
      setLoading(false)
      if (!response?.ok) {
        setError('The library did not load. Try again in a moment.')
        setItems((current) => current ?? [])
        return
      }
      const { data } = await response.json()
      setError(null)
      setItems((current) => (append && current ? [...current, ...data.media] : data.media))
      setTotal(data.total)
      setPage(wanted)
      setCounts(data.counts)
      setTags(data.tags)
      setStorage(data.storage)
      setTrashDays(data.trashDays)
    },
    [key],
  )

  useEffect(() => {
    void fetchPage(1, false)
  }, [fetchPage])

  const loadMore = useCallback(() => fetchPage(page + 1, true), [fetchPage, page])
  /** Reads every page shown so far again, so a change keeps the reader where they were. */
  const reload = useCallback(async () => {
    const shown = page
    await fetchPage(1, false)
    for (let next = 2; next <= shown; next++) await fetchPage(next, true)
  }, [fetchPage, page])
  const replaceItem = useCallback(
    (item: MediaItem) => setItems((current) => current?.map((candidate) => (candidate.id === item.id ? item : candidate)) ?? null),
    [],
  )

  return {
    items,
    total,
    counts,
    tags,
    storage,
    trashDays,
    error,
    loading,
    hasMore: (items?.length ?? 0) < total,
    loadMore,
    reload,
    replaceItem,
  }
}

/** Reads one file, for a drawer opened from a link to a file not on the page shown. */
export async function fetchMediaItem(id: string): Promise<MediaItem | null> {
  const response = await fetch(`/api/admin/media/${id}`).catch(() => null)
  if (!response?.ok) return null
  return (await response.json()).data
}

export type UploadStatus = 'queued' | 'uploading' | 'done' | 'failed'

export interface UploadJob {
  key: string
  file: File
  status: UploadStatus
  percent: number
  error?: string
  /** The library entry the file takes over, for a replacement. */
  replaces?: string
  repointed?: number
}

let jobCount = 0

/**
 * Files on their way into the library, one at a time. A file that fails says
 * why and waits for a retry; the rest carry on. `onDone` hears of each file
 * that arrives, so the list can show it.
 */
export function useUploadQueue(storage: string, onDone: (job: UploadJob) => void) {
  const [jobs, setJobs] = useState<UploadJob[]>([])
  const running = useRef(false)
  const jobsRef = useRef<UploadJob[]>([])
  const onDoneRef = useRef(onDone)
  useEffect(() => {
    onDoneRef.current = onDone
  }, [onDone])

  const update = useCallback((key: string, patch: Partial<UploadJob>) => {
    jobsRef.current = jobsRef.current.map((job) => (job.key === key ? { ...job, ...patch } : job))
    setJobs(jobsRef.current)
  }, [])

  const run = useCallback(async () => {
    if (running.current) return
    running.current = true
    for (;;) {
      const next = jobsRef.current.find((job) => job.status === 'queued')
      if (!next) break
      update(next.key, { status: 'uploading', percent: 0, error: undefined })
      const result = await uploadMedia(next.file, {
        storage,
        replaces: next.replaces,
        onProgress: (percent) => update(next.key, { percent }),
      })
      if (result.ok) {
        update(next.key, { status: 'done', percent: 100, repointed: result.repointed })
        onDoneRef.current({ ...next, status: 'done', repointed: result.repointed })
      } else {
        update(next.key, { status: 'failed', error: result.message })
      }
    }
    running.current = false
  }, [storage, update])

  const add = useCallback(
    (files: FileList | File[] | null, replaces?: string) => {
      const list = files ? Array.from(files) : []
      if (list.length === 0) return
      const added = list.map((file) => ({ key: `upload-${++jobCount}`, file, status: 'queued' as const, percent: 0, replaces }))
      jobsRef.current = [...jobsRef.current, ...added]
      setJobs(jobsRef.current)
      void run()
    },
    [run],
  )

  const retry = useCallback(
    (key: string) => {
      update(key, { status: 'queued', percent: 0, error: undefined })
      void run()
    },
    [run, update],
  )

  const dismiss = useCallback((key: string) => {
    jobsRef.current = jobsRef.current.filter((job) => job.key !== key || job.status === 'uploading')
    setJobs(jobsRef.current)
  }, [])

  const clearFinished = useCallback(() => {
    jobsRef.current = jobsRef.current.filter((job) => job.status === 'queued' || job.status === 'uploading')
    setJobs(jobsRef.current)
  }, [])

  return { jobs, add, retry, dismiss, clearFinished, busy: jobs.some((job) => job.status === 'uploading' || job.status === 'queued') }
}

/** Sends one action to many files. Resolves to the server's answer, or its refusal. */
export async function bulkAction(
  body: Record<string, unknown>,
): Promise<{ ok: true; data: { changed: string[]; skipped: number; pending?: string[] } } | { ok: false; code?: string; message: string }> {
  const response = await fetch('/api/admin/media/bulk', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).catch(() => null)
  const payload = await response?.json().catch(() => null)
  if (!response?.ok) {
    return { ok: false, code: payload?.error?.code, message: payload?.error?.message ?? 'That did not go through. Try again.' }
  }
  return { ok: true, data: payload.data }
}

/**
 * `bulkAction`, asking first when the server says the content still uses some
 * of the files: `ask` shows where, and the action goes ahead only on a yes.
 * Null when the answer was no.
 */
export async function bulkActionAsking(
  body: Record<string, unknown>,
  ask: (message: string) => Promise<boolean>,
): Promise<Awaited<ReturnType<typeof bulkAction>> | null> {
  const result = await bulkAction(body)
  if (result.ok || result.code !== 'in_use') return result
  return (await ask(result.message)) ? bulkAction({ ...body, force: true }) : null
}

/**
 * Downloads files one after another, each under its own name. The browser may
 * ask once whether this page can download several files.
 */
export async function downloadFiles(ids: readonly string[]): Promise<void> {
  for (const id of ids) {
    const link = document.createElement('a')
    link.href = `/api/admin/media/${id}/download`
    link.download = ''
    link.rel = 'noopener'
    document.body.append(link)
    link.click()
    link.remove()
    await new Promise((resolve) => window.setTimeout(resolve, 350))
  }
}
