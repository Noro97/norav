import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type TouchEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { CaseStudyStoryContent } from '@norav/content-schema'
import { ICON_BUTTON } from '@/components/ui/button'
import type { DeviceSlide } from './deviceSlides'

type Figure = CaseStudyStoryContent['figures'][number]

interface Device {
  src: string
  width: number
  height: number
  /**
   * The screen: a flat box in the device's own width (`cqw`), laid over the photo's glass. The
   * transform is the one that takes the box's corners to the glass's four corners, so it is
   * measured from the photo and changes only with it.
   */
  screen: CSSProperties
}

const LAPTOP: Device = {
  src: '/assets/devices/laptop-v1.webp',
  width: 1024,
  height: 814,
  screen: {
    width: '60cqw',
    height: '37.5cqw',
    transform:
      'perspective(100cqw) translate(41.16211cqw, 2.63672cqw) matrix3d(0.77192, 0.1028, 0.17148, 0, -0.17086, 1.03239, -0.02182, 0, 0, 0, 1, 0, 0, 0, 0, 1)',
  },
}

const PHONE: Device = {
  src: '/assets/devices/phone-v1.webp',
  width: 588,
  height: 888,
  screen: {
    width: '60cqw',
    height: '129.92cqw',
    borderRadius: '8.4cqw',
    transform:
      'perspective(100cqw) translate(4.57638cqw, 5.93383cqw) matrix3d(0.96762, -0.06353, -0.09611, 0, 0.30717, 1.04694, 0.02669, 0, 0, 0, 1, 0, 0, 0, 0, 1)',
  },
}

// This file styles inline what only it uses: every page carries the stylesheet, and that has no room left.

/** The phone's status bar, which a capture of a page doesn't have. The capture starts under it. */
const STATUS_BAR = '8.2cqw'
/** A laptop with no phone beside it: the whole row, but no taller than leaves the page's first screen its words and numbers. */
const LAPTOP_ALONE = 'min(100%, max(70svh, 30rem))'
/** How close the devices come before the slides on either side are fetched too. */
const PRELOAD_MARGIN = '600px'
/** How far a finger travels before it's a swipe. */
const SWIPE = 40

interface ScreenProps {
  device: Device
  figures: readonly (Figure | undefined)[]
  current: number
  /** Fetch the neighbours of the current slide, so a press slides in a picture and not a blank. */
  isNear: boolean
  /** The devices are on the first screen, so they and the first slide don't wait for a scroll. */
  isOpening: boolean
  onOpen: (slide: number, from: HTMLElement) => void
  /** The share of the row the device takes. */
  width: string
}

