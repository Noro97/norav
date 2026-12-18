import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import { PageGrid } from '@/components/layout/PageGrid'
import { sectionSpace } from '@/components/layout/section'
import { useBlock, useCollection } from '@/content/ContentProvider'
import type { BlockComponentProps } from '@/content/blocks'
import type { LabIndexContent } from '@norav/content-schema'
import { LAB_GROUPS } from '@norav/content-schema/lab-pages'
import { LabCard, type LabRow } from './LabCard'

/** The id a hash names; a hash that isn't valid percent-encoding names none. */
function hashId(hash: string): string {
  try {
    return decodeURIComponent(hash.slice(1))
  } catch {
    return ''
  }
}

/**
 * The Lab's old addresses were hash routes, `/lab/#globe`, and a hash never reaches the
 * server: it lands here, on the index, and goes on to the exhibit's page.
 */
function useOldAddress(rows: { slug: string; data: LabRow }[]) {
  const navigate = useNavigate()
  useEffect(() => {
    const id = hashId(window.location.hash)
    const href = rows.find((row) => row.slug === id)?.data.href
    // A row that still holds the old link would only lead back here.
    if (href?.startsWith('/lab/') && !href.includes('#')) void navigate(href, { replace: true })
  }, [rows, navigate])
}

/** The scene beside the index's title, its view cut to the figure and the blocks that fly round it. */
const SCENE = { src: '/assets/lab/lab-index.svg', still: '/assets/lab/lab-index-still.svg', width: 450, height: 570 }

/**
 * The owner's drawing of the Lab (2026-12-17), in the room the title leaves on a wide screen:
 * under the title's words, so the two can meet without the picture covering them. Its
 * animation is SMIL, which CSS can't stop, so a reader who asks for less motion gets the
 * same drawing with the animation taken out. Below 1024 px there is no room, and it's left out.
 */
function LabScene() {
  return (
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcSet={SCENE.still} />
      <img
        src={SCENE.src}
        alt=""
        width={SCENE.width}
        height={SCENE.height}
        decoding="async"
        // Lazy, so a phone, which hides it, never fetches it.
        loading="lazy"
        className="pointer-events-none select-none absolute right-0 top-1/2 -translate-y-1/2 max-lg:hidden"
        style={{ width: 'min(20vw, 19rem)', height: 'auto' }}
      />
    </picture>
  )
}

/**
 * The Lab's index, `/lab`: its title, then every exhibit in the Lab collection as a card,
 * under its group, in the order docs/plan/lab.md agreed. A row with no group is a project.
 * Nothing moves: the exhibits run on their own pages.
 */
export function LabIndex({ blockId, first }: BlockComponentProps) {
  const block = useBlock<LabIndexContent, Record<string, never>>('lab_index', blockId)
  const rows = useCollection<LabRow>('lab')
  useOldAddress(rows)
  if (!block) return null
  const { content } = block
  const Heading = first ? 'h1' : 'h2'
  const Group = first ? 'h2' : 'h3'
  const Card = first ? 'h3' : 'h4'
  const groups = LAB_GROUPS.map((group) => ({
    group,
    title: content.groups[group],
    rows: rows.filter(({ data }) => data.poster && (data.group ?? 'projects') === group),
  })).filter((group) => group.rows.length > 0)

  return (
    <section className={sectionSpace(first)}>
      <PageGrid>
        <div className="relative">
          <LabScene />
          <div className="relative">
            {content.sectionLabel && <p className="label-mono">{content.sectionLabel}</p>}
            <Heading className="mt-3 font-display text-heading-display text-pretty text-tertiary-ink">{content.title}</Heading>
            {content.description && (
              <p className="mt-8 max-w-[39.44em] text-body-large text-pretty text-tertiary-muted">{content.description}</p>
            )}
          </div>
        </div>
        {groups.map((group) => (
          <section key={group.group} aria-labelledby={`lab-${group.group}`} className="mt-12">
            <Group id={`lab-${group.group}`} className="label-mono">
              {group.title}
            </Group>
            <ul className="mt-6 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {group.rows.map(({ id, data }) => (
                <LabCard key={id} row={data} heading={Card} />
              ))}
            </ul>
          </section>
        ))}
      </PageGrid>
    </section>
  )
}
