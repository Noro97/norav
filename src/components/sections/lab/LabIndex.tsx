import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import { PageGrid } from '@/components/layout/PageGrid'
import { sectionSpace } from '@/components/layout/section'
import { useBlock, useCollection } from '@/content/ContentProvider'
import type { BlockComponentProps } from '@/content/blocks'
import type { LabIndexContent } from '@norav/content-schema'
import { LAB_GROUPS } from '@norav/content-schema/lab-pages'
import { LabCard, type LabRow } from './LabCard'
import { LabLogo } from './logo/LabLogo'

/** The id a hash names; a hash that isn't valid percent-encoding names none. */
function hashId(hash: string): string {
  try {
    return decodeURIComponent(hash.slice(1))
  } catch {
    return ''
  }
}

/**
 * The Lab's old addresses were hash routes, `/lab/#thermal`, and a hash never reaches the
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

/**
 * The Lab's index, `/lab`: its title, then every exhibit in the Lab collection as a card,
 * under its group, in the order docs/plan/lab.md agreed. A row with no group is a project.
 * Only its logo moves: the exhibits run on their own pages.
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
        <div className="flex items-center justify-between gap-12">
          <div>
            {content.sectionLabel && <p className="label-mono">{content.sectionLabel}</p>}
            <Heading className="mt-3 font-display text-heading-display text-pretty text-tertiary-ink">{content.title}</Heading>
            {content.description && (
              <p className="mt-8 max-w-[39.44em] text-body-large text-pretty text-tertiary-muted">{content.description}</p>
            )}
          </div>
          {/* Below 1024 px the title needs the whole width. The gap is the room the glass takes past the logo. */}
          <LabLogo className="relative shrink-0 max-lg:hidden" width="min(20vw, 18rem)" />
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
