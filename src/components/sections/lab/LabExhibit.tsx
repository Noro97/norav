import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react'
import { useNavigate } from 'react-router'
import { PageGrid } from '@/components/layout/PageGrid'
import { useBlock, useCollection } from '@/content/ContentProvider'
import type { BlockComponentProps } from '@/content/blocks'
import type { LabExhibitContent, LabExhibitSettings } from '@norav/content-schema'
import { LAB_INDEX_PATH, labFrameSrc, readLabMessage } from '@norav/content-schema/lab-pages'
import type { LabRow } from './LabCard'

/** What every frame may use: an exhibit's own full screen, sound and the clipboard. */
const ALLOW = 'fullscreen; autoplay; clipboard-write'

/** The exhibits that listen through the microphone. */
const LISTENS = new Set(['avatar'])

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
 * How long a request for full screen may go unanswered before the stage covers the window
 * instead. Some in-app browsers accept the request and never act on it.
 */
const FULL_SCREEN_WAIT_MS = 1000

/** Above the site's header, which is z-50. */
const COVER_Z = '60'

/** The smallest the stage gets, so an exhibit has room on a short screen. */
const STAGE_MIN = '28rem'

/** The browser has no store to watch here: it only says whether this render is in a browser. */
const neverChanges = () => () => {}

const BUTTON = 'inline-flex items-center gap-2 rounded-md border border-tertiary-ink/40 px-4 py-2 type-button text-tertiary-ink transition-colors duration-quick hover:border-tertiary-ink'

/**
 * Off, in the browser's full screen, or covering the window where the browser can't put
 * an element in full screen (iPhone Safari).
 */
type Screen = 'off' | 'full' | 'cover'

/**
 * Makes everything but `element` and its ancestors inert, so Tab and a screen reader stay on
 * it, and returns how to undo that.
 */
function inertAround(element: HTMLElement): () => void {
  const made: HTMLElement[] = []
  for (let node: HTMLElement | null = element; node?.parentElement; node = node.parentElement) {
    if (node === document.body) break
    for (const sibling of node.parentElement.children) {
      if (sibling !== node && sibling instanceof HTMLElement && !sibling.inert) {
        sibling.inert = true
        made.push(sibling)
      }
    }
  }
  return () => {
    for (const sibling of made) sibling.inert = false
  }
}

function useFullScreen(stage: RefObject<HTMLElement | null>) {
  const [screen, setScreen] = useState<Screen>('off')

  useEffect(() => {
    const sync = () => setScreen((now) => (document.fullscreenElement === stage.current ? 'full' : now === 'cover' ? 'cover' : 'off'))
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [stage])

  // Covering the window: the page under it holds still and out of reach, and Escape leaves,
  // from this page or from the exhibit's, which is this site's origin.
  useEffect(() => {
    const element = stage.current
    if (screen !== 'cover' || !element) return
    const root = document.documentElement
    // <main> stacks under the site's fixed header. The stage can't move out of it, since
    // moving a frame reloads it, so <main> rises over the header while the stage covers.
    const main = element.closest('main')
    const was = { overflow: root.style.overflow, zIndex: main?.style.zIndex ?? '' }
    root.style.overflow = 'hidden'
    if (main) main.style.zIndex = COVER_Z
    const restore = inertAround(element)
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setScreen('off')
    }
    const inner = element.querySelector('iframe')?.contentWindow
    document.addEventListener('keydown', onKey)
    inner?.addEventListener('keydown', onKey)
    return () => {
      root.style.overflow = was.overflow
      if (main) main.style.zIndex = was.zIndex
      restore()
      document.removeEventListener('keydown', onKey)
      inner?.removeEventListener('keydown', onKey)
    }
  }, [screen, stage])

  const enter = () => {
    const element = stage.current
    if (!element || !document.fullscreenEnabled) return setScreen('cover')
    const unanswered = window.setTimeout(() => setScreen((now) => (now === 'off' ? 'cover' : now)), FULL_SCREEN_WAIT_MS)
    element.requestFullscreen().then(
      () => window.clearTimeout(unanswered),
      () => {
        window.clearTimeout(unanswered)
        setScreen('cover')
      },
    )
  }

  const leave = useCallback(() => {
    // A refusal to leave means the browser has already left.
    if (document.fullscreenElement) document.exitFullscreen().catch(() => setScreen('off'))
    setScreen('off')
  }, [])

  return { screen, enter, leave }
}

