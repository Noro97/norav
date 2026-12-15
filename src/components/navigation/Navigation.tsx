import type { Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import { useContent } from '@/content/ContentProvider'
import { activeNavItem, useNavigation, type NavItem } from '@/content/navigation'
import { HOME_SLUG, hrefFor, PUBLISHED_LOCALES, readPath } from '@/content/routing'
import type { Locale } from '@norav/content-schema'
import { isLabSlug } from '@norav/content-schema/lab-pages'
import { Logo } from '@/components/brand/Logo'
import { PageGrid } from '@/components/layout/PageGrid'

// Comp B: secondary ink at rest, coral under the pointer (an action), ink for the page you're on.
const ITEM =
  'relative whitespace-nowrap px-1.5 py-2.5 sm:px-2.5 text-body-small font-medium text-tertiary-muted transition-colors duration-quick hover:text-primary-500 aria-[current=page]:text-tertiary-ink'

/** A menu link: a route through the router, or a plain link past it, which opens a new tab only to leave the site. */
function NavLink({ item, active }: { item: NavItem; active: boolean }) {
  const marker = active && (
    // Under the page you're on, in ink: coral is for actions only (D5).
    <span aria-hidden="true" className="absolute inset-x-1.5 bottom-1 h-0.5 rounded-full bg-primary-500 sm:inset-x-2.5" />
  )
  return item.external ? (
    <a
      href={item.href}
      target={item.newTab ? '_blank' : undefined}
      rel={item.newTab ? 'noopener noreferrer' : undefined}
      className={ITEM}
    >
      {item.label}
    </a>
  ) : (
    <Link to={item.href} aria-current={active ? 'page' : undefined} className={ITEM}>
      {item.label}
      {marker}
    </Link>
  )
}

/**
 * The same page in the other language. A plain link rather than a route: the other
 * language's copy is a snapshot this page hasn't loaded, so the switch loads that
 * page whole, prerendered, with its own. The Lab's pages are English only, so from
 * them it leads to the other language's home. The accessible name starts with the
 * visible code, so voice control finds it by what it says.
 */
export function LanguageSwitch({ slug, locale, className, full = false }: { slug: string; locale: Locale; className: string; full?: boolean }) {
  const other: Locale = locale === 'ru' ? 'en' : 'ru'
  const name = other === 'ru' ? 'Русский' : 'English'
  return (
    <a
      href={hrefFor(isLabSlug(slug) ? HOME_SLUG : slug, other)}
      hrefLang={other}
      lang={other}
      aria-label={full ? undefined : `${other.toUpperCase()}, ${name}`}
      className={className}
    >
      {full ? name : other.toUpperCase()}
    </a>
  )
}

/**
 * The name and the three pages, at every width.
 *
 * Three short words fit beside the logo on a 375px screen, so the phone gets
 * the same menu as the desktop: no sheet, and no dropdown labelled with the
 * page you're already on.
 */
export function Navigation({ ref }: { ref?: Ref<HTMLElement> }) {
  // isRefreshing is set the moment the manifest's checksum disagrees with the
  // one baked into this bundle — that is, when a different menu is already on
  // its way. Holding the items for that fetch is the lesser fault: a menu that
  // blinks is a load, a menu that offers a page which is not there is a
  // broken promise.
  const { locale, isRefreshing } = useContent()
  const { t } = useTranslation('common')
  const here = readPath(useLocation().pathname).slug
  // An item placed in the footer only stays out of this menu.
  const published = useNavigation().filter((item) => item.placement !== 'footer')
  const items = isRefreshing ? [] : published
  // Which item is lit follows the address: every item is a page.
  const active = activeNavItem(items, here)

  return (
    <header
      ref={ref}
      data-surface="chrome"
      className="fixed top-0 left-0 right-0 z-50 border-b border-tertiary-ink/[0.06] bg-tertiary-bg/80 backdrop-blur-md"
    >
      {/* On the page grid, so the logo starts on the same edge as every section below it. */}
      <PageGrid className="flex items-center justify-between gap-4 py-2">
        <Link
          to={hrefFor(HOME_SLUG, locale)}
          aria-label="norav.dev"
          aria-current={here === HOME_SLUG ? 'page' : undefined}
          className="flex items-center text-tertiary-ink transition-opacity hover:opacity-80"
        >
          <Logo className="h-6 w-auto" />
        </Link>

        <nav aria-label={t('nav.label')} className="min-w-0">
          {/* Scrolls rather than spilling if the CMS ever lists more than fits. */}
          <ul className="flex items-center gap-0.5 overflow-x-auto py-1 [scrollbar-width:none] sm:gap-1 lg:gap-3">
            {items.map((item) => (
              <li key={item.id}>
                <NavLink item={item} active={item === active} />
              </li>
            ))}
            {/* Below 640px the menu needs the room; the footer carries the switch there. */}
            {PUBLISHED_LOCALES.length > 1 && (
              <li className="hidden sm:block">
                <LanguageSwitch slug={here} locale={locale} className={ITEM} />
              </li>
            )}
          </ul>
        </nav>
      </PageGrid>
    </header>
  )
}
