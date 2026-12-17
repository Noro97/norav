import { useEffect, useRef } from 'react'
import { Link, useLocation } from 'react-router'
import { useBlock, useContent } from '@/content/ContentProvider'
import { useNavigation } from '@/content/navigation'
import { Logo } from '@/components/brand/Logo'
import { HOME_SLUG, hrefFor, PUBLISHED_LOCALES, readPath } from '@/content/routing'
import { LanguageSwitch } from '@/components/navigation/Navigation'
import { ContactGlyph } from '@/components/ui/ContactGlyph'
import { ICON_BUTTON } from '@/components/ui/button'
import { contactLinks } from '@/content/contacts'
import { useProfile } from '@/content/useProfile'
import { useAppStore } from '@/store/useAppStore'
import type { BlockComponentProps } from '@/content/blocks'
import type { SiteFooterContent, SiteFooterSettings } from '@norav/content-schema'

// Comp B: secondary ink at rest, coral and an underline under the pointer.
const LINK =
  'break-words text-body-small text-tertiary-muted underline-offset-4 transition-colors duration-quick hover:text-primary-500 hover:underline'
const TITLE = 'mb-3 text-body-small font-semibold text-tertiary-ink'

/**
 * The bottom of every page: where else to go, how to reach me, and how the site
 * is built. The page links are the menu's own list, every item of it, so the two
 * can't disagree. The address and the profiles are icons, each named by its link,
 * from the published profile; the CV stays words, a document rather than a way to
 * reach me (owner, 2026-12-16).
 * The terminal's button sits under the CV in the same column, the last way in, and opens
 * the terminal as a window in the middle of the screen (TerminalSlot draws it), so it takes
 * no row of its own at the bottom (owner, 2026-12-17).
 *
 * One item of the footer's grid (App.tsx), not a landmark of its own: it spans
 * the twelve columns, or the first eight from 1280 px, where the Lab takes the
 * last four, and lays its parts on those same columns (subgrid).
 */
export function SiteFooter({ blockId }: BlockComponentProps) {
  const block = useBlock<SiteFooterContent, SiteFooterSettings>('site_footer', blockId)
  const { locale } = useContent()
  const here = readPath(useLocation().pathname).slug
  const links = useNavigation()
  const contacts = contactLinks(useProfile())
  const terminalOpen = useAppStore((state) => state.terminalOpen)
  const setTerminalOpen = useAppStore((state) => state.setTerminalOpen)
  const terminalButton = useRef<HTMLButtonElement>(null)
  const terminalWasOpen = useRef(false)
  // Focus comes back to the button as the terminal closes. The dialog returns it to whatever had
  // focus when it opened, which in Safari, where a click doesn't focus a button, is the page.
  useEffect(() => {
    if (terminalWasOpen.current && !terminalOpen) terminalButton.current?.focus({ preventScroll: true })
    terminalWasOpen.current = terminalOpen
  }, [terminalOpen])
  if (!block) return null
  const { content, settings } = block

  return (
    <div className="col-span-full grid grid-cols-subgrid gap-y-10 xl:col-span-8">
      <div className="col-span-full lg:col-span-4 xl:col-span-3">
        <Link
          to={hrefFor(HOME_SLUG, locale)}
          aria-label="norav.dev"
          className="inline-flex items-center text-tertiary-ink transition-opacity hover:opacity-80"
        >
          <Logo className="h-7 w-auto" />
        </Link>
        {content.tagline && <p className="mt-5 max-w-[14em] text-body-regular font-semibold text-tertiary-ink">{content.tagline}</p>}
        {content.colophon && <p className="mt-4 max-w-[34.8em] text-caption text-tertiary-muted">{content.colophon}</p>}
      </div>

      <nav aria-label={content.linksLabel || undefined} className="col-span-full sm:col-span-6 lg:col-span-4 xl:col-span-2">
        {content.linksLabel && <p className={TITLE}>{content.linksLabel}</p>}
        <ul className="space-y-2">
          {links.map((item) => (
            <li key={item.id}>
              {item.external ? (
                // Not a router Link, which would draw NotFound for /lab/. useRouterLinks lets it through to the server.
                <a
                  href={item.href}
                  target={item.newTab ? '_blank' : undefined}
                  rel={item.newTab ? 'noopener noreferrer' : undefined}
                  className={LINK}
                >
                  {item.label}
                </a>
              ) : (
                <Link to={item.href} className={LINK}>
                  {item.label}
                </Link>
              )}
            </li>
          ))}
          {PUBLISHED_LOCALES.length > 1 && (
            <li className="pt-1">
              <LanguageSwitch slug={here} locale={locale} />
            </li>
          )}
        </ul>
      </nav>

      <div className="col-span-full sm:col-span-6 lg:col-span-4 xl:col-span-3">
        {content.reachLabel && <p className={TITLE}>{content.reachLabel}</p>}
        <ul className="flex flex-wrap gap-2">
          {contacts.map((contact) => {
            const away = contact.kind !== 'email'
            const name = away ? contact.label : content.emailLabel || contact.label
            return (
              <li key={contact.kind}>
                <a
                  href={contact.href}
                  target={away ? '_blank' : undefined}
                  rel={away ? 'noopener noreferrer' : undefined}
                  aria-label={name}
                  title={name}
                  className={ICON_BUTTON}
                >
                  <ContactGlyph kind={contact.kind} />
                </a>
              </li>
            )
          })}
        </ul>
        {content.cvLabel && settings.cvHref && (
          <p className="mt-4">
            <a href={settings.cvHref} className={LINK}>
              {content.cvLabel}
            </a>
          </p>
        )}
        {content.terminalOpenLabel && (
          <p className="mt-3">
            <button
              ref={terminalButton}
              type="button"
              aria-haspopup="dialog"
              aria-expanded={terminalOpen}
              onClick={() => setTerminalOpen(true)}
              className="font-mono text-body-small text-tertiary-muted transition-colors duration-quick hover:text-primary-500"
            >
              {content.terminalOpenLabel}
            </button>
          </p>
        )}
      </div>
    </div>
  )
}
