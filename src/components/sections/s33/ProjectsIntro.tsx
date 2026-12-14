import { PageGrid } from '@/components/layout/PageGrid'
import { sectionSpace } from '@/components/layout/section'
import { SiteLink } from '@/components/navigation/SiteLink'
import { BUTTON_OUTLINE } from '@/components/ui/button'
import { useBlock } from '@/content/ContentProvider'
import { focusBeside, focusStyle } from '@/content/focus'
import type { BlockComponentProps } from '@/content/blocks'
import { useSettingLink } from '@/content/useSettingLink'
import type { ProjectsIntroContent, ProjectsIntroSettings } from '@norav/content-schema'

/**
 * The band that opens the work (S33): the title in the display face at its largest, a line and
 * a link to all of it on the left; on the right a picture of the work turned a little into the
 * page, on a long shadow, which faces the reader under the pointer. On a phone the picture
 * stands under the words, flat.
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
        <div className={settings.image ? 'col-span-12 lg:col-span-6' : 'col-span-12'}>
          <Heading className="max-w-[8em] font-display text-heading-display text-balance text-tertiary-ink">{content.title}</Heading>
          {content.body && <p className="mt-8 max-w-[30em] text-body-large text-pretty text-tertiary-muted">{content.body}</p>}
          {href && (
            <SiteLink href={href} className={`${BUTTON_OUTLINE} mt-10`}>
              {content.linkLabel}
            </SiteLink>
          )}
        </div>
        {settings.image && (
          <div className="intro-stage col-span-12 lg:col-span-6">
            <div className="intro-shot aspect-[16/10] overflow-hidden rounded-xl bg-tertiary-raised shadow-[0_40px_90px_-30px_rgb(0_0_0/0.85)]">
              <img
                src={settings.image}
                alt={content.imageAlt}
                loading={first ? 'eager' : 'lazy'}
                fetchPriority={first ? 'high' : undefined}
                decoding="async"
                style={focusStyle(focusBeside(settings, 'image'))}
                className="h-full w-full object-cover object-top"
              />
            </div>
          </div>
        )}
      </PageGrid>
    </section>
  )
}
