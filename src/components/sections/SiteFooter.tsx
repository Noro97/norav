import { Link, useLocation } from 'react-router'
import { useBlock, useContent } from '@/content/ContentProvider'
import { useNavigation } from '@/content/navigation'
import { Logo } from '@/components/brand/Logo'
import { HOME_SLUG, hrefFor, PUBLISHED_LOCALES, readPath } from '@/content/routing'
import { LanguageSwitch } from '@/components/navigation/Navigation'
import type { BlockComponentProps } from '@/content/blocks'
import type { SiteFooterContent, SiteFooterSettings } from '@norav/content-schema'

// Comp B: secondary ink at rest, coral and an underline under the pointer.
const LINK =
  'break-words text-body-small text-tertiary-muted underline-offset-4 transition-colors duration-quick hover:text-primary-500 hover:underline'
const TITLE = 'mb-3 text-body-small font-semibold text-tertiary-ink'

/**
 * The bottom of every page: where else to go, how to reach me, and how the site
 * is built. The page links are the menu's own list, so the two can't disagree.
 * The words of the terminal's button are kept here, but the button is drawn by
 * TerminalSlot, above the terminal it opens.
 *
 * One item of the footer's grid (App.tsx), not a landmark of its own: it spans
 * the twelve columns, or the first eight from 1280 px, where the Lab takes the
 * last four, and lays its parts on those same columns (subgrid).
 */
export function SiteFooter({ blockId }: BlockComponentProps) {
  const block = useBlock<SiteFooterContent, SiteFooterSettings>('site_footer', blockId)
  const { locale } = useContent()
  const here = readPath(useLocation().pathname).slug
  // An item placed in the menu only stays out of the footer.
  const links = useNavigation().filter((item) => item.placement !== 'header')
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
            <li>
              <LanguageSwitch slug={here} locale={locale} className={LINK} full />
            </li>
          )}
        </ul>
      </nav>

      <div className="col-span-full sm:col-span-6 lg:col-span-4 xl:col-span-3">
        {content.reachLabel && <p className={TITLE}>{content.reachLabel}</p>}
        <ul className="space-y-2">
          <li>
            <a href={`mailto:${settings.email}`} className={LINK}>
              {content.emailLabel}
            </a>
          </li>
          {content.cvLabel && settings.cvHref && (
            <li>
              <a href={settings.cvHref} className={LINK}>
                {content.cvLabel}
              </a>
            </li>
          )}
          {content.socials.map((social) => (
            <li key={social.href}>
              <a href={social.href} target="_blank" rel="noopener noreferrer" className={LINK}>
                {social.label}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
