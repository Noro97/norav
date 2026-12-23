import { useEffect, useRef, type KeyboardEvent } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import type { Locale } from '@norav/content-schema/locales'
import { useContent } from '@/content/ContentProvider'
import { useModalChrome } from '@/hooks/useModalChrome'
import { ICON_BUTTON as CONTROL } from '@/components/ui/button'

export interface LightboxPicture {
  image: string
  alt: string
  caption: string
}

// Kept in this chunk rather than the shared dictionary, which every page loads before anyone opens a picture.
const WORDS: Record<
  Locale,
  { close: string; previous: string; next: string; count: (index: number, total: number) => string }
> = {
  en: {
    close: 'Close',
    previous: 'Previous picture',
    next: 'Next picture',
    count: (index, total) => `${index} of ${total}`,
  },
  ru: {
    close: 'Закрыть',
    previous: 'Предыдущее изображение',
    next: 'Следующее изображение',
    count: (index, total) => `${index} из ${total}`,
  },
}

// The browser gives a dialog a margin and a size of its own. Undone inline, where only the
// lightbox's chunk carries it, rather than in the stylesheet every page inlines.
const FULL_SCREEN = { maxWidth: 'none', maxHeight: 'none' } as const

/**
 * A gallery's pictures one at a time, as large as the screen allows. Its own chunk, fetched the
 * first time a picture is opened, so no page pays for it before then. The browser's modal dialog
 * holds focus inside and closes on Escape; the arrow keys step through. The gallery puts focus
 * back on the picture that opened it.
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
  const words = WORDS[useContent().locale]
  const ref = useRef<HTMLDialogElement>(null)
  useModalChrome(onClose)

  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal()
      else dialog.setAttribute('open', '')
    }
    // A browser's modal moves focus inside; where one doesn't, the close button takes it.
    if (dialog && !dialog.contains(document.activeElement)) dialog.querySelector('button')?.focus()
  }, [])

  const picture = pictures[index]
  if (!picture) return null
  const last = pictures.length - 1
  const step = (direction: 1 | -1) => {
    onIndex(Math.min(last, Math.max(0, index + direction)))
  }

  const onKeyDown = (event: KeyboardEvent) => {
    // With a modifier the arrows are the browser's: Alt+Left goes back a page.
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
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
      className="fixed inset-0 m-0 h-full w-full bg-tertiary-shade p-0 text-tertiary-ink"
    >
      {/* The ground is solid black: with no blur, the page behind read through a screenshot and its caption. The layout is inside: a `display` on the dialog itself would show it before it opens. */}
      <div className="flex h-full flex-col gap-4 px-gutter-x py-4">
        <div className="flex items-center justify-between gap-4">
          <p className="font-mono text-caption text-tertiary-muted" aria-live="polite">
            {words.count(index + 1, pictures.length)}
          </p>
          <button type="button" className={CONTROL} aria-label={words.close} onClick={onClose}>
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
            <figcaption className="max-w-[39.44em] text-center text-body-small text-pretty text-tertiary-muted">
              {picture.caption}
            </figcaption>
          )}
        </figure>
        {pictures.length > 1 && (
          <div className="flex justify-center gap-3">
            <button
              type="button"
              className={CONTROL}
              aria-label={words.previous}
              aria-disabled={index === 0}
              onClick={() => step(-1)}
            >
              <ChevronLeft size={20} aria-hidden="true" />
            </button>
            <button
              type="button"
              className={CONTROL}
              aria-label={words.next}
              aria-disabled={index === last}
              onClick={() => step(1)}
            >
              <ChevronRight size={20} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </dialog>
  )
}
