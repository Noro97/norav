import { useRef } from 'react'
import { PageGrid } from '@/components/layout/PageGrid'
import { RAISED, sectionSpace } from '@/components/layout/section'
import { SiteLink } from '@/components/navigation/SiteLink'
import { BUTTON, BUTTON_OUTLINE, BUTTON_PRIMARY } from '@/components/ui/button'
import { useBlock } from '@/content/ContentProvider'
import type { BlockComponentProps } from '@/content/blocks'
import { useSettingLink } from '@/content/useSettingLink'
import { useReveal } from '@/hooks/useReveal'
import type { CtaBannerContent, CtaBannerSettings } from '@norav/content-schema'

const TONES = {
  raised: {
    panel: RAISED,
    word: 'text-tertiary-ink/[0.06]',
    primary: BUTTON_PRIMARY,
    secondary: BUTTON_OUTLINE,
    body: 'text-tertiary-muted',
  },
  coral: {
    panel: 'contact-field rounded-xl bg-primary-500 text-primary-fg shadow-[0_28px_70px_-28px_rgb(0_0_0/0.75)]',
    word: 'text-primary-fg/[0.12]',
    primary: `${BUTTON} border-transparent bg-primary-fg text-primary-500 hover:bg-tertiary-raised`,
    secondary: `${BUTTON} border-primary-fg hover:bg-primary-fg/10`,
    body: '',
  },
} as const

/**
 * The ask a page ends on (S33): a panel at the content's width with a word set far larger than
 * the page behind it, the title in the display face, a line, and up to two buttons. The word is
 * decoration, so a screen reader skips it; the panel rises in once as it arrives.
 */
export function CtaBanner({ blockId, first }: BlockComponentProps) {
  const block = useBlock<CtaBannerContent, CtaBannerSettings>('cta_banner', blockId)
  const link = useSettingLink()
  const panelRef = useRef<HTMLDivElement>(null)
  useReveal(panelRef)
  if (!block) return null
  const { content, settings } = block
  const tone = TONES[settings.tone] ?? TONES.raised
  const Heading = first ? 'h1' : 'h2'
  const primary = link(settings.primaryHref)
  const secondary = content.secondaryLabel ? link(settings.secondaryHref) : ''

  return (
    <section className={sectionSpace(first)}>
      <PageGrid>
        <div ref={panelRef} className={`relative isolate overflow-hidden px-card-padding py-16 md:py-24 ${tone.panel}`}>
          {content.backdrop && (
            <span
              aria-hidden="true"
              className={`cta-backdrop pointer-events-none absolute -bottom-[0.18em] -right-[0.04em] -z-10 font-display font-black whitespace-nowrap select-none ${tone.word}`}
            >
              {content.backdrop}
            </span>
          )}
          <Heading className="max-w-[11em] font-display text-heading-xlarge text-balance">{content.title}</Heading>
          {content.body && (
            <p className={`mt-6 max-w-[32em] text-body-large text-pretty ${tone.body}`}>{content.body}</p>
          )}
          {(primary || secondary) && (
            <div className="mt-10 flex flex-wrap gap-3">
              {primary && (
                <SiteLink href={primary} className={tone.primary}>
                  {content.primaryLabel}
                </SiteLink>
              )}
              {secondary && (
                <SiteLink href={secondary} className={tone.secondary}>
                  {content.secondaryLabel}
                </SiteLink>
              )}
            </div>
          )}
        </div>
      </PageGrid>
    </section>
  )
}