/** A device with every slide's capture in a row behind its glass, moved along to the current one. */
function DeviceScreen({ device, figures, current, isNear, isOpening, onOpen, width }: ScreenProps) {
  const isPhone = device === PHONE
  return (
    <div className="relative" style={{ width, containerType: 'inline-size', aspectRatio: `${device.width} / ${device.height}` }}>
      <img src={device.src} alt="" width={device.width} height={device.height} loading={isOpening ? 'eager' : 'lazy'} decoding="async" className="absolute inset-0 h-full w-full" />
      {/* Clipped, not hidden: a hidden box still scrolls from code, and the slides would stop halfway. */}
      <div className="absolute top-0 left-0 bg-tertiary-shade" style={{ overflow: 'clip', transformOrigin: '0 0', ...device.screen }}>
        <div
          className="flex h-full transition-transform duration-slow ease-arrive"
          style={{ transform: `translateX(${-100 * current}%)` }}
        >
          {figures.map((figure, index) => {
            // The browser doesn't count a picture clipped by the screen as near, however close it is.
            const loading = (isOpening && index === 0) || (isNear && Math.abs(index - current) <= 1) ? 'eager' : 'lazy'
            return (
            <div key={index} className="h-full w-full shrink-0" inert={index !== current}>
              {figure && (
                <button
                  type="button"
                  aria-haspopup="dialog"
                  className="relative block h-full w-full cursor-zoom-in"
                  style={{ overflow: 'clip', outlineOffset: -4 }}
                  onClick={(event) => onOpen(index, event.currentTarget)}
                >
                  {isPhone && (
                    // The capture's own first row, stretched up behind the status bar, so the bar takes the page's colour.
                    <span className="absolute inset-x-0 top-0 overflow-hidden" style={{ height: STATUS_BAR }}>
                      <img src={figure.image} alt="" loading={loading} decoding="async" className="w-full origin-top" style={{ transform: 'scaleY(400)' }} />
                    </span>
                  )}
                  <img
                    src={figure.image}
                    alt={figure.alt}
                    loading={loading}
                    decoding="async"
                    className="absolute inset-x-0 w-full object-cover object-top"
                    style={isPhone ? { top: STATUS_BAR } : { top: 0, height: '100%' }}
                  />
                </button>
              )}
            </div>
            )
          })}
        </div>
        {isPhone && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 -translate-x-1/2 rounded-full bg-tertiary-shade"
            style={{ top: '1.8cqw', width: '18cqw', height: '5.2cqw' }}
          />
        )}
        {/* The glass's own shine, over every slide. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ background: 'linear-gradient(112deg, rgb(255 255 255 / 0.12), rgb(255 255 255 / 0.03) 30%, transparent 30.5%)' }}
        />
      </div>
    </div>
  )
}

interface DeviceCarouselProps {
  figures: readonly Figure[]
  slides: readonly DeviceSlide[]
  /** It opens the page, under the title. */
  isOpening?: boolean
  /** Opens a capture large, by its place in the study's figures. */
  onOpen: (figure: number, from: HTMLElement) => void
}

/**
 * A study's captures on a laptop and a phone side by side (owner, 2026-12-18). The arrows, the
 * arrow keys and a swipe move both screens at once. A study with no phone captures has the
 * laptop alone.
 */
export function DeviceCarousel({ figures, slides, isOpening = false, onOpen }: DeviceCarouselProps) {
  const { t } = useTranslation('projects')
  const [current, setCurrent] = useState(0)
  const [isNear, setIsNear] = useState(false)
  const touchStart = useRef<{ x: number; y: number } | null>(null)
  const root = useRef<HTMLElement>(null)
  const previous = useRef<HTMLButtonElement>(null)
  const next = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!root.current) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        setIsNear(true)
        observer.disconnect()
      },
      { rootMargin: PRELOAD_MARGIN },
    )
    const devices = root.current
    const watch = () => observer.observe(devices)
    // Devices on the first screen are near at once, and the next slide shouldn't race the page's own files.
    if (document.readyState === 'complete') watch()
    else window.addEventListener('load', watch, { once: true })
    return () => {
      window.removeEventListener('load', watch)
      observer.disconnect()
    }
  }, [])

  const last = slides.length - 1
  const step = (direction: 1 | -1) => setCurrent((index) => Math.min(last, Math.max(0, index + direction)))
  const hasPhone = slides.some((slide) => slide.phone !== undefined)

  const onKeyDown = (event: KeyboardEvent) => {
    // With a modifier the arrows are the browser's: Alt+Left goes back a page.
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const direction = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    const target = current + direction
    if (direction === 0 || target < 0 || target > last) return
    // A capture that slides away can't hold focus, so the arrow for that way takes it.
    const arrow = direction === 1 ? next.current : previous.current
    arrow?.focus({ preventScroll: true })
    step(direction)
  }
  const onTouchStart = (event: TouchEvent) => {
    const [touch, second] = [event.touches[0], event.touches[1]]
    touchStart.current = touch && !second ? { x: touch.clientX, y: touch.clientY } : null
  }
  const onTouchEnd = (event: TouchEvent) => {
    const start = touchStart.current
    const end = event.changedTouches[0]
    touchStart.current = null
    if (!start || !end) return
    const across = end.clientX - start.x
    // A thumb scrolling the page drifts sideways too, so only a mostly level movement counts.
    if (Math.abs(across) > SWIPE && Math.abs(across) > Math.abs(end.clientY - start.y)) step(across < 0 ? 1 : -1)
  }

  return (
    <figure ref={root} className="story-part min-w-0" onKeyDown={onKeyDown}>
      <div
        className="mx-auto flex items-center justify-center"
        style={{ gap: '3%', maxWidth: '135svh', touchAction: 'pan-y pinch-zoom' }}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        onTouchCancel={() => {
          touchStart.current = null
        }}
      >
        <DeviceScreen
          device={LAPTOP}
          figures={slides.map((slide) => figures[slide.desktop])}
          current={current}
          isNear={isNear}
          isOpening={isOpening}
          onOpen={(slide, from) => onOpen(slides[slide]!.desktop, from)}
          width={hasPhone ? '68%' : LAPTOP_ALONE}
        />
        {hasPhone && (
          <DeviceScreen
            device={PHONE}
            figures={slides.map((slide) => (slide.phone === undefined ? undefined : figures[slide.phone]))}
            current={current}
            isNear={isNear}
            isOpening={isOpening}
            onOpen={(slide, from) => onOpen(slides[slide]!.phone!, from)}
            width="29%"
          />
        )}
      </div>

      <div className="mt-8 flex items-start justify-between gap-6">
        {/* Every caption holds the same place, so a longer one doesn't move the page as it comes. */}
        <figcaption className="grid max-w-[39.44em] text-caption text-tertiary-muted">
          {slides.map((slide, index) => (
            <span key={slide.desktop} className={index === current ? undefined : 'invisible'} style={{ gridArea: '1 / 1' }}>
              {figures[slide.desktop]?.caption}
            </span>
          ))}
        </figcaption>
        {slides.length > 1 && (
          <div className="flex shrink-0 items-center gap-3">
            <span className="font-mono text-caption text-tertiary-muted" aria-live="polite">
              {t('caseStudy.slide', { index: current + 1, total: slides.length })}
            </span>
            <button ref={previous} type="button" className={ICON_BUTTON} aria-label={t('caseStudy.previous')} aria-disabled={current === 0} onClick={() => step(-1)}>
              <ChevronLeft size={20} aria-hidden="true" />
            </button>
            <button ref={next} type="button" className={ICON_BUTTON} aria-label={t('caseStudy.next')} aria-disabled={current === last} onClick={() => step(1)}>
              <ChevronRight size={20} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </figure>
  )
}
