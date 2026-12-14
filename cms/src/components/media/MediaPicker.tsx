'use client'

import { useMemo, useRef, useState } from 'react'
import type { MediaAccept } from '@norav/content-schema'
import { Dialog } from '../ui/Dialog'
import { Notice } from '../ui/feedback'
import { SearchIcon, UploadIcon } from '../ui/icons'
import { MediaGrid } from './MediaGrid'
import { mediaKind, mediaName, useMediaLibrary, type MediaItem } from './use-media'

/**
 * The library, opened from a field to choose one file. A video field lists the
 * videos and every other field the rest: a clip chosen for an image field
 * would render as a broken picture. Looking after files happens on Media.
 */
export function MediaPicker({
  accept,
  onSelect,
  onClose,
}: {
  accept?: MediaAccept
  onSelect: (item: MediaItem) => void
  onClose: () => void
}) {
  const { items, error, upload, add } = useMediaLibrary()
  const [query, setQuery] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return (items ?? []).filter(
      (item) =>
        (accept ? mediaKind(item) === accept : mediaKind(item) !== 'video') &&
        (!needle || mediaName(item).toLowerCase().includes(needle)),
    )
  }, [items, accept, query])

  return (
    <Dialog
      title={accept === 'video' ? 'Choose a video' : accept === 'image' ? 'Choose a picture' : accept === 'document' ? 'Choose a document' : 'Choose a file'}
      subtitle="From the media library. Uploading here adds to it."
      wide
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className="btn btn-outline"
            disabled={upload !== null}
            onClick={() => inputRef.current?.click()}
          >
            <UploadIcon />
            {upload ? `Uploading ${upload.percent}%` : 'Upload'}
          </button>
          <span className="spacer" />
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
        </>
      }
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept === 'video' ? 'video/mp4,video/webm' : accept === 'image' ? 'image/*' : accept === 'document' ? 'application/pdf' : 'image/*,application/pdf'}
        multiple
        hidden
        onChange={(event) => {
          void add(event.target.files)
          event.target.value = ''
        }}
      />

      <div className="grid gap-4">
        {error && <Notice kind="err">{error}</Notice>}
        {(items?.length ?? 0) > 8 && (
          <label className="relative block">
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
        )}
        {!items ? (
          <div className="media-grid" aria-busy="true">
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="skeleton" style={{ aspectRatio: '4 / 3.6' }} />
            ))}
          </div>
        ) : shown.length === 0 ? (
          <div className="empty">
            <h2>{query ? 'Nothing matches' : accept === 'video' ? 'No videos yet' : 'No files yet'}</h2>
            <p>
              {query
                ? 'Try another word, or clear the search.'
                : accept === 'video'
                  ? 'Upload an mp4 or webm, up to 50 MB.'
                  : 'Upload an image or a PDF, up to 12 MB.'}
            </p>
          </div>
        ) : (
          <MediaGrid items={shown} onPick={onSelect} showUse={false} />
        )}
      </div>
    </Dialog>
  )
}
