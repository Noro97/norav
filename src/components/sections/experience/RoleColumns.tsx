import { PageGrid } from '@/components/layout/PageGrid'
import { FORMAT_LINE, SECTION_HEADING, SECTION_INTRO } from '@/components/layout/section'
import { ArrowLink } from '@/components/ui/ArrowLink'
import type { ExperienceContent, ExperienceData } from '@norav/content-schema'

/** A published row: the non-localized columns composed with the translated ones. */
type ExperienceRow = ExperienceData & ExperienceContent

interface RoleColumnsProps {
  title: string
  description: string
  roles: { id: string; data: ExperienceRow }[]
  /** The full experience, in the page's language; with no words or no link there's no line. */
  more: { label: string; href: string } | undefined
}

/**
 * The home page's roles as comp B sets them (D5, S29): each a column of its own from 1024 px,
 * the company large, then the role, the period, its format and one line, and a way to the rest. No axis
 * and no eyebrow: three roles need no timeline, and the heading says what the list is.
 */
export function RoleColumns({ title, description, roles, more }: RoleColumnsProps) {
  return (
    <section className="pb-section-y">
      <PageGrid>
        <h2 className={SECTION_HEADING}>{title}</h2>
        {description && <p className={SECTION_INTRO}>{description}</p>}
        <ol className="grid gap-10 lg:grid-cols-3">
          {roles.map(({ id, data: role }) => (
            <li key={id} className="grid content-start gap-2">
              <h3 className="font-display text-heading-company uppercase text-tertiary-ink break-words">{role.company}</h3>
              <p className="mt-2 text-body-large font-semibold text-tertiary-ink">{role.role}</p>
              <p className="font-mono text-caption tabular-nums text-tertiary-muted">{role.period}</p>
              {role.type && <p className={FORMAT_LINE}>{role.type}</p>}
              {role.description && <p className="text-body-regular text-pretty text-tertiary-muted">{role.description}</p>}
            </li>
          ))}
        </ol>
        {more && (
          <p className="mt-9">
            <ArrowLink href={more.href}>{more.label}</ArrowLink>
          </p>
        )}
      </PageGrid>
    </section>
  )
}
