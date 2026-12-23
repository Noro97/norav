'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import type { MediaSection } from '@/lib/admin-route'
import { apiFetch } from '@/lib/api-client'
import type { MediaKindFilter, MediaSort } from '@/lib/media-query'
import { useAdmin, useScreenCommands } from '../shell/admin-context'
import { ScreenBar, ScreenHead } from '../ui/screen'
import { useConfirm } from '../ui/confirm'
import { LoadFailed, Notice } from '../ui/feedback'
import { CloseIcon, SearchIcon, TrashIcon, UploadIcon } from '../ui/icons'
import { BulkTagDialog } from './BulkTagDialog'
import { DownloadIcon, RestoreIcon, SelectIcon, TagIcon } from './media-icons'
import { MediaDetails } from './MediaDetails'
import { MediaGrid } from './MediaGrid'
import { UploadQueue } from './UploadQueue'
import {
  bulkAction,
  bulkActionAsking,
  downloadFiles,
  fetchMediaItem,
  mediaName,
  useMediaList,
  useUploadQueue,
  type MediaItem,
} from './use-media'

type Tab = 'library' | MediaSection

const TABS: { key: Tab; label: string }[] = [
  { key: 'library', label: 'Library' },
  { key: 'unused', label: 'Unused' },
  { key: 'trash', label: 'Trash' },
]

const KINDS: { key: MediaKindFilter | 'all'; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'image', label: 'Images' },
  { key: 'video', label: 'Video' },
  { key: 'document', label: 'Documents' },
]

const SORTS: { key: string; label: string; sort: MediaSort; dir: 'asc' | 'desc' }[] = [
  { key: 'date-desc', label: 'Newest first', sort: 'date', dir: 'desc' },
  { key: 'date-asc', label: 'Oldest first', sort: 'date', dir: 'asc' },
  { key: 'name-asc', label: 'Name, A to Z', sort: 'name', dir: 'asc' },
  { key: 'name-desc', label: 'Name, Z to A', sort: 'name', dir: 'desc' },
  { key: 'size-desc', label: 'Largest first', sort: 'size', dir: 'desc' },
  { key: 'size-asc', label: 'Smallest first', sort: 'size', dir: 'asc' },
]

const ACCEPT = 'image/*,application/pdf,video/mp4,video/webm'

interface Feedback {
  kind: 'ok' | 'err'
  message: string
  /** Files a "move to trash" just took out, for its Undo. */
  undo?: string[]
}

const files = (count: number) => `${count} ${count === 1 ? 'file' : 'files'}`

/**
 * Everything the site is made of that is not words. The picker shows the same
 * files only to choose one; here they are found, described and looked after:
 * search, tags, bulk actions, an upload queue, the files nothing needs, and a
 * trash to take back from.
 */
