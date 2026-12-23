import { PageGrid } from '@/components/layout/PageGrid'
import { sectionSpace } from '@/components/layout/section'
import { SiteLink } from '@/components/navigation/SiteLink'
import { Arrow } from '@/components/ui/ArrowLink'
import { BUTTON_PRIMARY } from '@/components/ui/button'
import { useBlock, useCollection } from '@/content/ContentProvider'
import { focusBeside, focusStyle } from '@/content/focus'
import { Enhance } from '@/motion/Enhance'
import type { BlockComponentProps } from '@/content/blocks'
import type { LabCarouselContent, LabCarouselSettings } from '@norav/content-schema'
import type { LabRow } from './LabCard'
import { LogoMark } from './logo/LogoMark'
import styles from './lab-carousel.css?inline'

/** The belt's motion, a chunk of its own that comes once the belt is near. */
const loadBelt = () => import('@/motion/lazy/lab-belt')

/**
 * What a tall card shows of a poster drawn 16:10: how far across it the exhibit's subject stands.
 * One that isn't here shows the middle, and a library image shows its own focal point.
 */
const SUBJECT: ReadonlyMap<string, string> = new Map([
  ['slow-query', '100%'],
  ['lost-edits', '2%'],
  ['thermal', '100%'],
  ['camera', '97%'],
  ['legal', '88%'],
  ['qr-tree', '18%'],
  ['modulor', '20%'],
  ['aero', '62%'],
  ['hands-free', '0%'],
  ['showroom', '20%'],
  ['neon-masks', '11%'],
  ['cellforge', '14%'],
  ['voice-booth', '22%'],
  ['voice-to-text', '55%'],
  ['arcade', '45%'],
])

const subjectOf = (slug: string) => {
  const across = SUBJECT.get(slug)
  return across ? { objectPosition: `${across} 50%` } : undefined
}

/**
 * The Lab on the home page (owner, 2026-12-20), after ravikatiyar162's Hero 3 on 21st.dev: centred
 * words over a belt of tilted cards. In the HTML the belt is a row that scrolls sideways, which is
 * what a reader who asked for less motion keeps. `lab-belt` then moves it by itself, lets a hand
 * pull it, and holds it still under the pointer. Nothing here runs an exhibit: a card is its poster,
 * its name and a link, and its line shows when it's pointed at or focused.
 */
export function LabCarousel({ blockId, first }: BlockComponentProps) {
  const block = useBlock<LabCarouselContent, LabCarouselSettings>('lab_carousel', blockId)
  const exhibits = useCollection<LabRow>('lab').filter(({ data }) => data.poster)
  if (!block || exhibits.length === 0) return null
  const { content, settings } = block
  const Heading = first ? 'h1' : 'h2'
  const CardHeading = first ? 'h2' : 'h3'

  return (
    <section className={sectionSpace(first)}>
      {/* With the belt rather than in the page's stylesheet, which every page loads. */}
      <style>{styles}</style>
      <PageGrid className="grid justify-items-center text-center">
        <LogoMark className="w-20" />
        <Heading className="mt-7 font-display text-heading-xlarge text-balance text-tertiary-ink">{content.title}</Heading>
        {content.description && (
          <p className="mt-5 max-w-[39.44em] text-body-regular text-pretty text-tertiary-muted">{content.description}</p>
        )}
        <SiteLink href={settings.linkHref} className={`group mt-8 gap-2 ${BUTTON_PRIMARY}`}>
          {content.linkLabel}
          <Arrow />
        </SiteLink>
      </PageGrid>
      <Enhance load={loadBelt}>
        <ul role="list" data-belt="" className="lab-belt">
          {exhibits.map(({ id, slug, data }) => (
            <li key={id}>
              <article className="lab-slide glass">
                <img
                  src={data.poster}
                  alt=""
                  width={960}
                  height={600}
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  style={focusStyle(focusBeside(data, 'poster')) ?? subjectOf(slug)}
                />
                <CardHeading className="text-left font-display text-heading-small text-tertiary-ink">
                  {/* The card's one link: its box covers the card. */}
                  <a href={data.href} draggable={false}>
                    {data.title}
                  </a>
                </CardHeading>
                <p className="text-body-small text-tertiary-ink">{data.line}</p>
              </article>
            </li>
          ))}
        </ul>
      </Enhance>
    </section>
  )
}
