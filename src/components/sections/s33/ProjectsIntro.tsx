import { PageGrid } from '@/components/layout/PageGrid'
import { sectionSpace } from '@/components/layout/section'
import { SiteLink } from '@/components/navigation/SiteLink'
import { BUTTON_OUTLINE } from '@/components/ui/button'
import { useBlock } from '@/content/ContentProvider'
import type { BlockComponentProps } from '@/content/blocks'
import { useSettingLink } from '@/content/useSettingLink'
import { RadarScope } from './RadarScope'
import type { ProjectsIntroContent, ProjectsIntroSettings } from '@norav/content-schema'

/**
 * The band that opens the work (S33): the title in the display face at its largest, a line and
 * a link to all of it on the left, and a radar sweeping on the right, under the words on a phone.
 */
export function ProjectsIntro({ blockId, first }: BlockComponentProps) {
  const block = useBlock<ProjectsIntroContent, ProjectsIntroSettings>('projects_intro', blockId)
  const link = useSettingLink()
  if (!block) return null
  const { content, settings } = block
  const Heading = first ? 'h1' : 'h2'
  const href = content.linkLabel ? link(settings.linkHref) : ''

  return (
    <section className={sectionSpace(first)}>
      <PageGrid columns className="items-center gap-y-12">
        <div className="col-span-12 lg:col-span-6">
          <Heading className="font-display text-heading-display text-pretty text-tertiary-ink">{content.title}</Heading>
          {content.body && <p className="mt-8 max-w-[39.44em] text-body-large text-pretty text-tertiary-muted">{content.body}</p>}
          {href && (
            <SiteLink href={href} className={`${BUTTON_OUTLINE} mt-10`}>
              {content.linkLabel}
            </SiteLink>
          )}
        </div>
        <div className="col-span-12 lg:col-span-6">
          <RadarScope />
        </div>
      </PageGrid>
    </section>
  )
}