function ExpandIcon({ out }: { out: boolean }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="h-4 w-4 fill-none stroke-current">
      <path
        d={out ? 'M6 2v4H2M10 2v4h4M6 14v-4H2M10 14v-4h4' : 'M2 6V2h4M14 6V2h-4M2 10v4h4M14 10v4h-4'}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/**
 * One exhibit's page, `/lab/<id>`: a link back to the index, the exhibit's name and line from
 * the Lab collection, and the exhibit itself, running in a frame from the Lab's deployment in
 * embed mode (docs/plan/lab.md, "The embed contract"). The header, the line and the stage fill
 * the first screen. The frame mounts after the page is drawn, so the prerendered page holds the
 * exhibit's poster and none of the Lab's code, and the poster stays until the exhibit says it
 * has drawn.
 */
export function LabExhibit({ blockId }: BlockComponentProps) {
  const block = useBlock<LabExhibitContent, LabExhibitSettings>('lab_exhibit', blockId)
  const rows = useCollection<LabRow>('lab')
  const navigate = useNavigate()
  const stage = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  // The frame has no HTML to match on hydration: the prerendered page and the first render show the poster.
  const live = useSyncExternalStore(neverChanges, () => true, () => false)
  /** The exhibit whose frame has drawn: a new exhibit starts from its poster again. */
  const [drawnId, setDrawnId] = useState<string | null>(null)
  const posterTimer = useRef<number | undefined>(undefined)
  const { screen, enter, leave } = useFullScreen(stage)
  const id = block?.settings.exhibit ?? ''
  const full = screen !== 'off'

  // Focus goes with the stage: to the button that leaves, and back to the one that entered.
  const enterButton = useRef<HTMLButtonElement>(null)
  const exitButton = useRef<HTMLButtonElement>(null)
  const wasFull = useRef(false)
  useEffect(() => {
    if (full) exitButton.current?.focus()
    else if (wasFull.current) enterButton.current?.focus()
    wasFull.current = full
  }, [full])

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      // Only the frame on this page, from this page's origin, which the rewrite gives it.
      if (event.source !== frame.current?.contentWindow || event.origin !== window.location.origin) return
      const message = readLabMessage(event.data)
      if (message?.type === 'ready') setDrawnId(message.id)
      if (message?.type === 'back') {
        leave()
        void navigate(LAB_INDEX_PATH)
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [leave, navigate])

  useEffect(() => () => window.clearTimeout(posterTimer.current), [])

  const onFrameLoad = () => {
    window.clearTimeout(posterTimer.current)
    posterTimer.current = window.setTimeout(() => setDrawnId(id), POSTER_AT_MOST_MS)
  }

  const row = rows.find((candidate) => candidate.slug === id)?.data
  if (!block || !row) return null
  const { content } = block
  const covering = screen === 'cover'
  const drawn = drawnId === id

  return (
    <section className="flex flex-col" style={{ minHeight: '100svh' }}>
      <PageGrid className="pt-20">
        {/* A plain link, which useRouterLinks routes: the index is a page of this site. */}
        <a
          href={LAB_INDEX_PATH}
          className="inline-flex items-center gap-1.5 text-body-small font-semibold text-primary-500 underline-offset-4 hover:underline"
        >
          <svg viewBox="0 0 16 16" aria-hidden="true" className="h-3.5 w-3.5 fill-none stroke-current">
            <path d="M14 8H3M7 4L3 8l4 4" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {content.backLabel}
        </a>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <h1 className="font-display text-heading-large font-black text-tertiary-ink text-balance break-words">{row.title}</h1>
          <button ref={enterButton} type="button" className={BUTTON} onClick={enter}>
            <ExpandIcon out={false} />
            {content.fullscreenLabel}
          </button>
        </div>
        <p className="mt-4 max-w-[34.8em] text-body-regular text-tertiary-ink/70 leading-relaxed">{row.line}</p>
      </PageGrid>

      <div
        ref={stage}
        role={covering ? 'dialog' : undefined}
        aria-modal={covering || undefined}
        aria-label={covering ? row.title : undefined}
        className={covering ? 'fixed inset-0 z-50 flex flex-col bg-tertiary-bg' : 'relative mt-8 flex flex-1 flex-col border-y border-tertiary-ink/10 bg-tertiary-bg'}
        style={covering ? undefined : { minHeight: STAGE_MIN }}
      >
        {full && (
          <div className="flex items-center justify-between gap-4 px-gutter-x py-2">
            <p className="label-mono">{row.title}</p>
            <button ref={exitButton} type="button" className={BUTTON} onClick={leave}>
              <ExpandIcon out />
              {content.exitLabel}
            </button>
          </div>
        )}
        <div className="relative flex-1">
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
      </div>
    </section>
  )
}
