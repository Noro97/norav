'use client'

import { useMemo, useRef, useState, type DragEvent } from 'react'
import { useAdmin } from '../shell/admin-context'
import { ScreenBar, ScreenHead } from '../ui/screen'
import { Notice, type Feedback, FeedbackNotice } from '../ui/feedback'
import { SearchIcon, UploadIcon } from '../ui/icons'
import { MediaGrid } from './MediaGrid'
import { MediaDetails } from './MediaDetails'
import { mediaKind, mediaName, useMediaLibrary, type MediaItem } from './use-media'

type Filter = 'all' | 'image' | 'video' | 'document' | 'unused'

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'image', label: 'Images' },
  { key: 'video', label: 'Video' },
  { key: 'document', label: 'Documents' },
  { key: 'unused', label: 'Unused' },
]

const ACCEPT = 'image/*,application/pdf,video/mp4,video/webm'

function matches(item: MediaItem, filter: Filter): boolean {
  if (filter === 'all') return true
  if (filter === 'unused') return (item.usedBy?.length ?? 0) === 0
  return mediaKind(item) === filter
}

/**
 * Everything the site is made of that is not words. The picker shows the same
 * files only to choose one; here they are looked after: what each is used by,
 * replacing a file everywhere at once, and deleting one the content is done with.
 */
export function MediaScreen() {
  const { refreshPlan } = useAdmin()
  const library = useMediaLibrary()
  const { items, storage, upload, add } = library
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const [over, setOver] = useState(false)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const counts = useMemo(() => {
    const all = items ?? []
    return Object.fromEntries(FILTERS.map(({ key }) => [key, all.filter((item) => matches(item, key)).length])) as Record<
      Filter,
      number
    >
  }, [items])

  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return (items ?? []).filter(
      (item) => matches(item, filter) && (!needle || mediaName(item).toLowerCase().includes(needle)),
    )
  }, [items, filter, query])

  const open = items?.find((item) => item.id === openId) ?? null
  const inUse = (items?.length ?? 0) - counts.unused

  async function addFiles(files: FileList | File[] | null) {
    setFeedback(null)
    const { done } = await add(files)
    if (done > 0) setFeedback({ kind: 'ok', message: done === 1 ? 'Uploaded one file.' : `Uploaded ${done} files.` })
  }

  function onDrop(event: DragEvent) {
    event.preventDefault()
    setOver(false)
    void addFiles(event.dataTransfer.files)
  }

  return (
    <>
      <ScreenBar crumbs={['Media']}>
        <button
          type="button"
          className="btn btn-primary"
          disabled={upload !== null}
          onClick={() => inputRef.current?.click()}
        >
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
          void addFiles(event.target.files)
          event.target.value = ''
        }}
      />

      <div
        className="screen dropzone"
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
          lede="Images, video and documents the content points at. Replacing a file carries every reference with it. Drop files anywhere here to upload them."
          meta={
            items && (
              <>
                <span className="label-mono">
                  {items.length} {items.length === 1 ? 'file' : 'files'}
                </span>
                <span className="label-mono">{inUse} in use</span>
                <span className="label-mono">{storage === 'blob' ? 'Blob store' : 'Local disk'}</span>
              </>
            )
          }
        />

        <div className="flex flex-wrap items-center gap-3">
          <div className="segmented" role="tablist" aria-label="Show">
            {FILTERS.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={filter === key}
                onClick={() => setFilter(key)}
              >
                {label}
                <span className="segmented-count">
                  {counts[key]}
                </span>
              </button>
            ))}
          </div>
          <label className="relative ml-auto block w-full sm:w-64">
            <span className="sr-only">Search by description</span>
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-tertiary-muted" />
            <input
              className="input pl-9"
              type="search"
              placeholder="Search by description"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
        </div>

        {upload && (
          <Notice kind="warn" role="status">
            Uploading {upload.name}: <span className="mono">{upload.percent}%</span>
          </Notice>
        )}
        {library.error && <Notice kind="err">{library.error}</Notice>}
        <FeedbackNotice feedback={feedback} />

        {!items ? (
          <div className="media-grid" aria-busy="true" aria-label="Loading">
            {Array.from({ length: 8 }, (_, index) => (
              <div key={index} className="skeleton" style={{ aspectRatio: '4 / 3.6' }} />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="empty">
            <h2>No files yet</h2>
            <p>
              Drop images, video or PDFs here, or upload them. Images and documents go up to 12 MB, video to 50 MB as
              mp4 or webm.
            </p>
            <button type="button" className="btn btn-primary" onClick={() => inputRef.current?.click()}>
              <UploadIcon />
              Upload files
            </button>
          </div>
        ) : shown.length === 0 ? (
          <div className="empty">
            <h2>Nothing here</h2>
            <p>
              {query ? `No file’s description has “${query.trim()}” in it.` : 'No file of this kind in the library.'}
            </p>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                setQuery('')
                setFilter('all')
              }}
            >
              Show everything
            </button>
          </div>
        ) : (
          <MediaGrid items={shown} selectedId={openId} onPick={(item) => setOpenId(item.id)} />
        )}
      </div>

      {open && (
        <MediaDetails
          item={open}
          library={library}
          onClose={() => setOpenId(null)}
          onChanged={(message) => {
            setFeedback({ kind: 'ok', message })
            void refreshPlan()
          }}
          onDeleted={() => {
            setOpenId(null)
            setFeedback({ kind: 'ok', message: 'Deleted.' })
            void refreshPlan()
          }}
        />
      )}
    </>
  )
}