export function MediaScreen() {
  const { refreshPlan, view, go } = useAdmin()
  const routed = view.kind === 'media' ? view : { kind: 'media' as const }
  const tab: Tab = routed.section ?? 'library'
  const [kind, setKind] = useState<MediaKindFilter | 'all'>('all')
  const [tag, setTag] = useState('')
  const [order, setOrder] = useState(SORTS[0]!.key)
  const [search, setSearch] = useState('')
  const [q, setQ] = useState('')
  const sort = SORTS.find((option) => option.key === order) ?? SORTS[0]!
  const list = useMediaList({
    status: tab,
    q,
    kind: kind === 'all' ? undefined : kind,
    tag: tag || undefined,
    sort: sort.sort,
    dir: sort.dir,
  })
  const { items, counts, storage } = list
  // The file in the drawer, kept as last known while the list reloads around it.
  const [openId, setOpenId] = useState<string | null>(routed.id ?? null)
  const [openItem, setOpenItem] = useState<MediaItem | null>(null)
  const [selecting, setSelecting] = useState(false)
  const [selection, setSelection] = useState<Set<string>>(new Set())
  const [lastTicked, setLastTicked] = useState<string | null>(null)
  const [tagging, setTagging] = useState(false)
  const [busy, setBusy] = useState(false)
  const [over, setOver] = useState(false)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const confirm = useConfirm()
  const commands = useMemo(() => ({ upload: () => inputRef.current?.click() }), [])
  useScreenCommands(commands)

  const afterChange = useCallback(
    async (message?: string, undo?: string[]) => {
      if (message) setFeedback({ kind: 'ok', message, undo })
      await list.reload()
      void refreshPlan()
    },
    [list, refreshPlan],
  )

  const queue = useUploadQueue(storage, () => void list.reload())

  useEffect(() => {
    const timer = window.setTimeout(() => setQ(search.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [search])

  // A link to a file (the publish dialog's "Describe") opens its drawer, and leaving the address closes the one that was open.
  useEffect(() => setOpenId(routed.id ?? null), [tab, routed.id])

  // A new question clears the ticks: they named files the list no longer shows.
  useEffect(() => {
    setSelection(new Set())
    setLastTicked(null)
  }, [tab, q, kind, tag, order])

  // A reload keeps only the ticks on files still listed, so counts and actions match what's shown.
  useEffect(() => {
    if (!items) return
    const shown = new Set(items.map((item) => item.id))
    setSelection((current) => {
      const kept = [...current].filter((id) => shown.has(id))
      return kept.length === current.size ? current : new Set(kept)
    })
  }, [items])

  // A tag taken off every file leaves the filter naming nothing: show everything again.
  useEffect(() => {
    if (tag && counts && !list.tags.some((option) => option.tag === tag)) setTag('')
  }, [tag, counts, list.tags])

  const listed = items?.find((item) => item.id === openId)
  useEffect(() => {
    if (!openId) return
    if (listed) {
      setOpenItem((current) => (current?.id === listed.id ? current : listed))
      return
    }
    if (!items) return
    let live = true
    void fetchMediaItem(openId).then((read) => {
      if (!live) return
      if (read.item) {
        setOpenItem((current) => (current?.id === read.item.id ? current : read.item))
        return
      }
      setOpenId(null)
      setFeedback({ kind: 'err', message: read.gone ? 'That file is no longer in the library.' : 'That file did not open. Try again.' })
    })
    return () => {
      live = false
    }
  }, [openId, listed, items])
  const open = openItem?.id === openId ? openItem : null

  function openFile(item: MediaItem) {
    setOpenItem(item)
    setOpenId(item.id)
  }

  function closeDrawer() {
    setOpenId(null)
    setOpenItem(null)
    if (routed.id) go({ kind: 'media', ...(tab === 'library' ? {} : { section: tab }) })
  }

  function toTab(next: Tab) {
    setSelecting(false)
    go({ kind: 'media', ...(next === 'library' ? {} : { section: next }) })
  }

  function onToggle(item: MediaItem, range: boolean) {
    const shown = items ?? []
    const from = range && lastTicked ? shown.findIndex((candidate) => candidate.id === lastTicked) : -1
    const to = shown.findIndex((candidate) => candidate.id === item.id)
    const span = from >= 0 ? shown.slice(Math.min(from, to), Math.max(from, to) + 1) : [item]
    // From the latest selection, so ticks made before the next render all count.
    setSelection((current) => {
      const ticking = !current.has(item.id)
      const next = new Set(current)
      for (const each of span) {
        if (ticking) next.add(each.id)
        else next.delete(each.id)
      }
      return next
    })
    setLastTicked(item.id)
  }

  const ticked = useMemo(() => (items ?? []).filter((item) => selection.has(item.id)), [items, selection])

  /** Asks before acting on files the content still uses, showing where. */
  const askInUse = (title: string, advice: string, confirmLabel: string) => (message: string) =>
    confirm({
      title,
      body: (
        <>
          <p className="m-0">{message}</p>
          <p className="m-0">{advice}</p>
        </>
      ),
      confirmLabel,
      danger: true,
    })

  async function trashIds(ids: string[], force = false): Promise<void> {
    setBusy(true)
    const result = await bulkActionAsking(
      { action: 'trash', ids, ...(force ? { force: true } : {}) },
      askInUse('Some of these are in use', 'Replacing a file keeps every place that uses it. Move them anyway?', 'Move to trash'),
    )
    setBusy(false)
    if (!result) return
    if (!result.ok) {
      setFeedback({ kind: 'err', message: result.message })
      return
    }
    setSelection(new Set())
    await afterChange(`Moved ${files(result.data.changed.length)} to the trash.`, result.data.changed)
  }

  async function restoreIds(ids: string[], message?: string) {
    setBusy(true)
    const result = await bulkAction({ action: 'restore', ids })
    setBusy(false)
    if (!result.ok) {
      setFeedback({ kind: 'err', message: result.message })
      return
    }
    setSelection(new Set())
    await afterChange(message ?? `Restored ${files(result.data.changed.length)}.`)
  }

  async function deleteForever(ids: string[]) {
    const ok = await confirm({
      title: `Delete ${files(ids.length)} for good?`,
      body: 'Their bytes leave storage as soon as no live version of the site shows them. This can’t be undone.',
      confirmLabel: 'Delete for good',
      danger: true,
    })
    if (!ok) return
    setBusy(true)
    const result = await bulkActionAsking(
      { action: 'forever', ids },
      askInUse('Drafts still use some of these', 'Delete them for good anyway?', 'Delete for good'),
    )
    setBusy(false)
    if (!result) return
    if (!result.ok) {
      setFeedback({ kind: 'err', message: result.message })
      return
    }
    setSelection(new Set())
    const pending = result.data.pending?.length ?? 0
    await afterChange(
      pending > 0
        ? `Deleted ${files(result.data.changed.length)}. ${files(pending)} the live site still shows go once a publish stops showing them.`
        : `Deleted ${files(result.data.changed.length)} for good.`,
    )
  }

  async function trashAllUnused() {
    const total = counts?.unused ?? 0
    const ok = await confirm({
      title: `Move all ${files(total)} to the trash?`,
      body: `No draft and no version the site could show or restore uses them. They wait in the trash for ${list.trashDays} days.`,
      confirmLabel: 'Move to trash',
    })
    if (!ok) return
    // Every unused file, not only the page shown: the server is asked page by page.
    const ids: string[] = []
    for (let page = 1; ; page++) {
      const response = await apiFetch(`/api/admin/media?status=unused&size=100&page=${page}`).catch(() => null)
      if (!response?.ok) break
      const { data } = await response.json()
      ids.push(...data.media.map((item: MediaItem) => item.id))
      if (ids.length >= data.total || data.media.length === 0) break
    }
    if (ids.length > 0) await trashIds(ids, true)
  }

  async function applyTags(add: string[], remove: string[]): Promise<string | null> {
    const result = await bulkAction({ action: 'tag', ids: ticked.map((item) => item.id), add, remove })
    if (!result.ok) return result.message
    setTagging(false)
    const skipped = result.data.skipped
    await afterChange(
      `Tagged ${files(result.data.changed.length)}.${skipped ? ` ${files(skipped)} would have passed 20 tags and kept theirs.` : ''}`,
    )
    return null
  }

  function onDrop(event: DragEvent) {
    event.preventDefault()
    setOver(false)
    queue.add(event.dataTransfer.files)
  }

  const shownCount = items?.length ?? 0
  const filtered = Boolean(q || tag || kind !== 'all')
  const lede =
    tab === 'trash'
      ? `Files taken out of the library, and the old bytes of replaced ones. Each stays ${list.trashDays} days, then goes once no live version of the site shows it.`
      : tab === 'unused'
        ? 'Files no draft uses and no version the site could show or restore names. Moving them to the trash changes nothing anyone sees.'
        : 'Images, video and documents the content points at. Click one to describe it. Replacing a file carries every reference with it. Drop files anywhere here to upload them.'

  return (
    <>
      <ScreenBar crumbs={['Media']}>
        <button type="button" className="btn btn-primary" onClick={() => inputRef.current?.click()}>
          <UploadIcon />
          Upload
        </button>
      </ScreenBar>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ACCEPT}
        hidden
        onChange={(event) => {
          queue.add(event.target.files)
          event.target.value = ''
        }}
      />

      <div
        className="screen dropzone media-screen"
        data-over={over}
        onDragOver={(event) => {
          if (!event.dataTransfer.types.includes('Files')) return
          event.preventDefault()
          setOver(true)
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false)
        }}
        onDrop={onDrop}
        style={{ maxWidth: 'none' }}
      >
        <ScreenHead
          title="Media"
          lede={lede}
          meta={
            counts && (
              <>
                <span className="label-mono">{files(counts.library)}</span>
                <span className="label-mono">{counts.library - counts.unused} in use</span>
                <span className="label-mono">{storage === 'blob' ? 'Blob store' : 'Local disk'}</span>
              </>
            )
          }
        />

        <div className="segmented media-tabs" role="group" aria-label="Part of the library">
          {TABS.map(({ key, label }) => (
            <button key={key} type="button" aria-pressed={tab === key} onClick={() => toTab(key)}>
              {label}
              <span className="segmented-count">{counts ? counts[key] : ''}</span>
            </button>
          ))}
        </div>

        <div className="media-toolbar">
          <label className="relative block min-w-0 grow sm:max-w-80">
            <span className="sr-only">Search names, alt text, captions, sources and tags</span>
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-tertiary-muted" />
            <input
              className="input pl-9"
              type="search"
              placeholder="Search names, alt text, tags"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <label className="media-select">
            <span className="sr-only">Kind</span>
            <select className="input" value={kind} onChange={(event) => setKind(event.target.value as MediaKindFilter | 'all')}>
              {KINDS.map(({ key, label }) => (
                <option key={key} value={key}>
                  {label}
                  {key !== 'all' && tab === 'library' && counts ? ` (${counts[key]})` : ''}
                </option>
              ))}
            </select>
          </label>
          <label className="media-select">
            <span className="sr-only">Tag</span>
            <select className="input" value={tag} onChange={(event) => setTag(event.target.value)}>
              <option value="">Any tag</option>
              {list.tags.map((option) => (
                <option key={option.tag} value={option.tag}>
                  {option.tag} ({option.count})
                </option>
              ))}
            </select>
          </label>
          <label className="media-select">
            <span className="sr-only">Order</span>
            <select className="input" value={order} onChange={(event) => setOrder(event.target.value)}>
              {SORTS.map((option) => (
                <option key={option.key} value={option.key}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className={`btn ${selecting ? 'btn-primary' : 'btn-outline'}`}
            aria-pressed={selecting}
            onClick={() => {
              setSelecting(!selecting)
              setSelection(new Set())
            }}
          >
            <SelectIcon />
            {selecting ? 'Done' : 'Select'}
          </button>
        </div>

        {tab === 'unused' && (counts?.unused ?? 0) > 0 && !filtered && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="field-help m-0">{files(counts!.unused)} that nothing needs.</p>
            <button type="button" className="btn btn-outline" disabled={busy} onClick={() => void trashAllUnused()}>
              <TrashIcon />
              Move all to the trash
            </button>
          </div>
        )}
        {tab === 'trash' && (counts?.trash ?? 0) > 0 && !filtered && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="field-help m-0">Select files to restore them or delete them for good.</p>
          </div>
        )}

        <UploadQueue jobs={queue.jobs} onRetry={queue.retry} onDismiss={queue.dismiss} onClear={queue.clearFinished} />
        {list.error && <LoadFailed message={list.error} onRetry={() => void list.reload()} />}
        {feedback && (
          <Notice kind={feedback.kind} role="status">
            {feedback.message}
            {feedback.undo && feedback.undo.length > 0 && (
              <>
                {' '}
                <button
                  type="button"
                  className="row-link"
                  onClick={() => {
                    const ids = feedback.undo!
                    setFeedback(null)
                    void restoreIds(ids, `Back in the library: ${files(ids.length)}.`)
                  }}
                >
                  Undo
                </button>
              </>
            )}
          </Notice>
        )}

        {!items ? (
          !list.error && (
            <div className="media-grid" aria-busy="true" aria-label="Loading">
              {Array.from({ length: 8 }, (_, index) => (
                <div key={index} className="skeleton" style={{ aspectRatio: '4 / 3.6' }} />
              ))}
            </div>
          )
        ) : items.length === 0 ? (
          <EmptyState
            tab={tab}
            query={q}
            filtered={filtered}
            onUpload={() => inputRef.current?.click()}
            onReset={() => {
              setSearch('')
              setQ('')
              setKind('all')
              setTag('')
            }}
          />
        ) : (
          <>
            <MediaGrid
              items={items}
              selectedId={openId}
              onPick={openFile}
              selection={selecting ? selection : undefined}
              onToggle={selecting ? onToggle : undefined}
            />
            <div className="flex flex-wrap items-center justify-center gap-3">
              <span className="mono faint text-caption">
                {shownCount} of {list.total}
              </span>
              {list.hasMore && (
                <button type="button" className="btn btn-outline" disabled={list.loading} onClick={() => void list.loadMore()}>
                  Show more
                </button>
              )}
            </div>
          </>
        )}
      </div>

      {selecting && (
        <div className="bulk-bar" role="region" aria-label="Ticked files">
          <strong className="text-tertiary-fg" aria-live="polite">
            {ticked.length} ticked
          </strong>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setSelection(ticked.length === shownCount ? new Set() : new Set((items ?? []).map((item) => item.id)))}
          >
            {ticked.length === shownCount && shownCount > 0 ? 'Untick all' : `Tick all ${shownCount}`}
          </button>
          <span className="spacer" />
          {tab === 'trash' ? (
            <>
              <button type="button" className="btn btn-outline btn-sm" disabled={busy || ticked.length === 0} onClick={() => void restoreIds(ticked.map((item) => item.id))}>
                <RestoreIcon />
                Restore
              </button>
              <button type="button" className="btn btn-danger btn-sm" aria-label="Delete for good" disabled={busy || ticked.length === 0} onClick={() => void deleteForever(ticked.map((item) => item.id))}>
                <TrashIcon />
                <span className="hide-narrow">Delete for good</span>
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn btn-outline btn-sm" aria-label="Tag" disabled={busy || ticked.length === 0} onClick={() => setTagging(true)}>
                <TagIcon />
                <span className="hide-narrow">Tag</span>
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                aria-label="Download"
                disabled={busy || ticked.length === 0}
                onClick={() => void downloadFiles(ticked.map((item) => item.id))}
              >
                <DownloadIcon />
                <span className="hide-narrow">Download</span>
              </button>
              <button type="button" className="btn btn-danger btn-sm" aria-label="Trash" disabled={busy || ticked.length === 0} onClick={() => void trashIds(ticked.map((item) => item.id))}>
                <TrashIcon />
                <span className="hide-narrow">Trash</span>
              </button>
            </>
          )}
          <button type="button" className="icon-btn" aria-label="Stop selecting" onClick={() => setSelecting(false)}>
            <CloseIcon />
          </button>
        </div>
      )}

      {open && (
        <MediaDetails
          key={open.id}
          item={open}
          storage={storage}
          tags={list.tags.map((option) => option.tag)}
          trashDays={list.trashDays}
          onClose={closeDrawer}
          onRead={list.replaceItem}
          onSaved={(item) => {
            list.replaceItem(item)
            setFeedback({ kind: 'ok', message: `Saved ${mediaName(item)}.` })
            void refreshPlan()
          }}
          onChanged={(message) => void afterChange(message)}
          onTrashed={(item) => {
            closeDrawer()
            void afterChange(`Moved ${mediaName(item)} to the trash.`, [item.id])
          }}
        />
      )}
      {tagging && (
        <BulkTagDialog
          items={ticked}
          suggestions={list.tags.map((option) => option.tag)}
          onApply={applyTags}
          onClose={() => setTagging(false)}
        />
      )}
    </>
  )
}

function EmptyState({
  tab,
  query,
  filtered,
  onUpload,
  onReset,
}: {
  tab: Tab
  query: string
  filtered: boolean
  onUpload: () => void
  onReset: () => void
}) {
  if (filtered) {
    return (
      <div className="empty">
        <h2>Nothing here</h2>
        <p>{query ? `No file’s name, alt text, caption, source or tags has “${query}” in it.` : 'No file matches these filters.'}</p>
        <button type="button" className="btn btn-outline" onClick={onReset}>
          Show everything
        </button>
      </div>
    )
  }
  if (tab === 'trash') {
    return (
      <div className="empty">
        <h2>The trash is empty</h2>
        <p>Files you move out of the library, and the old bytes of replaced ones, wait here before they go.</p>
      </div>
    )
  }
  if (tab === 'unused') {
    return (
      <div className="empty">
        <h2>Everything is in use</h2>
        <p>Every file is named by a draft, or by a version the site could show or restore.</p>
      </div>
    )
  }
  return (
    <div className="empty">
      <h2>No files yet</h2>
      <p>Drop images, video or PDFs here, or upload them. Images and documents go up to 12 MB, video to 50 MB as mp4 or webm.</p>
      <button type="button" className="btn btn-primary" onClick={onUpload}>
        <UploadIcon />
        Upload files
      </button>
    </div>
  )
}
