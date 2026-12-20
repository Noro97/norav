import { PageGrid } from '@/components/layout/PageGrid'
import { unbroken } from '@/components/layout/section'
import { BUTTON } from '@/components/ui/button'
import { ContactIcons } from '@/components/ui/ContactIcons'
import { useBlock } from '@/content/ContentProvider'
import type { BlockComponentProps } from '@/content/blocks'
import { contactLinks } from '@/content/contacts'
import { useProfile } from '@/content/useProfile'
import type { ContactCtaContent, ContactCtaSettings } from '@norav/content-schema'

/**
 * The ask, as comp B closes the page (D5, S29): a coral field with the ground's colour for every
 * word, the question large on the left, and on the right the line about how to write, the address
 * itself, the CV and the profiles as icons. It closes the home page and is the whole of /contact,
 * where its title is the page's H1. The address is the one link that writes to me: no button
 * repeats it, and no clock stands over it (owner, 2026-12-20).
 *
 * The words take `primary-fg`, the label colour the theme derives for the accent, so they hold
 * their contrast whatever accent the CMS saves; the focus ring takes it too (`.contact-field`).
 * The footer's icons turn coral under the pointer, which coral can't show, so these turn to the ink.
 */
export function ContactCTA({ blockId, first }: BlockComponentProps) {
  const block = useBlock<ContactCtaContent, ContactCtaSettings>('contact_cta', blockId)
  const profile = useProfile()
  // The address and the profiles come from the published profile, as the footer's do.
  const socials = contactLinks(profile).filter((link) => link.kind !== 'email')
  if (!block) return null
  const { content, settings } = block
  const Heading = first ? 'h1' : 'h2'

  return (
    <section className={`contact-field bg-primary-500 text-primary-fg ${first ? 'pt-36 pb-section-y md:pt-44' : 'py-section-y'}`}>
      <PageGrid columns>
        <div className="col-span-12 lg:col-span-6">
          {settings.showAvailability && content.availability && (
            <p className="mb-6 flex items-center gap-2.5 text-body-small font-medium">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-primary-fg" />
              {content.availability}
            </p>
          )}
          <Heading className="font-display text-heading-xlarge text-pretty">{unbroken(content.title)}</Heading>
        </div>

        <div className="col-span-12 mt-stack grid content-start justify-items-start gap-6 lg:col-span-6 lg:mt-2">
          {content.body && <p className="text-body-large font-medium text-pretty">{content.body}</p>}

          <a
            href={`mailto:${profile.email}`}
            className="contact-email font-display break-all underline decoration-2 underline-offset-[0.14em] hover:decoration-4"
          >
            {profile.email}
          </a>

          {content.cvLabel && settings.cvHref && (
            <a href={settings.cvHref} className={`${BUTTON} border-primary-fg hover:bg-primary-fg/10`}>
              {content.cvLabel}
            </a>
          )}

          <ContactIcons links={socials} className="hover:text-tertiary-ink" />
        </div>
      </PageGrid>
    </section>
  )
}
