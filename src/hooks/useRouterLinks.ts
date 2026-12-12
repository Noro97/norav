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
 * Most of the site links with the router's own <Link>. Two things cannot: the
 * imported kit sections, which render plain <a href> from their content, and a
 * post body, which is HTML from the CMS. Without this every such click reloads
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
 * reader is on stays the browser's jump; another page starts at its top, as
 * `useScrollToTopOnNavigate` says, so a link's fragment there is dropped. A
 * preview key rides in the fragment, so it goes along to the next page.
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
      // Like <Link>, a link to the address the reader is on replaces it, not pushes.
      const to = url.pathname + url.search + previewFragment(here.hash)
      const go = () => navigate(to, { replace: samePage && url.search === here.search })
      const transition = samePage ? undefined : loadedPageTransition()
      if (!transition) {
        go()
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

/** The sections of the page at an address, loaded. A post's page is already here. */
function preloadPage(pathname: string, snapshot: Snapshot, locale: Locale): Promise<unknown> {
  const { slug, locale: language } = readPath(pathname)
  const page = language === locale ? snapshot.pages.find((candidate) => candidate.slug === slug) : undefined
  return preloadSections(page ? page.blocks.map((block) => block.type) : [])
}

/** The current fragment when it carries a preview key, which the next page needs too. */
function previewFragment(hash: string): string {
  return /^#(.*&)?preview=/.test(hash) ? hash : ''
}

function savesData(): boolean {
  return (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true
}
