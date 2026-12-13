import { Fragment } from 'react'
import { useAnchorPages, useBlock, useCollection, useContent } from '@/content/ContentProvider'
import type { BlockComponentProps } from '@/content/blocks'
import { careerAxis, usesTool } from '@/content/career'
import { resolveLink } from '@/content/links'
import { useChosenTool } from '@/hooks/useChosenTool'
import type { ExperienceBlockContent, ExperienceContent, ExperienceData, ExperienceSettings } from '@norav/content-schema'
import { RoleColumns } from './experience/RoleColumns'
import { TimeAxis } from './experience/TimeAxis'

/** A published row: the non-localized columns composed with the translated ones. */
type ExperienceRow = ExperienceData & ExperienceContent

/**
 * The roles a block shows, from the top of the collection, which lists the newest first. Publish
 * passes settings through unchecked, so a limit that isn't a whole number from 1 shows them all.
 */
function rolesShown<T>(roles: T[], limit: unknown): T[] {
  return Number.isInteger(limit) && (limit as number) > 0 ? roles.slice(0, limit as number) : roles
}

/** The stack under a role, with the chosen tool picked out. */
function StackLine({ stack, tool }: { stack: ExperienceRow['stack']; tool: string | undefined }) {
  return (
    <p className="mt-4 text-caption text-tertiary-ink/55">
      {stack.map((tech, index) => (
        <Fragment key={`${index} ${tech.name}`}>
          {index > 0 && ' · '}
          {tech.name === tool ? (
            <span data-chosen className="font-semibold text-primary-400">
              {tech.name}
            </span>
          ) : (
            <span>{tech.name}</span>
          )}
        </Fragment>
      ))}
    </p>
  )
}

/**
 * The roles, newest first, as a ruled list: the dates in their own column so
 * the eye can run down them, and the work beside them. Above it, the same
 * roles on one time axis, once the published rows carry their dates.
 *
 * Compact is the home page's version, comp B's columns (`RoleColumns`): a few
 * roles and a link to the rest. The full one, on About, adds every approved
 * number and the stack.
 *
 * A tool chosen in About's stack (`?tool=`) marks the roles that used it, with
 * a rule in the gutter and on the axis. The text keeps its full contrast: the
 * other rows are not dimmed, because they still have to be read.
 */
export function ExperienceTimeline({ blockId }: BlockComponentProps) {
  const block = useBlock<ExperienceBlockContent, ExperienceSettings>('experience', blockId)
  const published = useCollection<ExperienceRow>('experience')
  const { snapshot, locale } = useContent()
  const anchorPages = useAnchorPages()
  const { tool } = useChosenTool()
  if (!block || published.length === 0) return null
  const { content, settings } = block
  const roles = rolesShown(published, (settings as { limit?: unknown }).limit)

  if (settings.compact === true) {
    // A setting, unlike content, isn't given the page's language by `useBlock`.
    const pageSlugs = new Set(snapshot.pages.map((page) => page.slug))
    const more =
      content.linkLabel && settings.linkHref
        ? { label: content.linkLabel, href: resolveLink(settings.linkHref, anchorPages, pageSlugs, locale) }
        : undefined
    return <RoleColumns title={content.title} description={content.description} roles={roles} more={more} />
  }

  const axis = careerAxis(
    roles.map(({ id, data }) => ({ key: id, start: data.start, end: data.end })),
    snapshot.publishedAt,
  )
  const using = tool ? new Set(roles.filter(({ data }) => usesTool(data.stack, tool)).map(({ id }) => id)) : undefined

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

        {axis && <TimeAxis axis={axis} using={using} />}

        <ol className="mt-10 border-t border-tertiary-ink/15">
          {roles.map(({ id, data: role }) => {
            const uses = using?.has(id) === true
            return (
              <li
                key={id}
                data-uses={uses || undefined}
                className="relative grid gap-2 border-b border-tertiary-ink/15 py-6 md:grid-cols-12 md:gap-8 md:py-7"
              >
                {uses && <span aria-hidden="true" className="absolute -left-3 inset-y-6 w-0.5 bg-primary-400 md:inset-y-7" />}
                <div className="md:col-span-3">
                  <p className="font-mono text-body-small text-tertiary-ink/70 tabular-nums">{role.period}</p>
                  {role.type && <p className="mt-1 text-caption text-tertiary-ink/55">{role.type}</p>}
                </div>
                <div className="md:col-span-9">
                  <h3 className="text-body-large font-semibold text-tertiary-ink">
                    {role.company}
                    <span className="font-normal text-tertiary-ink/70"> · {role.role}</span>
                  </h3>
                  {role.description && (
                    <p className="mt-2 text-body-regular text-tertiary-ink/70 max-w-[35.96em] leading-relaxed">
                      {role.description}
                    </p>
                  )}
                  {role.achievements.length > 0 && (
                    <ul className="mt-4 space-y-2 max-w-[35.96em]">
                      {role.achievements.map((achievement, index) => (
                        <li key={index} className="flex gap-3 text-body-small text-tertiary-ink/80 leading-relaxed">
                          <span aria-hidden="true" className="mt-[0.6em] h-px w-3 shrink-0 bg-tertiary-ink/40" />
                          {achievement.text}
                        </li>
                      ))}
                    </ul>
                  )}
                  {role.stack.length > 0 && <StackLine stack={role.stack} tool={tool} />}
                </div>
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
