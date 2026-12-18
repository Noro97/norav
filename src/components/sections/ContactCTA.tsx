import { PageGrid } from '@/components/layout/PageGrid'
import { unbroken } from '@/components/layout/section'
import { BUTTON } from '@/components/ui/button'
import { useBlock, useContent } from '@/content/ContentProvider'
import type { BlockComponentProps } from '@/content/blocks'
import { contactLinks } from '@/content/contacts'
import { useProfile } from '@/content/useProfile'
import type { ContactCtaContent, ContactCtaSettings } from '@norav/content-schema'
import { ContactTime } from './ContactTime'

/**
 * The ask, as comp B closes the page (D5, S29): a coral field with the ground's colour for every
 * word, the question large on the left, and on the right the line about how to write, the time
 * where I am, the address itself, the two ways to act and the profiles. It closes the home page
 * and is the whole of /contact, where its title is the page's H1. Every way to reach me is a
 * real link a keyboard can reach: the address itself, not a button that copies it.
 *
 * The words take `primary-fg`, the label colour the theme derives for the accent, so they hold
 * their contrast whatever accent the CMS saves; the focus ring takes it too (`.contact-field`).
 */
export function ContactCTA({ blockId, first }: BlockComponentProps) {
  const block = useBlock<ContactCtaContent, ContactCtaSettings>('contact_cta', blockId)
  const { locale } = useContent()
  const profile = useProfile()
  const { location, email } = profile
  // The address and the profiles come from the published profile, as the footer's do.
  const socials = contactLinks(profile).filter((link) => link.kind !== 'email')
  if (!block) return null
  const { content, settings } = block
  const Heading = first ? 'h1' : 'h2'
  const { timeAhead, timeBehind, timeSame } = content
  const phrases = timeAhead && timeBehind && timeSame ? { ahead: timeAhead, behind: timeBehind, same: timeSame } : undefined
  const mail = `mailto:${email}`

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
          {(content.body || content.timeLabel) && (
            <div className="grid gap-3">
              {content.body && <p className="text-body-large font-medium text-pretty">{content.body}</p>}
              {content.timeLabel && location.timezone && (
                <ContactTime label={content.timeLabel} phrases={phrases} zone={location.timezone} locale={locale} />
              )}
            </div>
          )}

          <a href={mail} className="contact-email font-display break-all underline decoration-2 underline-offset-[0.14em] hover:decoration-4">
            {email}
          </a>

          {/* At 1024 px the Russian pair fits by 2 px; the room in the margin keeps it on one line while the faces load. */}
          <div className="flex flex-wrap gap-3 lg:-mr-4">
            <a href={mail} className={`${BUTTON} border-transparent bg-primary-fg text-primary-500 hover:bg-tertiary-raised`}>
              {content.emailLabel}
            </a>
            {content.cvLabel && settings.cvHref && (
              <a href={settings.cvHref} className={`${BUTTON} border-primary-fg hover:bg-primary-fg/10`}>
                {content.cvLabel}
              </a>
            )}
          </div>

          {socials.length > 0 && (
            <ul className="flex flex-wrap gap-x-6">
              {socials.map((social) => (
                <li key={social.href}>
                  <a
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block py-2 type-button underline-offset-4 hover:underline"
                  >
                    {social.label}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </PageGrid>
    </section>
  )
}
