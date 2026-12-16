import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { PortraitPhoto } from '@/content/portrait'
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
 * pointer (`src/lib/reveal-card.ts`). The card is the photo to assistive technology, named by the
 * photo's alt, and focusable so Space or Enter can open it; both photos inside are decoration. It loads
 * after the page's first paint, so it never competes with it. A photo without a pair is drawn in
 * the same frame, still.
 */
export function RevealPortrait({ photo, sizes, alt, style }: RevealPortraitProps) {
  const card = useRef<HTMLDivElement>(null)
  const [armed, setArmed] = useState(false)
  const reveal = photo.reveal

  useEffect(() => {
    const element = card.current
    if (!element || !reveal) return
    const destroy = initRevealCard(element)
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
  }, [reveal])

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
      {reveal && <div className="reveal-card-layer reveal-card-aura" aria-hidden="true" />}
      <div className="reveal-card-frame" aria-hidden="true" />
    </div>
  )
}
