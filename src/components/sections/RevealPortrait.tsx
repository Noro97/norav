import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { PortraitPhoto } from '@/content/portrait'
import { createMatrixRain } from '@/lib/matrix-rain'
import { initRevealCard } from '@/lib/reveal-card'
import './reveal-portrait.css'

interface RevealPortraitProps {
  photo: PortraitPhoto
  sizes: string
  alt: string
  style?: CSSProperties
}

/** Fetches the second photo once the browser has nothing else to do, or on the first pointer or focus. */
function whenIdle(callback: () => void): () => void {
  // Safari has no idle callback.
  const idle = window.requestIdleCallback as Window['requestIdleCallback'] | undefined
  if (idle) {
    const id = idle(callback, { timeout: 4000 })
    return () => window.cancelIdleCallback(id)
  }
  const id = setTimeout(callback, 2000)
  return () => clearTimeout(id)
}

/**
 * About's portrait card (owner, 2026-12-16): the clean photo at rest, the second one under the
 * pointer (`src/lib/reveal-card.ts`), and digital rain behind him while it is held
 * (`src/lib/matrix-rain.ts`). The card is the photo to assistive technology, named by the
 * photo's alt, and focusable so Space or Enter can open it; both photos inside are decoration. It loads
 * after the page's first paint, so it never competes with it. A photo without a pair is drawn in
 * the same frame, still.
 */
export function RevealPortrait({ photo, sizes, alt, style }: RevealPortraitProps) {
  const card = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const rain = useRef<(held: boolean) => void>(undefined)
  const [armed, setArmed] = useState(false)
  const reveal = photo.reveal
  // The photo is a new object on each render: the effect below keeps to whether there is a pair, so a
  // render while the card is held doesn't let go of it.
  const hasReveal = Boolean(reveal)

  useEffect(() => {
    const element = card.current
    if (!element || !hasReveal) return
    const destroy = initRevealCard(element, { onHold: (held) => rain.current?.(held) })
    const arming = new AbortController()
    const arm = () => {
      setArmed(true)
      arming.abort()
    }
    for (const type of ['pointerenter', 'pointerdown', 'focus'] as const) element.addEventListener(type, arm, { signal: arming.signal })
    const cancelIdle = whenIdle(arm)
    return () => {
      destroy()
      arming.abort()
      cancelIdle()
    }
  }, [hasReveal])

  useEffect(() => {
    if (armed && canvas.current) rain.current = createMatrixRain(canvas.current)
  }, [armed])

  return (
    <div
      ref={card}
      className="reveal-card"
      data-reveal-card=""
      data-radius="0.22"
      data-aspect="1.16"
      role={reveal ? 'img' : undefined}
      aria-label={reveal ? alt : undefined}
      tabIndex={reveal ? 0 : undefined}
    >
      <img
        className="reveal-card-layer reveal-card-base"
        src={photo.src}
        srcSet={photo.srcSet}
        sizes={photo.srcSet ? sizes : undefined}
        alt={reveal ? '' : alt}
        decoding="async"
        fetchPriority="low"
        draggable={false}
        style={style}
      />
      {reveal && armed && (
        <img
          className="reveal-card-layer reveal-card-reveal"
          src={reveal.src}
          srcSet={reveal.srcSet}
          sizes={sizes}
          alt=""
          aria-hidden="true"
          decoding="async"
          draggable={false}
        />
      )}
      {reveal && armed && (
        <div className="reveal-card-layer reveal-card-reveal" aria-hidden="true">
          <canvas
            ref={canvas}
            className="reveal-card-layer reveal-card-rain"
            style={{ WebkitMaskImage: `url(${reveal.backdrop})`, maskImage: `url(${reveal.backdrop})` }}
          />
        </div>
      )}
      {reveal && <div className="reveal-card-layer reveal-card-aura" aria-hidden="true" />}
      <div className="reveal-card-frame" aria-hidden="true" />
    </div>
  )
}
