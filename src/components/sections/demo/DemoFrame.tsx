import { Component, Suspense, lazy, useEffect, useRef, useState, useSyncExternalStore, type ComponentType, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useBlock } from '@/content/ContentProvider'
import { PageGrid } from '@/components/layout/PageGrid'
import { PAGE_TITLE, SECTION_HEADING, STACK_LINE } from '@/components/layout/section'
import { whenInView } from '@/motion/schedule'
import type { BlockComponentProps } from '@/content/blocks'
import type { CaseStudyContent, CaseStudySettings } from '@norav/content-schema'

/** What a demo is given: the call that tells its frame it has faded in over the blueprint. */
export interface DemoProps {
  onArrive?: (arrived: boolean) => void
}

/** A demo further down mounts once it's within a screen of the viewport, above or below. */
const NEAR = '100% 0px'
/** The blueprint and the demo share one cell of the stage, the demo on top. */
const CELL = { gridArea: '1 / 1' }

const neverChanges = () => () => {}

/**
 * A demo whose code fails to load, or that throws, leaves its blueprint and the page around
 * it standing. React has already reported the error by the time this renders.
 */
class KeepBlueprint extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch() {
    this.props.onFail()
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

/**
 * Over the blueprint of a demo that didn't load or broke, so the reader knows the drawing
 * isn't the demo: the page is fine, and a reload fetches the demo's code again.
 */
function DemoFailed() {
  const { t } = useTranslation('common')
  return (
    <p role="status" style={CELL} className="relative z-10 self-start justify-self-center mt-4 case-study-pill flex flex-wrap items-center gap-x-3 text-body-small text-tertiary-ink">
      {t('demo.failed')}
      <button type="button" onClick={() => location.reload()} className="font-semibold text-primary-500 underline underline-offset-4 hover:text-primary-400 transition-colors duration-quick">
        {t('demo.reload')}
      </button>
    </p>
  )
}

/** Where the demo goes: its blueprint until the demo has arrived, and the demo once it's near. */
function Stage({ type, first, Section, Blueprint }: { type: string; first?: boolean; Section: ComponentType<DemoProps>; Blueprint: ComponentType }) {
  const ref = useRef<HTMLDivElement>(null)
  // A demo needs the DOM, a clock and random numbers, so it has no HTML that would match on
  // hydration. The prerendered page and the first render in the browser show the blueprint.
  const inBrowser = useSyncExternalStore(neverChanges, () => true, () => false)
  const [near, setNear] = useState(false)
  const [arrived, setArrived] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (first) return
    const controller = new AbortController()
    void whenInView(ref.current!, NEAR, controller.signal).then(() => setNear(true))
    return () => controller.abort()
  }, [first])

  return (
    // `data-demo` is how scripts/motion-check.mjs finds the stage, to hold it to one size.
    <div ref={ref} className="grid" data-demo={type}>
      {!arrived && (
        <div aria-hidden="true" inert style={CELL}>
          <Blueprint />
        </div>
      )}
      {inBrowser && (first || near) && (
        <KeepBlueprint
          onFail={() => {
            setArrived(false)
            setFailed(true)
          }}
        >
          <Suspense fallback={null}>
            <Section onArrive={setArrived} />
          </Suspense>
        </KeepBlueprint>
      )}
      {failed && <DemoFailed />}
    </div>
  )
}

/**
 * A live demo's section: its own words, which are the page's prerendered text and stay
 * put, and under them the stage. NexusRoute's words sit beside its stage from 1024 px.
 * No eyebrow (`sectionLabel`): in comp B the title says what the page is.
 */
function DemoFrame({ type, first, split, children }: { type: string; first?: boolean; split?: boolean; children: ReactNode }) {
  const block = useBlock<CaseStudyContent, CaseStudySettings>(type)
  if (!block) return null
  const { content } = block
  const Title = first ? 'h1' : 'h2'

  return (
    // Opening the page, it clears the fixed menu as the other first sections do.
    <section className={first ? 'pt-36 pb-section-y md:pt-44' : 'py-section-y'}>
      <PageGrid className={split ? 'grid grid-cols-1 items-center gap-12 lg:grid-cols-2' : undefined}>
        <div className={split ? undefined : 'mb-stack'}>
          <Title className={`break-words ${first ? PAGE_TITLE : SECTION_HEADING}`}>{content.title}</Title>
          <p className="max-w-[26.68em] text-body-large text-pretty text-tertiary-muted">{content.description}</p>
          {content.techStack.length > 0 && (
            <p className={`mt-5 break-words ${STACK_LINE}`}>{content.techStack.map((tag) => tag.name).join(' · ')}</p>
          )}
        </div>
        {children}
      </PageGrid>
    </section>
  )
}

/**
 * The block for a demo that only exists in a browser. Its chunk holds the frame and the
 * blueprint, so the prerendered page shows both before any script runs and React keeps that
 * markup until the chunk comes. The demo mounts after hydration if it opens the page, or
 * once it comes near, and fades in over the blueprint.
 */
export function demoBlock(type: string, Section: ComponentType<DemoProps>, Blueprint: ComponentType, split?: boolean) {
  return function DemoBlock({ first }: BlockComponentProps) {
    return (
      <DemoFrame type={type} first={first} split={split}>
        <Stage type={type} first={first} Section={Section} Blueprint={Blueprint} />
      </DemoFrame>
    )
  }
}

/**
 * A demo's own code, fetched when it is to mount. One built on framer-motion brings the
 * library with it, and the switch that makes it answer to reduced motion: under `user`,
 * Framer keeps the opacity and drops the transforms.
 */
export function demoCode<T extends string>(load: () => Promise<Record<T, ComponentType<DemoProps>>>, name: T, framer = false) {
  return lazy(async () => {
    if (!framer) return { default: (await load())[name] }
    const [{ MotionConfig }, module] = await Promise.all([import('framer-motion'), load()])
    // TypeScript can't resolve a generic index's props in JSX, though it is one.
    const Demo = module[name] as ComponentType<DemoProps>
    return {
      default: (props: DemoProps) => (
        <MotionConfig reducedMotion="user">
          <Demo {...props} />
        </MotionConfig>
      ),
    }
  })
}
