'use client'

import { fileSize } from '@/lib/format'
import { mediaKind, mediaName, type MediaItem } from './use-media'

/** A picture of the file: the image itself, a still of the video, or what kind of document it is. */
export function MediaPreview({ item, cover }: { item: MediaItem; cover?: boolean }) {
  const kind = mediaKind(item)
  return (
    <span className={`media-frame ${cover ? 'media-frame-cover' : ''}`}>
      {kind === 'video' ? (
        <video src={item.url} preload="metadata" muted playsInline />
      ) : kind === 'image' ? (
        <img src={item.url} alt="" loading="lazy" decoding="async" />
      ) : (
        <span className="media-doc">{item.mime.split('/').pop()?.toUpperCase()}</span>
      )}
    </span>
  )
}

export function mediaFacts(item: MediaItem): string {
  const size = item.width && item.height ? `${item.width}×${item.height}` : item.mime.replace(/^\w+\//, '')
  return item.size_bytes ? `${size}  ${fileSize(Number(item.size_bytes))}` : size
}

export function MediaGrid({
  items,
  selectedId,
  onPick,
  showUse = true,
}: {
  items: MediaItem[]
  selectedId?: string | null
  onPick: (item: MediaItem) => void
  /** Whether a tile says what uses it. The picker doesn't need to. */
  showUse?: boolean
}) {
  return (
    <ul className="media-grid">
      {items.map((item) => {
        const used = item.usedBy?.length ?? 0
        return (
          <li key={item.id}>
            <button
              type="button"
              className="media-tile"
              aria-pressed={selectedId === item.id}
              onClick={() => onPick(item)}
            >
              <MediaPreview item={item} />
              <span className="media-caption">
                <span className="media-name" title={mediaName(item)}>
                  {mediaName(item)}
                </span>
                <span className="flex items-center justify-between gap-2">
                  <span className="mono faint truncate" style={{ fontSize: '0.6875rem' }}>
                    {mediaFacts(item)}
                  </span>
                  {showUse && (
                    <span
                      className={`dot ${used ? '' : 'dot-off'}`}
                      title={used ? `Used in ${used} ${used === 1 ? 'place' : 'places'}` : 'Not used'}
                    />
                  )}
                </span>
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
