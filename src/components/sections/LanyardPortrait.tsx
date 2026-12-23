import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { Logo } from '@/components/brand/Logo'
import type { PortraitPhoto } from '@/content/portrait'
import { acquireGL, isSoftware } from '@/gl/acquire'
import type { LanyardScene } from '@/lib/lanyard/scene'
import { canDrawHeavy } from '@/motion/canRunHeavy'
import styles from './lanyard-portrait.css?inline'

interface LanyardPortraitProps {
  photo: PortraitPhoto
  sizes: string
  alt: string
  style?: CSSProperties
}

/** Smoothed and see-through, and refused where only the processor would draw it: there the still card stays. */
const BUFFER: WebGLContextAttributes = {
  alpha: true,
  antialias: true,
  depth: true,
  failIfMajorPerformanceCaveat: true,
  powerPreference: 'high-performance',
}

async function pictureOf(src: string, srcSet?: string, sizes?: string): Promise<HTMLImageElement> {
  const image = new Image()
  if (srcSet && sizes) {
    image.sizes = sizes
    image.srcset = srcSet
  }
  image.src = src
  await image.decode()
  return image
}

/**
 * About's portrait as a badge on a strap: React Bits' Lanyard, with its own physics and light (owner,
 * 2026-12-19), in three.js, which only this page fetches and only after it has drawn. The badge drops in
 * from the side; it can be dragged, thrown, and clicked to turn over. The second photo is on its back.
 *
 * The page itself holds a still card with the same photo. It is what there is without WebGL or scripts,
 * with Save-Data on and on a weak machine, neither of which fetches three.js, and under reduced motion it stands there until the badge takes its place, hanging still.
 */
export function LanyardPortrait({ photo, sizes, alt, style }: LanyardPortraitProps) {
  const { t } = useTranslation('common')
  const slot = useRef<HTMLDivElement>(null)
  const still = useRef<HTMLImageElement>(null)
  const scene = useRef<LanyardScene>(undefined)
  const [state, setState] = useState<'waiting' | 'live' | 'still'>('waiting')
  const [isTurned, setIsTurned] = useState(false)
  const { back } = photo

  useEffect(() => {
    const place = slot.current
    const image = still.current
    const section = place?.closest('section')
    if (!place || !image || !section) return

    const canvas = document.createElement('canvas')
    canvas.className = 'lanyard-canvas'
    canvas.setAttribute('aria-hidden', 'true')
    const lease = canDrawHeavy() ? acquireGL(canvas, BUFFER) : null
    let isOver = false
    const stop = () => {
      if (isOver) return
      isOver = true
      canvas.removeEventListener('webglcontextlost', giveUp)
      scene.current?.dispose()
      scene.current = undefined
      canvas.remove()
      // Browsers keep only so many contexts, and free one late unless it is handed back.
      lease?.gl.getExtension('WEBGL_lose_context')?.loseContext()
      lease?.release()
    }
    function giveUp() {
      if (isOver) return
      stop()
      setState('still')
    }
    canvas.addEventListener('webglcontextlost', giveUp)

    const begin = async () => {
      if (!lease || isSoftware(lease.gl)) throw new Error('Nothing to draw the badge with')
      const [{ startLanyard }] = await Promise.all([
        import('@/lib/lanyard/scene'),
        image.decode(),
        document.fonts.load('500 40px "JetBrains Mono"'),
      ])
      if (isOver) return
      place.append(canvas)
      scene.current = startLanyard({
        canvas,
        context: lease.gl,
        section,
        slot: place,
        photo: image,
        isStill: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        onTurn: setIsTurned,
      })
      setState('live')
      if (!back) return
      const [picture, backdrop] = await Promise.all([pictureOf(back.src, back.srcSet, sizes), pictureOf(back.backdrop)])
      scene.current?.setBack(picture, backdrop)
    }
    // No graphics card, or a chunk or a photo that doesn't arrive, leaves what there is: the badge if it
    // hangs, else the still card.
    begin().catch(() => {
      if (!scene.current) giveUp()
    })

    return stop
    // The photo is the page's own and doesn't change while it is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div ref={slot} className="lanyard" data-state={state} data-swings="">
      {/* With the badge rather than in a file of their own, so its first paint is its final one. */}
      <style>{styles}</style>
      <div className="lanyard-still">
        <img
          ref={still}
          src={photo.src}
          srcSet={photo.srcSet}
          sizes={photo.srcSet ? sizes : undefined}
          alt={alt}
          decoding="async"
          fetchPriority="low"
          draggable={false}
          style={style}
        />
        <Logo className="lanyard-logo" />
      </div>
      {state === 'live' && (
        <button
          type="button"
          className="lanyard-turn"
          aria-label={t('badge.turn')}
          aria-pressed={isTurned}
          onClick={() => scene.current?.flip()}
          onFocus={() => scene.current?.setCalm(true)}
          onBlur={() => scene.current?.setCalm(false)}
        />
      )}
    </div>
  )
}
