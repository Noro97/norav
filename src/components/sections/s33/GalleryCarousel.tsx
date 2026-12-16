import { useEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { PageGrid } from '@/components/layout/PageGrid'
import { SiteLink } from '@/components/navigation/SiteLink'
import { ICON_BUTTON } from '@/components/ui/button'
import { useContent } from '@/content/ContentProvider'
import { cardSrcSet } from '@/content/figure-frame'
import { focusBeside, focusStyle } from '@/content/focus'
import { useReducedMotion } from '@/hooks/useReducedMotion'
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
/** About as long as a smooth scroll takes: arrow presses inside it add up rather than repeat. */
const AIM_MS = 700

/** Where the list scrolls to put a slide at the column's left edge, as the first one starts. */
function offsetOf(list: HTMLElement, index: number): number {
  const slides = list.children
  const first = slides[0] as HTMLElement | undefined
  const slide = slides[index] as HTMLElement | undefined
  return first && slide ? slide.offsetLeft - first.offsetLeft : 0
}

/** The slide at the column's left edge, or the last one once the list can scroll no further. */
function currentOf(list: HTMLElement): number {
  const count = list.children.length
  const overflows = list.scrollWidth > list.clientWidth
  if (overflows && list.scrollLeft >= list.scrollWidth - list.clientWidth - 2) return count - 1
  let nearest = 0
  for (let index = 1; index < count; index += 1) {
    const distance = Math.abs(offsetOf(list, index) - list.scrollLeft)
    if (distance < Math.abs(offsetOf(list, nearest) - list.scrollLeft)) nearest = index
  }
  return nearest
}

/** Which slide is at the column's edge, read as the list scrolls, once a frame. */
function useCurrent(track: RefObject<HTMLUListElement | null>): number {
  const [current, setCurrent] = useState(0)
  useEffect(() => {
    const list = track.current
    if (!list) return
    let frame = 0
    const onScroll = () => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        setCurrent(currentOf(list))
      })
    }
    list.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      list.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(frame)
    }
  }, [track])
  return current
}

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
  const reduced = useReducedMotion()
  const track = useRef<HTMLUListElement>(null)
  const previous = useRef<HTMLButtonElement>(null)
  const next = useRef<HTMLButtonElement>(null)
  const current = useCurrent(track)
  const lightbox = useLightbox()
  const last = pictures.length - 1
  // Where the last press sent the list, while it is still on its way there.
  const aim = useRef<{ index: number; timer: number } | null>(null)
  useEffect(() => () => window.clearTimeout(aim.current?.timer), [])

  const go = (direction: 1 | -1) => {
    const list = track.current
    if (!list || typeof list.scrollTo !== 'function') return
    const to = Math.min(last, Math.max(0, (aim.current?.index ?? current) + direction))
    window.clearTimeout(aim.current?.timer)
    aim.current = { index: to, timer: window.setTimeout(() => (aim.current = null), AIM_MS) }
    // The arrow that reaches an end is disabled there, which would drop focus to the page.
    const ending = direction === 1 ? next.current : previous.current
    if ((to === 0 || to === last) && ending === document.activeElement) (direction === 1 ? previous : next).current?.focus()
    list.scrollTo({ left: offsetOf(list, to), behavior: reduced ? 'auto' : 'smooth' })
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    go(event.key === 'ArrowRight' ? 1 : -1)
  }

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
            <p className="font-mono text-caption text-tertiary-muted" aria-live="polite">
              {current + 1} / {pictures.length}
            </p>
            <div className="flex gap-3">
              <button
                ref={previous}
                type="button"
                className={ICON_BUTTON}
                aria-label={words.previous}
                disabled={current === 0}
                onClick={() => go(-1)}
              >
                <ChevronLeft size={20} aria-hidden="true" />
              </button>
              <button
                ref={next}
                type="button"
                className={ICON_BUTTON}
                aria-label={words.next}
                disabled={current === last}
                onClick={() => go(1)}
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
