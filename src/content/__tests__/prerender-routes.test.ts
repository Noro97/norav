import { describe, expect, it } from 'vitest'
import en from '@/content/snapshot.en.json'
import type { Snapshot } from '@norav/content-schema'
import { isLabSlug } from '@norav/content-schema/lab-pages'
import { isRedirectedByServer } from '@norav/content-schema/redirects'
import ru from '@/content/snapshot.ru.json'
import { postCoverOf } from '../post-view'
import { postsOf } from '../posts'

const posts = postsOf(en as unknown as Snapshot)

describe('the routes the build prerenders', () => {
  it('give each post with no cover image the cover drawn from its body, where its page asks for it', async () => {
    const { routes } = await import('@/entry-server')
    const drawn = routes().filter((route) => route.cover)
    expect(drawn.length).toBeGreaterThan(0)
    for (const route of drawn) {
      const post = posts.find((candidate) => route.path.endsWith(`/writing/${candidate.slug}`))!
      expect(route.cover!.src).toBe(postCoverOf(post).src)
      expect(route.cover!.svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 1200 300"/)
      expect(route.cover!.svg).toContain('<rect')
    }
  })

  it('give no page a cover', async () => {
    const { routes } = await import('@/entry-server')
    expect(routes().filter((route) => route.cover && !route.path.includes('/writing/'))).toEqual([])
  })

  it('give `site` no address in any language: it is every page\'s footer, not a page', async () => {
    const { routes } = await import('@/entry-server')
    const paths = routes().map((route) => route.path)
    expect(paths).toContain('/work')
    expect(paths.filter((path) => /(^|\/)site$/.test(path))).toEqual([])
  })
})

describe('the routes and vercel.json’s redirects', () => {
  it('give no page, and name as no alternate, an address vercel.json redirects, such as /ru/lab', async () => {
    const { routes } = await import('@/entry-server')
    const all = routes()
    expect(all.filter((route) => isRedirectedByServer(route.path)).map((route) => route.path)).toEqual([])
    const named = all.flatMap((route) => route.alternates.map((alternate) => new URL(alternate.href).pathname))
    expect(named.filter((path) => isRedirectedByServer(path))).toEqual([])
  })

  it('agree with isLabSlug, the part of the rule the entry carries for the menu and the head', async () => {
    const { hrefFor } = await import('@/content/routing')
    const slugs = [...(ru as unknown as Snapshot).pages.map((page) => page.slug), 'lab', 'lab/thermal', 'laboratory', 'work/lab']
    for (const slug of slugs) expect(isLabSlug(slug), slug).toBe(isRedirectedByServer(hrefFor(slug, 'ru')))
  })
})

describe('the app at /site', () => {
  it('draws the not-found page in either language, its footer hidden and empty', async () => {
    const { renderRoute } = await import('@/entry-server')
    for (const path of ['/site', '/ru/site']) {
      const html = await renderRoute(path)
      expect(html, path).toMatch(/<h1 [^>]*>(This page does not exist|Такой страницы нет)<\/h1>/)
      // Kept in the document, so the footer's link handling is attached when the reader moves on to a page.
      expect(html, path).toMatch(/<footer hidden=""[^>]*><\/footer>/)
    }
  })
})

describe('the footer, since migration 0051', () => {
  it('ends a real page with the one footer landmark: its links and the terminal\'s button, then the Lab', async () => {
    const { renderRoute } = await import('@/entry-server')
    const html = await renderRoute('/work')
    expect(html.match(/<footer\b/g)).toHaveLength(1)
    expect(html).not.toMatch(/<footer hidden/)
    const footer = html.slice(html.indexOf('<footer'))
    const terminal = footer.indexOf('aria-haspopup="dialog"')
    expect(terminal).toBeGreaterThan(footer.indexOf('href="/contact"'))
    expect(footer.indexOf('Open the Lab')).toBeGreaterThan(terminal)
  })

  it('holds the Lab on the home page too, every exhibit a link in the HTML (migration 0088)', async () => {
    const { renderRoute } = await import('@/entry-server')
    const html = await renderRoute('/')
    const main = html.slice(0, html.indexOf('<footer'))
    expect(main).toContain('Open the Lab')
    expect(main.match(/<article class="lab-slide\b/g)!.length).toBeGreaterThan(10)
    expect(html.slice(html.indexOf('<footer'))).toContain('Open the Lab')
  })
})
