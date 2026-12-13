import { useEffect, type RefObject } from 'react'
import { useNavigate } from 'react-router'
import type { Locale, Snapshot } from '@norav/content-schema'
import { rendersHere } from '@/content/address'
import { preloadSections } from '@/content/blocks'
import { useContent } from '@/content/ContentProvider'
import { readPath } from '@/content/routing'
import { loadedPageTransition, loadPageTransition } from '@/lib/load-page-transition'

/**
 * Sends plain links to pages of this site through the router, as one motion.
 *
 * Most of the site links with the router's own <Link>. A post body cannot: it is
 * HTML from the CMS, with plain <a href>. Without this every such click reloads
 * the whole application to show a page it already has. So a click on a link
 * inside `root` that leads to a page of this site becomes a router navigation;
 * everything a browser should keep handling — a new tab, a modified click, a
 * download, another origin, mail — is left alone. It listens on `root`, below
 * React's own listener, so it also takes the clicks on a <Link> inside it.
 *
 * So is an address on this origin that the app can't draw with the copy it
 * holds (`rendersHere`). The router would show its NotFound and never ask the
 * server, which is the only one that knows /lab/ is the Lab, /cv is a file, and
 * /ru/… is the other language's prerendered page.
 *
 * Another page arrives in a view transition (`src/lib/page-transition.ts`). Its
 * sections and the transition's own code are fetched when the link is pointed
 * at, focused or touched, unless the reader's device asks to save data; a click
 * before the code arrives navigates as before. A fragment on the page the
 * reader is on stays the browser's jump. On another page a fragment that names
 * one of its sections goes along, and the reader lands there
 * (`useScrollToTopOnNavigate`); any other starts the page at its top and is
 * dropped. Landing on a section waits for the page's sections to be drawn, so
 * the reader doesn't land on a loader. A preview key rides in the fragment, so
 * it goes along to the next page.
 */
export function useRouterLinks(root: RefObject<HTMLElement | null>) {
  const navigate = useNavigate()
  const { snapshot, locale, isPreview } = useContent()

  useEffect(() => {
    const element = root.current
    if (!element) return

    /** The link an event is on, if it leads to a page this app draws. */
    const routed = (event: Event) => {
      const link = (event.target as Element | null)?.closest?.('a[href]')
      if (!(link instanceof HTMLAnchorElement)) return undefined
      if (link.target && link.target !== '_self') return undefined
      if (link.hasAttribute('download')) return undefined
      const url = new URL(link.href, window.location.href)
      if (url.origin !== window.location.origin) return undefined
      if (!rendersHere(url.pathname, snapshot, locale, isPreview)) return undefined
      return { link, url }
    }

    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const found = routed(event)
      if (!found) return
      const { link, url } = found
      const here = window.location
      const samePage = url.pathname === here.pathname
      if (samePage && url.search === here.search && url.hash) return

      event.preventDefault()
      const section = samePage ? undefined : sectionOf(url, snapshot, locale)
      const fragment = [section, previewKey(here.hash)].filter(Boolean).join('&')
      const to = url.pathname + url.search + (fragment && `#${fragment}`)
      // Like <Link>, a link to the address the reader is on replaces it, not pushes.
      const go = () => navigate(to, { replace: samePage && url.search === here.search })
      const transition = samePage ? undefined : loadedPageTransition()
      if (!transition) {
        if (section) void preloadPage(url.pathname, snapshot, locale).then(go, go)
        else go()
        return
      }
      transition.transitionTo({
        go,
        ready: preloadPage(url.pathname, snapshot, locale),
        title: link.closest('h1, h2, h3'),
      })
    }

    const onIntent = (event: Event) => {
      if (savesData()) return
      const found = routed(event)
      if (!found) return
      void loadPageTransition()
      void preloadPage(found.url.pathname, snapshot, locale).catch(() => {})
    }

    element.addEventListener('click', onClick)
    element.addEventListener('pointerover', onIntent, { passive: true })
    element.addEventListener('focusin', onIntent)
    element.addEventListener('touchstart', onIntent, { passive: true })
    return () => {
      element.removeEventListener('click', onClick)
      element.removeEventListener('pointerover', onIntent)
      element.removeEventListener('focusin', onIntent)
      element.removeEventListener('touchstart', onIntent)
    }
  }, [root, navigate, snapshot, locale, isPreview])
}

/** The page this app draws at an address, in the reader's language. */
function pageAt(pathname: string, snapshot: Snapshot, locale: Locale) {
  const { slug, locale: language } = readPath(pathname)
  return language === locale ? snapshot.pages.find((candidate) => candidate.slug === slug) : undefined
}

/** The sections of the page at an address, loaded. A post's page is already here. */
function preloadPage(pathname: string, snapshot: Snapshot, locale: Locale): Promise<unknown> {
  const page = pageAt(pathname, snapshot, locale)
  return preloadSections(page ? page.blocks.map((block) => block.type) : [])
}

/** The section of the linked page that the link's fragment names, if the page has one by that name. */
function sectionOf(url: URL, snapshot: Snapshot, locale: Locale): string | undefined {
  const name = url.hash.slice(1).split('&')[0]
  if (!name) return undefined
  return pageAt(url.pathname, snapshot, locale)?.blocks.some((block) => block.anchorId === name) ? name : undefined
}

/** The preview key the current fragment carries, which the next page needs too. */
function previewKey(hash: string): string | undefined {
  return /(?:^#|&)(preview=[^&]*)/.exec(hash)?.[1]
}

function savesData(): boolean {
  return (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true
}
