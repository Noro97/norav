import { useEffect, useId, useRef } from 'react'
import { useBlock } from '@/content/ContentProvider'
import type { BlockComponentProps } from '@/content/blocks'
import { sectionSpace } from '@/components/layout/section'
import { useInView } from '@/hooks/useInView'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { startTextLoop } from '@/lib/text-loop'
import type { TechMarqueeContent, TechMarqueeSettings } from '@norav/content-schema'

/** The drawing's height in its own units. The stylesheet sets the real one, and the rest scales with it. */
const HEIGHT = 240
const MIDDLE = HEIGHT / 2
const RIBBON = 76
/** Half a wave, from one crossing of the middle to the next. */
const HALF_WAVE = 440
/** Half waves either side of the centre: past the edges of a screen 4000 px wide and 1000 px tall. */
const HALF_WAVES = 5
const REACH = HALF_WAVE * HALF_WAVES
/** A curve's control point stands twice as far from the middle as the curve goes. */
const CONTROL = 2 * (MIDDLE - RIBBON / 2)
/** Low under the hero's buttons and high under its portrait, on a laptop's screen and a desktop's. */
const WAVE = [
  `M ${-REACH} ${MIDDLE} q ${HALF_WAVE / 2} ${-CONTROL} ${HALF_WAVE} 0`,
  ...Array.from({ length: 2 * HALF_WAVES - 1 }, () => `t ${HALF_WAVE} 0`),
].join(' ')

/** Under the average letter's width, about 14 units, so there is always text to spare. */
const NARROW_LETTER = 9
/** Half a capital's height, which sets the letters' middle on the curve. `dominant-baseline` sits higher in Safari. */
const DROP = '0.33em'
/** The curve is under a tenth longer than the line it follows. */
const PATH_LENGTH = 2 * REACH * 1.1
const copies = (run: string) => Math.ceil(PATH_LENGTH / (run.length * NARROW_LETTER)) + 1

/**
 * The tools on a ribbon that waves across the page, after React Bits' TextLoop (owner, 2026-12-19),
 * in our own colours and with no library. The wave is in the prerendered page; only the text moves,
 * while it's on screen. Pointing at the ribbon, or reaching it from the keyboard, eases the text to
 * a stop. A screen reader gets the names as a list, and so does a reader who asked for less motion.
 */
export function TechMarquee({ blockId, first }: BlockComponentProps) {
  const block = useBlock<TechMarqueeContent, TechMarqueeSettings>('tech_marquee', blockId)
  const pathId = useId()
  const [section, inView] = useInView<HTMLElement>()
  const text = useRef<SVGTextPathElement>(null)
  const run = useRef<SVGTextElement>(null)
  const still = useReducedMotion()

  const names = block?.content.items.map(({ name }) => name) ?? []
  const words = names.map((name) => `${name.toUpperCase()}\u00a0\u00a0✦\u00a0\u00a0`).join('')

  useEffect(() => {
    if (!inView || still || !text.current || !run.current) return
    return startTextLoop({
      text: text.current,
      run: run.current,
      isHeld: () => section.current?.matches(':hover, :focus-visible') ?? false,
    })
  }, [inView, still, section, words])

  if (!block) return null

  return (
    // Focus holds the text still, as pointing does: the stop a keyboard can reach.
    <section ref={section} aria-label={block.content.label} tabIndex={0} className={`wave -outline-offset-4 ${sectionSpace(first)}`}>
      <svg aria-hidden="true" viewBox={`-1 0 2 ${HEIGHT}`}>
        <path id={pathId} d={WAVE} strokeWidth={RIBBON} />
        <text ref={run} visibility="hidden">
          {words}
        </text>
        <text dy={DROP}>
          <textPath ref={text} href={`#${pathId}`} startOffset="0">
            {words.repeat(copies(words))}
          </textPath>
        </text>
      </svg>
      <ul role="list">
        {names.map((name, index) => (
          <li key={`${index} ${name}`}>{name}</li>
        ))}
      </ul>
    </section>
  )
}
