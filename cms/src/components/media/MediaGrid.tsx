'use client'

import { fileSize } from '@/lib/format'
import { CheckIcon } from '../ui/icons'
import { focusOf, mediaKind, mediaName, type MediaItem } from './use-media'

/**
 * A picture of the file: the image itself, cropped where its focal point says
 * when the frame crops; a video's poster from the library, else its first
 * frame; or what kind of document it is.
 */
export function MediaPreview({ item, cover }: { item: MediaItem; cover?: boolean }) {
  const kind = mediaKind(item)
  const focus = cover ? focusOf(item) : undefined
  return (
    <span className={`media-frame ${cover ? 'media-frame-cover' : ''}`}>
      {kind === 'video' && item.poster_id ? (
        <img src={`/api/admin/media/${item.poster_id}/file`} alt="" loading="lazy" decoding="async" />
      ) : kind === 'video' ? (
        <video src={item.url} preload="metadata" muted playsInline />
      ) : kind === 'image' ? (
        <img src={item.url} alt="" loading="lazy" decoding="async" style={focus ? { objectPosition: focus } : undefined} />
      ) : (
        <span className="media-doc">{item.mime.split('/').pop()?.toUpperCase()}</span>
      )}
      {kind === 'video' && <span className="media-kind mono">Video</span>}
    </span>
  )
}

export function mediaFacts(item: MediaItem): string {
  const size = item.width && item.height ? `${item.width}×${item.height}` : item.mime.replace(/^\w+\//, '')
  return item.size_bytes ? `${size}  ${fileSize(Number(item.size_bytes))}` : size
}

/** Whether nobody has described the picture in a language: what the tile's mark says. */
const undescribed = (item: MediaItem) => mediaKind(item) === 'image' && !Object.values(item.alt ?? {}).some((text) => text?.trim())

export function MediaGrid({
  items,
  selectedId,
  onPick,
  showUse = true,
  selection,
  onToggle,
}: {
  items: MediaItem[]
  selectedId?: string | null
  onPick: (item: MediaItem) => void
  /** Whether a tile says what uses it. The picker doesn't need to. */
  showUse?: boolean
  /** The files ticked for a bulk action. Present only in select mode. */
  selection?: ReadonlySet<string>
  onToggle?: (item: MediaItem, range: boolean) => void
}) {
  const selecting = Boolean(selection && onToggle)
  return (
    <ul className="media-grid" data-selecting={selecting || undefined}>
      {items.map((item) => {
        const used = item.usedBy?.length ?? 0
        const ticked = selection?.has(item.id) ?? false
        return (
          <li key={item.id} className="media-cell">
            <button
              type="button"
              className="media-tile"
              aria-pressed={selecting ? ticked : selectedId === item.id}
              aria-label={selecting ? `${ticked ? 'Untick' : 'Tick'} ${mediaName(item)}` : undefined}
              onClick={(event) => (selecting ? onToggle!(item, event.shiftKey) : onPick(item))}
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
                  <span className="flex shrink-0 items-center gap-1.5">
                    {showUse && undescribed(item) && (
                      <span className="media-flag mono" title="No alt text yet">
                        alt
                      </span>
                    )}
                    {showUse && (
                      <span
                        className={`dot ${used ? '' : 'dot-off'}`}
                        title={used ? `Used in ${used} ${used === 1 ? 'place' : 'places'}` : 'Not used'}
                      />
                    )}
                  </span>
                </span>
              </span>
              {selecting && (
                <span className="media-check" data-ticked={ticked || undefined} aria-hidden="true">
                  {ticked && <CheckIcon size={14} />}
                </span>
              )}
            </button>
          </li>
        )
      })}
    </ul>
  )
}
