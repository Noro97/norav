import { useId, useRef, useState, type KeyboardEvent, type MouseEvent, type Ref } from 'react'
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

/** One code of the language switch, padded to 28 px tall, still a finger's target. Its focus ring is inside it, since the metal round it clips what it holds. */
const LANGUAGE = 'rounded-full px-2.5 py-1 font-mono text-caption font-semibold transition-colors duration-quick focus-visible:-outline-offset-2'

/** A menu link: a route through the router, or a plain link past it, which opens a new tab only to leave the site. */
function NavLink({ item, active }: { item: NavItem; active: boolean }) {
  const marker = active && (
    // Under the page you're on, in ink: coral is for actions only (D5).
    <span aria-hidden="true" className="absolute inset-x-1.5 bottom-1 h-0.5 rounded-full bg-primary-500 sm:inset-x-2.5" />
  )
  const own = {
    'aria-current': active ? ('page' as const) : undefined,
    className: ITEM,
    children: (
      <>
        {item.label}
        {marker}
      </>
    ),
  }
  return item.external ? (
    <a href={item.href} target={item.newTab ? '_blank' : undefined} rel={item.newTab ? 'noopener noreferrer' : undefined} {...own} />
  ) : (
    <Link to={item.href} {...own} />
  )
}

/** Each language's own name, said to a screen reader after its two-letter code. */
const LANGUAGE_NAMES: Record<Locale, string> = { en: 'English', ru: 'Русский' }

/**
 * The languages as a two-way switch, EN and RU, the one you're reading filled (owner, 2026-12-17;
 * it was the other language's name in words). Alike in the menu and the footer. The other
 * language is a plain link rather than a route: its copy is a snapshot this page hasn't loaded,
 * so the switch loads that page whole, prerendered, with its own. Every page carries what makes
 * that quick and keeps the reader's place, src/lib/keep-place.ts, which finds the link by its
 * `hreflang`. The Lab's pages are English only, so from them it leads to the other language's home. A screen reader hears each code
 * and then the language's own name, so "RU", which a voice command names, is in the name too.
 */
export function LanguageSwitch({ slug, locale, className = '' }: { slug: string; locale: Locale; className?: string }) {
  const target = isLabSlug(slug) ? HOME_SLUG : slug
  return (
    <div className={`metal [--rim:1.5px] inline-flex items-center p-[3px] ${className}`}>
      {PUBLISHED_LOCALES.map((code) => {
        const label = (
          <>
            {code.toUpperCase()}
            <span className="sr-only">, {LANGUAGE_NAMES[code]}</span>
          </>
        )
        return code === locale ? (
          <span key={code} aria-current="true" lang={code} className={`${LANGUAGE} bg-tertiary-ink text-tertiary-bg`}>
            {label}
          </span>
        ) : (
          <a key={code} href={hrefFor(target, code)} hrefLang={code} lang={code} className={`${LANGUAGE} text-tertiary-muted hover:text-primary-500`}>
            {label}
          </a>
        )
      })}
    </div>
  )
}

/** Three bars, or a cross while the panel is open. Drawn here rather than taken from lucide, whose two icons cost the entry about 0.3 KB more. */
function MenuGlyph({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d={open ? 'M18 6 6 18M6 6l12 12' : 'M4 5h16M4 12h16M4 19h16'} />
    </svg>
  )
}

/** The menu's items and the language switch: one list, in a row from 768 px or in the phone's panel. */
interface NavItemsProps {
  items: NavItem[]
  active: NavItem | undefined
  here: string
  locale: Locale
  className: string
  /** `flex` in the panel, where a link takes its padding's height and so a whole row to the finger. */
  itemClass?: string
}

