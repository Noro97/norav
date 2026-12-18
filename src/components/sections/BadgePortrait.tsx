import { useEffect, useId, useRef, useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { NORAV_LOGO } from '@norav/content-schema/brand'
import { Logo } from '@/components/brand/Logo'
import { CLAMPED, MARKS, startBadgeMotion, type BadgeMotion } from '@/components/sections/badge-motion'
import { useInView } from '@/hooks/useInView'
import type { PortraitPhoto } from '@/content/portrait'
import { createMatrixRain } from '@/lib/matrix-rain'
import styles from './badge-portrait.css?inline'

interface BadgePortraitProps {
  photo: PortraitPhoto
  sizes: string
  alt: string
  style?: CSSProperties
}

/** The strap before anything moves: straight up from the ring, past the top of the page. */
const HANGING = `M0 -600L0 ${-CLAMPED}`
const STRAP_LAYERS = ['badge-strap-edge', 'badge-strap-band'] as const
/** The mark's size on the strap: the wordmark, turned to run along it. */
const MARK_WIDTH = 22
const MARK_HEIGHT = MARK_WIDTH / NORAV_LOGO.aspectRatio

/**
 * About's portrait as a badge on a strap (owner, 2026-12-19), after React Bits' Lanyard, with no
 * three.js: the badge is the page's own photo, turned in CSS, and `badge-motion.ts` swings it. It can
 * be dragged and thrown, and a click, Space or Enter turns it over. The back has the portrait's second
 * photo, where it has one, with digital rain behind him (`src/lib/matrix-rain.ts`). The page has it
 * hanging still from the first paint; the second photo loads after that.
 */
export function BadgePortrait({ photo, sizes, alt, style }: BadgePortraitProps) {
  const { t } = useTranslation('common')
  const id = useId()
  const [stage, isInView] = useInView<HTMLDivElement>()
  const card = useRef<HTMLDivElement>(null)
  const handle = useRef<HTMLButtonElement>(null)
  const clamp = useRef<SVGGElement>(null)
  const drawing = useRef<SVGSVGElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const motion = useRef<BadgeMotion>(undefined)
  const rain = useRef<(isShown: boolean) => void>(undefined)
  const [isTurned, setIsTurned] = useState(false)
  const [isReady, setIsReady] = useState(false)
  const { back } = photo

  useEffect(() => {
    if (!stage.current || !card.current || !handle.current || !clamp.current || !drawing.current) return
    const started = startBadgeMotion({
      stage: stage.current,
      card: card.current,
      handle: handle.current,
      clamp: clamp.current,
      strap: [...drawing.current.querySelectorAll<SVGPathElement>('path[data-strap]')],
      marks: [...drawing.current.querySelectorAll<SVGGElement>('g[data-mark]')],
    })
    motion.current = started
    setIsReady(true)
    return () => started.destroy()
  }, [stage])

  // Only while the back is there to see.
  useEffect(() => {
    if (!isReady || !canvas.current) return
    rain.current ??= createMatrixRain(canvas.current)
    rain.current(isTurned && isInView)
    return () => rain.current?.(false)
  }, [isReady, isTurned, isInView])

  const turnOver = () => {
    const next = !isTurned
    setIsTurned(next)
    motion.current?.show(next ? 'back' : 'front')
  }

  return (
    <div ref={stage} className="badge" data-swings="">
      {/* With the badge rather than in a file of their own, so its first paint is its final one. */}
      <style>{styles}</style>
      <svg ref={drawing} className="badge-drawing" viewBox="-50 0 100 1" aria-hidden="true" focusable="false">
        <defs>
          <symbol id={`${id}mark`} viewBox={NORAV_LOGO.viewBox}>
            {NORAV_LOGO.paths.map(
              (path, index) => path.role !== 'cut' && <path key={index} d={path.d} className={`badge-mark-${path.role}`} />,
            )}
          </symbol>
        </defs>
        {STRAP_LAYERS.map((layer) => (
          <path key={layer} data-strap="" className={layer} d={HANGING} />
        ))}
        {MARKS.map((distance) => (
          <g key={distance} data-mark="" transform={`translate(0 ${-distance})`}>
            <use
              href={`#${id}mark`}
              width={MARK_WIDTH}
              height={MARK_HEIGHT}
              x={-MARK_WIDTH / 2}
              y={-MARK_HEIGHT / 2}
              transform="rotate(-90)"
            />
          </g>
        ))}
      </svg>

      <div ref={card} className="badge-card" data-side="front">
        <div className="badge-face">
          <Logo className="badge-logo" />
          <img
            src={photo.src}
            srcSet={photo.srcSet}
            sizes={photo.srcSet ? sizes : undefined}
            alt={alt}
            decoding="async"
            fetchPriority="low"
            draggable={false}
            style={style}
          />
        </div>
        <div className="badge-face badge-back" aria-hidden="true">
          <Logo className="badge-logo" />
          {back && isReady && (
            <>
              <img src={back.src} srcSet={back.srcSet} sizes={sizes} alt="" decoding="async" fetchPriority="low" draggable={false} />
              <canvas
                ref={canvas}
                style={{ WebkitMaskImage: `url(${back.backdrop})`, maskImage: `url(${back.backdrop})` }}
              />
            </>
          )}
        </div>
        <button ref={handle} type="button" className="badge-handle" aria-label={t('badge.turn')} aria-pressed={isTurned} onClick={turnOver} />
      </div>

      <svg className="badge-drawing" viewBox="-50 0 100 1" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id={`${id}metal`} x1="0" y1="0" x2="0" y2="1">
            <stop className="badge-metal-light" offset="0" />
            <stop className="badge-metal-mid" offset="0.45" />
            <stop className="badge-metal-dark" offset="0.55" />
            <stop className="badge-metal-edge" offset="1" />
          </linearGradient>
        </defs>
        <g ref={clamp}>
          <ellipse className="badge-ring" cx="0" cy="5.6" rx="4.2" ry="6.2" stroke={`url(#${id}metal)`} />
          <circle className="badge-ring" cx="0" cy="-1.6" r="2.3" stroke={`url(#${id}metal)`} />
          <rect x="-8.6" y="-12.4" width="17.2" height="9.2" rx="1.8" fill={`url(#${id}metal)`} />
          <rect className="badge-clamp-face" x="-7.8" y="-11.6" width="15.6" height="7.6" rx="1.2" />
        </g>
      </svg>
    </div>
  )
}
