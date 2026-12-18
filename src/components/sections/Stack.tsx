import { Fragment } from 'react'
import { PageGrid } from '@/components/layout/PageGrid'
import { SECTION_HEADING, SECTION_INTRO } from '@/components/layout/section'
import { useBlock, useCollection } from '@/content/ContentProvider'
import { useProfile } from '@/content/useProfile'
import type { BlockComponentProps } from '@/content/blocks'
import { splitTools, toolFor, usesTool } from '@/content/career'
import { useChosenTool, type ChosenTool } from '@/hooks/useChosenTool'
import type { ExperienceContent, ExperienceData, StackContent, StackSettings } from '@norav/content-schema'

type ExperienceRow = Pick<ExperienceData, 'stack'> & Pick<ExperienceContent, 'company' | 'period'>

const TOOL =
  'rounded-sm underline decoration-dotted decoration-tertiary-ink/40 underline-offset-4 transition-colors duration-quick ' +
  'hover:text-tertiary-ink aria-pressed:font-semibold aria-pressed:text-primary-400 aria-pressed:decoration-solid aria-pressed:decoration-primary-400'

/** A group's tools in the profile's order: a tool some role used is a toggle, the rest are words. */
function Tools({ items, chosen }: { items: string; chosen: ChosenTool }) {
  return splitTools(items).map((item, index) => {
    const name = toolFor(item, chosen.tools)
    return (
      <Fragment key={`${index} ${item}`}>
        {index > 0 && ', '}
        {name ? (
          <button
            type="button"
            aria-pressed={name === chosen.tool}
            className={TOOL}
            onClick={() => chosen.choose(name === chosen.tool ? undefined : name)}
          >
            {item}
          </button>
        ) : (
          <span>{item}</span>
        )}
      </Fragment>
    )
  })
}

/**
 * The tools I work with, from the profile's skills: the same list the
 * terminal's `ask` answers from, so the two can't drift apart. Each group is a
 * column from 640 px under its name in the display face (comp B, S30).
 *
 * It is evidence rather than a list of claims: choosing a tool that a role's
 * stack names marks those roles in the experience above (`?tool=`, so the view
 * can be shared) and lists them here, under the press, with their periods. The
 * list is a polite live region, so a screen reader hears where the tool was
 * used. It needs no words of its own: the tool and the roles are the data.
 */
export function Stack({ blockId }: BlockComponentProps) {
  const block = useBlock<StackContent, StackSettings>('stack', blockId)
  const { skills } = useProfile()
  const roles = useCollection<ExperienceRow>('experience')
  const chosen = useChosenTool()
  if (!block || skills.length === 0) return null
  const { content } = block
  const used = chosen.tool ? roles.filter(({ data }) => usesTool(data.stack, chosen.tool)) : []

  return (
    <section className="pb-section-y">
      <PageGrid>
        <h2 className={SECTION_HEADING}>{content.title}</h2>
        {content.description && <p className={SECTION_INTRO}>{content.description}</p>}

        <dl className="grid gap-x-8 gap-y-10 sm:grid-cols-2">
          {skills.map((group) => (
            <div key={group.group}>
              <dt className="font-display text-heading-small text-tertiary-ink">{group.group}</dt>
              <dd className="mt-3 max-w-[39.44em] text-body-regular text-tertiary-muted leading-relaxed">
                <Tools items={group.items} chosen={chosen} />
              </dd>
            </div>
          ))}
        </dl>

        <div aria-live="polite" aria-atomic="true" data-testid="tool-roles">
          {chosen.tool && (
            <div className="mt-10 border-l-2 border-primary-400 pl-4">
              <p className="text-body-regular font-semibold text-primary-400">{chosen.tool}</p>
              <ul className="mt-2 space-y-1">
                {used.map(({ id, data }) => (
                  <li key={id} className="text-body-small text-tertiary-ink/80">
                    <span className="font-mono tabular-nums">{data.period}</span> · {data.company}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </PageGrid>
    </section>
  )
}
