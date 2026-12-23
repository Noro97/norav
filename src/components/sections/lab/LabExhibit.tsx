import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useNavigate } from 'react-router'
import { useBlock, useCollection } from '@/content/ContentProvider'
import type { BlockComponentProps } from '@/content/blocks'
import type { LabExhibitContent, LabExhibitSettings } from '@norav/content-schema'
import { LAB_INDEX_PATH, labFrameSrc, readLabMessage } from '@norav/content-schema/lab-pages'
import type { LabRow } from './LabCard'

/** What every frame may use: an exhibit's own full screen, sound and the clipboard. */
const ALLOW = 'fullscreen; autoplay; clipboard-write'

/** The exhibits that listen through the microphone. */
const LISTENS = new Set(['voice-booth', 'voice-to-text'])

/** The exhibits that watch through the camera. */
const WATCHES = new Set(['hands-free'])

const device = (feature: 'microphone' | 'camera', granted: boolean) => (granted ? feature : `${feature} 'none'`)

/**
 * The frame's `allow`. A frame from the page's own origin gets the microphone and the camera
 * unless `allow` refuses them, so each goes only to the exhibit that uses it, and every other
 * frame says `'none'`.
 */
const allowFor = (id: string) => `${ALLOW}; ${device('microphone', LISTENS.has(id))}; ${device('camera', WATCHES.has(id))}`

/**
 * How long the poster waits for the exhibit to say it has drawn once the frame has loaded.
 * A frame that never says so (an old deployment of the Lab) still shows, with its own loader.
 */
const POSTER_AT_MOST_MS = 6000

/**
 * Where the stage starts before the header's bar is measured, and in the prerendered page:
 * the bar's height with only the logo, and with the menu from 768 px.
 */
const UNDER_HEADER = 'top-12 md:top-[4.5rem]'

/**
 * Where the site's header bar ends, which the stage starts under. The bar holds the menu from
 * 768 px and only the logo below, so it is measured rather than assumed. The bar, not the
 * header: the phone menu's panel grows the header over the page, and the exhibit stays put.
 */
function useUnderHeader(): number | null {
  const [bottom, setBottom] = useState<number | null>(null)
  useEffect(() => {
    const bar = document.querySelector('[data-surface="chrome"] nav > :first-child')
    if (!bar) return
    const observer = new ResizeObserver(() => setBottom(bar.getBoundingClientRect().bottom))
    observer.observe(bar)
    return () => observer.disconnect()
  }, [])
  return bottom
}

/** The browser has no store to watch here: it only says whether this render is in a browser. */
const neverChanges = () => () => {}

/**
 * One exhibit's page, `/lab/<id>`: the exhibit itself, running in a frame from the Lab's
 * deployment in embed mode (docs/plan/lab.md, "The embed contract"), filling the window under
 * the site's header. A card opens it straight there, with no title, line or full-screen button
 * in the way (owner, 2026-12-17); the name stays as the page's heading for a screen reader, and
 * the header's Lab leads back. The frame mounts after the page is drawn, so the prerendered page
 * holds the exhibit's poster and none of the Lab's code, and the poster stays until the exhibit
 * says it has drawn.
 */
export function LabExhibit({ blockId }: BlockComponentProps) {
  const block = useBlock<LabExhibitContent, LabExhibitSettings>('lab_exhibit', blockId)
  const rows = useCollection<LabRow>('lab')
  const navigate = useNavigate()
  const frame = useRef<HTMLIFrameElement>(null)
  // The frame has no HTML to match on hydration: the prerendered page and the first render show the poster.
  const live = useSyncExternalStore(neverChanges, () => true, () => false)
  /** The exhibit whose frame has drawn: a new exhibit starts from its poster again. */
  const [drawnId, setDrawnId] = useState<string | null>(null)
  const posterTimer = useRef<number | undefined>(undefined)
  const id = block?.settings.exhibit ?? ''
  const underHeader = useUnderHeader()

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      // Only the frame on this page, from this page's origin, which the rewrite gives it.
      if (event.source !== frame.current?.contentWindow || event.origin !== window.location.origin) return
      const message = readLabMessage(event.data)
      if (message?.type === 'ready') setDrawnId(message.id)
      if (message?.type === 'back') void navigate(LAB_INDEX_PATH)
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [navigate])

  useEffect(() => () => window.clearTimeout(posterTimer.current), [])

  const onFrameLoad = () => {
    window.clearTimeout(posterTimer.current)
    posterTimer.current = window.setTimeout(() => setDrawnId(id), POSTER_AT_MOST_MS)
  }

  const row = rows.find((candidate) => candidate.slug === id)?.data
  if (!block || !row) return null
  const drawn = drawnId === id

  return (
    <section className="relative" style={{ height: '100svh' }}>
      <h1 className="sr-only">{row.title}</h1>
      <div
        className={`absolute inset-x-0 bottom-0 bg-tertiary-bg ${underHeader === null ? UNDER_HEADER : ''}`}
        style={underHeader === null ? undefined : { top: underHeader }}
      >
        {live && (
          <iframe
            ref={frame}
            key={id}
            src={labFrameSrc(id)}
            title={row.title}
            allow={allowFor(id)}
            onLoad={onFrameLoad}
            className="absolute inset-0 h-full w-full"
          />
        )}
        {!drawn && row.poster && (
          <img
            src={row.poster}
            alt=""
            width={960}
            height={600}
            decoding="async"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          />
        )}
      </div>
    </section>
  )
}
