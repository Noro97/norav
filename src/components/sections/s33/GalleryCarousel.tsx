import { ChevronLeft, ChevronRight } from 'lucide-react'
import { PageGrid } from '@/components/layout/PageGrid'
import { SiteLink } from '@/components/navigation/SiteLink'
import { ICON_BUTTON } from '@/components/ui/button'
import { useContent } from '@/content/ContentProvider'
import { cardSrcSet } from '@/content/figure-frame'
import { focusBeside, focusStyle } from '@/content/focus'
import { useSnapTrack } from '@/hooks/useSnapTrack'
import type { GalleryContent, Locale } from '@norav/content-schema'
import { LazyLightbox, useLightbox } from '../composer/LazyLightbox'
import { FRAME, IMAGE } from './galleryFrame'

type Picture = GalleryContent['images'][number]

// The arrows' names, the owner's words (2026-12-16). The count is numbers only.
const WORDS: Record<Locale, { previous: string; next: string }> = {
  en: { previous: 'Previous screenshot', next: 'Next screenshot' },
  ru: { previous: 'Предыдущий скриншот', next: 'Следующий скриншот' },
}

/** As wide as the column, but no taller than 65 % of the screen at 16:10, so the next one shows. */
const SLIDE = 'w-[82vw] max-w-[min(104svh,82rem)] shrink-0 snap-start'
const SLIDE_SIZES = '(min-width: 1024px) 940px, 82vw'

function Slide({ picture, onOpen }: { picture: Picture; onOpen: (from: HTMLElement) => void }) {
  const srcSet = cardSrcSet(picture.image)
  return (
    <figure>
      <button
        type="button"
        aria-haspopup="dialog"
        className={`${FRAME} aspect-[16/10] w-full`}
        onClick={(event) => onOpen(event.currentTarget)}
      >
        <img
          src={picture.image}
          srcSet={srcSet}
          sizes={srcSet ? SLIDE_SIZES : undefined}
          alt={picture.alt}
          loading="lazy"
          decoding="async"
          style={focusStyle(focusBeside(picture, 'image'))}
          className={IMAGE}
        />
      </button>
      {/* Under the picture, not over it, so it hides none of the screen; a linked one opens its case. */}
      {picture.caption && (
        <figcaption className="mt-3 text-body-small text-pretty text-tertiary-muted">
          {picture.href ? (
            <SiteLink href={picture.href} className="underline-offset-4 hover:text-tertiary-ink hover:underline">
              {picture.caption}
            </SiteLink>
          ) : (
            picture.caption
          )}
        </figcaption>
      )}
    </figure>
  )
}

/**
 * A gallery's `strip`: one screenshot at a time at the column's edge, the next showing beside it,
 * with arrows and a count under them (owner, 2026-12-16). It scrolls and snaps by itself, so a
 * finger, a trackpad and the keyboard move it with no script; the arrows and the count come with
 * the script. A picture opens large in the lightbox. Nothing moves on its own.
 */
export function GalleryCarousel({ pictures, label }: { pictures: readonly Picture[]; label: string }) {
  const words = WORDS[useContent().locale]
  const { track, current, step, onKeyDown } = useSnapTrack(pictures.length)
  const lightbox = useLightbox()
  const last = pictures.length - 1

  const lightboxPictures = pictures.map(({ image, alt, caption }) => ({ image, alt, caption: caption ?? '' }))

  return (
    <>
      <div className="page-grid">
        <ul
          ref={track}
          tabIndex={0}
          aria-label={label}
          onKeyDown={onKeyDown}
          className="scrollbar-hidden relative -mx-gutter-x flex snap-x snap-mandatory scroll-px-gutter-x gap-4 overflow-x-auto px-gutter-x pb-6"
        >
          {pictures.map((picture, index) => (
            <li key={index} className={SLIDE}>
              <Slide picture={picture} onOpen={(from) => lightbox.show(index, from)} />
            </li>
          ))}
        </ul>
      </div>
      {pictures.length > 1 && (
        <PageGrid>
          <div className="flex items-center justify-between gap-4">
            <p className="font-mono text-caption text-tertiary-muted" aria-live="polite" aria-atomic="true">
              {current + 1} / {pictures.length}
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                className={ICON_BUTTON}
                aria-label={words.previous}
                aria-disabled={current === 0}
                onClick={() => step(-1)}
              >
                <ChevronLeft size={20} aria-hidden="true" />
              </button>
              <button
                type="button"
                className={ICON_BUTTON}
                aria-label={words.next}
                aria-disabled={current === last}
                onClick={() => step(1)}
              >
                <ChevronRight size={20} aria-hidden="true" />
              </button>
            </div>
          </div>
        </PageGrid>
      )}
      <LazyLightbox pictures={lightboxPictures} state={lightbox} />
    </>
  )
}
