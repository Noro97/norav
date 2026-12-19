import { Fragment, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PageGrid } from '@/components/layout/PageGrid'
import { BUTTON_PRIMARY } from '@/components/ui/button'
import { useBlock } from '@/content/ContentProvider'
import { focusBeside, focusStyle } from '@/content/focus'
import { aboutPortrait } from '@/content/portrait'
import { LanyardPortrait } from '@/components/sections/LanyardPortrait'
import { contactLinks } from '@/content/contacts'
import { useProfile } from '@/content/useProfile'
import { toneOf } from '@/content/accent'
import type { BlockComponentProps } from '@/content/blocks'
import type { AboutContent, AboutSettings } from '@norav/content-schema'

function needsLeadingSpace(text: string): boolean {
  return !/^[.,;:!?)\]]/.test(text)
}

/**
 * Copies the address, as an extra beside the link that sends to it. Says so when
 * it worked, and says nothing when the browser refuses: the address is on the
 * screen either way.
 */
function CopyAddress({ address }: { address: string }) {
  const { t } = useTranslation('common')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 2000)
    return () => window.clearTimeout(timer)
  }, [copied])

  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard
          ?.writeText(address)
          .then(() => setCopied(true))
          .catch(() => {})
      }}
      className="text-body-small text-tertiary-ink/70 underline decoration-tertiary-ink/30 underline-offset-4 hover:text-tertiary-ink hover:decoration-tertiary-ink"
    >
      <span aria-live="polite">{copied ? t('contact.copied') : t('contact.copy')}</span>
    </button>
  )
}

/** What the photo is drawn at, for `srcset`: four columns of a phone, then of the page from 640 px. */
const PHOTO_SIZES = '(min-width: 1120px) 20rem, (min-width: 640px) 30vw, 28vw'

/**
 * Who I am, as comp B sets a title card (D5, S30): the name large as the page's H1, the role and
 * whether I'm open to work under it, and the portrait beside them, a badge on a strap with a second
 * photo on its back (owner, 2026-12-19). Then the bio, the facts, and every way to
 * reach me: the CV, the address itself, and the profiles.
 *
 * The portrait asks at low priority, at the width it is drawn (`aboutPortrait`). On a phone
 * it is four columns beside the name, smaller than the bio, so the page's largest first paint is
 * words, which paint with the page; from 1024 px the portrait is the largest, as on the home page.
 */
export function AboutHero({ blockId }: BlockComponentProps) {
  const block = useBlock<AboutContent, AboutSettings>('about', blockId)
  const profile = useProfile()
  if (!block) return null
  const { content, settings } = block
  // The address and the profiles come from the published profile, as the footer's do.
  const links = contactLinks(profile)
  const email = links.find((link) => link.kind === 'email')
  const elsewhere = links.filter((link) => link !== email)
  const address = profile.email
  const photo = aboutPortrait(settings.photo)

  return (
    // The badge hangs from this section's top and can be dragged anywhere in it.
    <section className="relative overflow-x-clip pt-36 pb-section-y md:pt-44">
      <PageGrid columns>
        <div className="col-span-8 grid content-start gap-3 sm:col-span-7">
          <h1 className="font-display text-heading-xlarge font-black uppercase text-pretty text-tertiary-ink">{content.name}</h1>
          <p className="mt-2 text-body-large font-semibold text-tertiary-ink">{content.role}</p>
          {settings.showStatusBadge && content.statusLabel && (
            <p className="flex items-center gap-2.5 text-body-small text-tertiary-muted">
              <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-secondary-500" />
              {content.statusLabel}
            </p>
          )}
        </div>

        <div data-about-photo="" className="about-photo">
          <LanyardPortrait
            photo={photo}
            sizes={PHOTO_SIZES}
            alt={content.name || profile.name}
            style={focusStyle(focusBeside(settings, 'photo'))}
          />
        </div>

        <div className="col-span-12 mt-stack sm:col-span-7">
          <p className="max-w-[39.44em] text-body-large font-medium text-pretty text-tertiary-ink">
            {content.bio.lead.map((run, index) => (
              <Fragment key={index}>
                {index > 0 && needsLeadingSpace(run.text) ? ' ' : ''}
                {/* The quieter ink, not the accent: coral is for actions (D5). */}
                {toneOf(run.accent) === 'highlight' ? <span className="text-tertiary-muted">{run.text}</span> : run.text}
              </Fragment>
            ))}
          </p>
          {content.bio.paragraphs.map((paragraph, index) => (
            <p key={index} className="mt-5 max-w-[39.44em] text-body-regular text-pretty text-tertiary-muted">
              {paragraph.text}
            </p>
          ))}

          {content.facts.length > 0 && (
            <dl className="mt-10 grid gap-6 sm:grid-cols-2">
              {content.facts.map((fact) => (
                <div key={fact.label}>
                  <dt className="font-mono text-caption text-tertiary-muted">{fact.label}</dt>
                  <dd className="mt-1 text-body-regular text-tertiary-ink">{fact.value}</dd>
                </div>
              ))}
            </dl>
          )}

          <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-4">
            {content.cvLabel && settings.cvHref && (
              <a href={settings.cvHref} className={BUTTON_PRIMARY}>
                {content.cvLabel}
              </a>
            )}
            {email && (
              <a
                href={email.href}
                className="break-all text-body-regular font-semibold text-tertiary-ink underline decoration-tertiary-ink/30 underline-offset-4 hover:decoration-tertiary-ink"
              >
                {address}
              </a>
            )}
            {email && <CopyAddress address={address} />}
          </div>

          {elsewhere.length > 0 && (
            <ul className="mt-6 flex flex-wrap gap-x-6">
              {elsewhere.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block py-2 type-button text-tertiary-ink underline-offset-4 hover:underline"
                  >
                    {link.label}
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
