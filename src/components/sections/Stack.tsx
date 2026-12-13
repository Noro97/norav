import { Fragment } from 'react'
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
 * terminal's `ask` answers from, so the two can't drift apart.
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
    <section className="relative px-gutter-x py-20 md:py-28">
      <div className="w-full max-w-content mx-auto">
        <div className="max-w-3xl">
          {content.sectionLabel && <p className="label-mono">{content.sectionLabel}</p>}
          <h2 className="font-display text-heading-large font-black text-tertiary-ink mt-3">{content.title}</h2>
          {content.description && (
            <p className="mt-4 text-body-regular text-tertiary-ink/70 max-w-[34.8em]">{content.description}</p>
          )}
        </div>

        <dl className="mt-10 border-t border-tertiary-ink/15">
          {skills.map((group) => (
            <div key={group.group} className="grid gap-2 border-b border-tertiary-ink/15 py-6 md:grid-cols-12 md:gap-8">
              <dt className="md:col-span-4 text-body-regular font-semibold text-tertiary-ink">{group.group}</dt>
              <dd className="md:col-span-8 text-body-regular text-tertiary-ink/70 leading-relaxed">
                <Tools items={group.items} chosen={chosen} />
              </dd>
            </div>
          ))}
        </dl>

        <div aria-live="polite" aria-atomic="true" data-testid="tool-roles" className="md:grid md:grid-cols-12 md:gap-8">
          {chosen.tool && (
            <div className="mt-6 border-l-2 border-primary-400 pl-4 md:col-span-8 md:col-start-5">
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
      </div>
    </section>
  )
}
