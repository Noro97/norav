'use client'

import { useEffect, useRef, useState } from 'react'
import type { MediaAccept } from '@norav/content-schema'
import type { MediaKindFilter } from '@/lib/media-query'
import { Dialog } from '../ui/Dialog'
import { LoadFailed } from '../ui/feedback'
import { SearchIcon, UploadIcon } from '../ui/icons'
import { MediaGrid } from './MediaGrid'
import { UploadQueue } from './UploadQueue'
import { useMediaList, useUploadQueue, type MediaItem } from './use-media'

/**
 * The library, opened from a field to choose one file. A field that accepts one
 * kind (a video, a picture, a document) lists only that kind, and every other
 * field images or documents: a clip chosen for an image field would render as
 * a broken picture. Search
 * runs on the server, so every file can be found, not the first page.
 * Looking after files happens on Media.
 */
const ACCEPT_TITLE: Record<MediaAccept, string> = {
  image: 'Choose a picture',
  video: 'Choose a video',
  document: 'Choose a document',
}

export function MediaPicker({
  accept,
  title,
  onSelect,
  onClose,
}: {
  /** The one kind the field takes, such as `video` for a clip or `image` for a poster. Otherwise images or documents. */
  accept?: MediaAccept
  title?: string
  onSelect: (item: MediaItem) => void
  onClose: () => void
}) {
  const [search, setSearch] = useState('')
  const [q, setQ] = useState('')
  const [kind, setKind] = useState<MediaKindFilter>(accept ?? 'image')
  const list = useMediaList({ status: 'library', kind, q })
  const queue = useUploadQueue(list.storage, () => void list.reload())
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => setQ(search.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [search])

  const items = list.items
  // The file input sits outside the dialog, so the dialog's focus starts on a control a person can use.
  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={kind === 'video' ? 'video/mp4,video/webm' : kind === 'image' ? 'image/*' : 'application/pdf'}
        multiple
        hidden
        onChange={(event) => {
          queue.add(event.target.files)
          event.target.value = ''
        }}
      />
      <Dialog
        title={title ?? (accept ? ACCEPT_TITLE[accept] : 'Choose a file')}
        subtitle="From the media library. Uploading here adds to it."
        wide
        onClose={onClose}
        footer={
          <>
            <button type="button" className="btn btn-outline" disabled={queue.busy} onClick={() => inputRef.current?.click()}>
              <UploadIcon />
              {queue.busy ? 'Uploading…' : 'Upload'}
            </button>
            <span className="spacer" />
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
          </>
        }
      >
        <div className="grid gap-4">
          {list.error && <LoadFailed message={list.error} onRetry={() => void list.reload()} />}
          <div className="flex flex-wrap items-center gap-3">
            {!accept && (
              <div className="segmented" role="group" aria-label="Show">
                {(['image', 'document'] as const).map((option) => (
                  <button key={option} type="button" aria-pressed={kind === option} onClick={() => setKind(option)}>
                    {option === 'image' ? 'Images' : 'Documents'}
                    <span className="segmented-count">{list.counts?.[option] ?? ''}</span>
                  </button>
                ))}
              </div>
            )}
            <label className="relative ml-auto block w-full sm:w-64">
              <span className="sr-only">Search names, alt text, captions and tags</span>
              <SearchIcon className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-tertiary-muted" />
              <input
                className="input pl-9"
                type="search"
                placeholder="Search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
          </div>
          <UploadQueue jobs={queue.jobs} onRetry={queue.retry} onDismiss={queue.dismiss} onClear={queue.clearFinished} />
          {!items ? (
            !list.error && (
              <div className="media-grid" aria-busy="true">
                {Array.from({ length: 6 }, (_, index) => (
                  <div key={index} className="skeleton" style={{ aspectRatio: '4 / 3.6' }} />
                ))}
              </div>
            )
          ) : items.length === 0 ? (
            <div className="empty">
              <h2>{q ? 'Nothing matches' : kind === 'video' ? 'No videos yet' : kind === 'image' ? 'No images yet' : 'No documents yet'}</h2>
              <p>
                {q
                  ? 'Try another word, or clear the search.'
                  : kind === 'video'
                    ? 'Upload an mp4 or webm, up to 50 MB.'
                    : 'Upload one, up to 12 MB.'}
              </p>
            </div>
          ) : (
            <>
              <MediaGrid items={items} onPick={onSelect} showUse={false} />
              {list.hasMore && (
                <button type="button" className="btn btn-outline justify-self-center" disabled={list.loading} onClick={() => void list.loadMore()}>
                  Show more · {list.total - items.length} left
                </button>
              )}
            </>
          )}
        </div>
      </Dialog>
    </>
  )
}