function NavItems({ items, active, here, locale, className, itemClass }: NavItemsProps) {
  return (
    <ul className={className}>
      {items.map((item) => (
        <li key={item.id} className={itemClass}>
          <NavLink item={item} active={item === active} />
        </li>
      ))}
      {PUBLISHED_LOCALES.length > 1 && (
        <li className="flex items-center py-2">
          <LanguageSwitch slug={here} locale={locale} />
        </li>
      )}
    </ul>
  )
}

/**
 * The name and the menu: every item of the CMS's list, as the footer has it.
 *
 * From 768 px the items sit in a row beside the logo. Below, five pages and the
 * language don't fit beside it, so a button opens them in a panel under the bar,
 * which closes on a choice, on Escape and with the button.
 */
export function Navigation({ ref }: { ref?: Ref<HTMLElement> }) {
  // isRefreshing is set the moment the manifest's checksum disagrees with the
  // one baked into this bundle — that is, when a different menu is already on
  // its way. Holding the items for that fetch is the lesser fault: a menu that
  // blinks is a load, a menu that offers a page which is not there is a
  // broken promise.
  const { locale, isRefreshing } = useContent()
  const { t } = useTranslation('common')
  const { pathname } = useLocation()
  const here = readPath(pathname).slug
  const published = useNavigation()
  const items = isRefreshing ? [] : published
  // Which item is lit follows the address: every item is a page.
  const active = activeNavItem(items, here)
  // Open on the page it was opened on. Any other address closes it for good, the browser's Back
  // included, or it would be open again on the way back to that page.
  const [openOn, setOpenOn] = useState<string | null>(null)
  if (openOn !== null && openOn !== pathname) setOpenOn(null)
  const open = openOn === pathname
  const setOpen = (next: boolean) => setOpenOn(next ? pathname : null)
  const panel = useId()
  const button = useRef<HTMLButtonElement>(null)

  // Focus goes back to the button, rather than to the page, when the panel it was in goes.
  const close = () => {
    setOpen(false)
    button.current?.focus()
  }
  const closeOnEscape = (event: KeyboardEvent) => {
    if (event.key === 'Escape') close()
  }
  // A link chosen closes it too: the page it leads to may be this one, or outside the app.
  const closeOnChoice = (event: MouseEvent) => {
    if (open && (event.target as Element).closest('a')) close()
  }

  return (
    <header
      ref={ref}
      data-surface="chrome"
      className="fixed top-0 left-0 right-0 z-50 border-b border-tertiary-ink/[0.06] bg-tertiary-bg/80 backdrop-blur-md"
    >
      <nav aria-label={t('nav.label')} onClick={closeOnChoice}>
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
          <div className="hidden min-w-0 md:block">
            {/* Scrolls rather than spilling if the CMS ever lists more than fits. */}
            <NavItems
              items={items}
              active={active}
              here={here}
              locale={locale}
              className="flex items-center gap-1 overflow-x-auto py-1 [scrollbar-width:none] lg:gap-3"
            />
          </div>
          <button
            ref={button}
            type="button"
            aria-expanded={open}
            aria-controls={panel}
            aria-label={t('nav.menu')}
            onClick={() => setOpen(!open)}
            onKeyDown={closeOnEscape}
            // 44 px to the finger, and no taller in the bar than the links it stands for. The ring is inside, clear of the screen's edge.
            className={`${ITEM} -my-1.5 flex size-11 items-center justify-center rounded-full focus-visible:-outline-offset-2 md:hidden`}
          >
            <span className="metal [--rim:1.5px] flex size-9 shrink-0 items-center justify-center text-tertiary-ink">
              <MenuGlyph open={open} />
            </span>
          </button>
        </PageGrid>
        {open && (
          // In the bar's flow, so the bar grows over the page to hold it.
          <div id={panel} onKeyDown={closeOnEscape} className="border-t border-tertiary-ink/[0.06] md:hidden">
            <PageGrid>
              <NavItems items={items} active={active} here={here} locale={locale} className="flex flex-col py-3" itemClass="flex" />
            </PageGrid>
          </div>
        )}
      </nav>
    </header>
  )
}
