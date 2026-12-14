import { useEffect, useRef, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useModalChrome } from '@/hooks/useModalChrome'

export interface LightboxPicture {
  image: string
  alt: string
  caption: string
}

const CONTROL =
  'press inline-flex h-12 w-12 items-center justify-center rounded-md border border-tertiary-ink/40 text-tertiary-ink transition-colors duration-quick hover:border-tertiary-ink hover:bg-tertiary-ink/[0.06] disabled:opacity-40'

// The browser gives a dialog a margin and a size of its own. Undone inline, where only the
// lightbox's chunk carries it, rather than in the stylesheet every page inlines.
const FULL_SCREEN = { maxWidth: 'none', maxHeight: 'none' } as const

/**
 * A gallery's pictures one at a time, as large as the screen allows. Its own chunk, fetched the
 * first time a picture is opened, so no page pays for it before then. The browser's modal dialog
 * holds focus inside and closes on Escape; the arrow keys step through, and focus goes back to
 * the picture that opened it.
 */
export function Lightbox({
  pictures,
  index,
  onIndex,
  onClose,
}: {
  pictures: readonly LightboxPicture[]
  index: number
  onIndex: (next: number) => void
  onClose: () => void
}) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDialogElement>(null)
  useModalChrome(onClose)

  useEffect(() => {
    const dialog = ref.current
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    if (dialog && !dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal()
      else dialog.setAttribute('open', '')
    }
    // A browser's modal moves focus inside; where one doesn't, the close button takes it.
    if (dialog && !dialog.contains(document.activeElement)) dialog.querySelector('button')?.focus()
    return () => opener?.focus()
  }, [])

  const picture = pictures[index]
  if (!picture) return null
  const last = pictures.length - 1
  const step = (direction: 1 | -1) => onIndex(Math.min(last, Math.max(0, index + direction)))

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowLeft') step(-1)
    else if (event.key === 'ArrowRight') step(1)
  }

  return (
    <dialog
      ref={ref}
      aria-label={picture.alt}
      onKeyDown={onKeyDown}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      style={FULL_SCREEN}
      className="fixed inset-0 m-0 flex h-full w-full flex-col gap-4 bg-tertiary-shade/80 px-gutter-x py-4 text-tertiary-ink backdrop-blur-md"
    >
      <div className="flex items-center justify-between gap-4">
        <p className="font-mono text-caption text-tertiary-muted" aria-live="polite">
          {t('lightbox.count', { index: index + 1, total: pictures.length })}
        </p>
        <button type="button" className={CONTROL} aria-label={t('lightbox.close')} onClick={onClose}>
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      <figure className="flex flex-1 flex-col items-center justify-center gap-4" style={{ minHeight: 0 }}>
        <img
          src={picture.image}
          alt={picture.alt}
          className="max-w-full flex-1 rounded-lg object-contain"
          style={{ minHeight: 0 }}
        />
        {picture.caption && (
          <figcaption className="max-w-[35.96em] text-center text-body-small text-pretty text-tertiary-muted">
            {picture.caption}
          </figcaption>
        )}
      </figure>
      {pictures.length > 1 && (
        <div className="flex justify-center gap-3">
          <button
            type="button"
            className={CONTROL}
            aria-label={t('lightbox.previous')}
            disabled={index === 0}
            onClick={() => step(-1)}
          >
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={CONTROL}
            aria-label={t('lightbox.next')}
            disabled={index === last}
            onClick={() => step(1)}
          >
            <ChevronRight size={20} aria-hidden="true" />
          </button>
        </div>
      )}
    </dialog>
  )
}
