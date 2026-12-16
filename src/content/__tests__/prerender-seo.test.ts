import { describe, expect, it, vi } from 'vitest'
import type { Snapshot } from '@norav/content-schema'

/**
 * The committed snapshots carry none of what the CMS can now say about a page, so these
 * render copies of them that do. The files themselves stay as the CMS published them.
 */
vi.mock('@/content/snapshot.en.json', async (importOriginal) => {
  const { default: original } = await importOriginal<{ default: Snapshot }>()
  const flag = (slug: string, flags: object) => (page: Snapshot['pages'][number]) => (page.slug === slug ? { ...page, ...flags } : page)
  const pages = original.pages
    .map(flag('contact', { canonical: '/work/proof' }))
    .map(flag('about', { noindex: true }))
    .map(flag('writing', { canonical: 'https://example.com/elsewhere' }))
  return {
    default: {
      ...original,
      pages,
      redirects: [
        { from: '/old', to: '/work/proof', permanent: true },
        // The address of a page: the page wins.
        { from: '/work', to: '/about', permanent: false },
      ],
    },
  }
})
vi.mock('@/content/snapshot.ru.json', async (importOriginal) => {
  const { default: original } = await importOriginal<{ default: Snapshot }>()
  return {
    default: {
      ...original,
      pages: original.pages.map((page) => (page.slug === 'contact' ? { ...page, canonical: '/ru/work/proof' } : page)),
      redirects: [{ from: '/ru/old', to: '/ru/work/proof', permanent: true }],
    },
  }
})

const route = async (path: string) => {
  const { routes } = await import('@/entry-server')
  return routes().find((candidate) => candidate.path === path)!
}

describe('a page that names its own canonical', () => {
  it('is counted as that site path, and names no translation', async () => {
    const contact = await route('/contact')
    expect(contact.canonical).toBe('https://norav.dev/work/proof')
    expect(contact.alternates).toEqual([])
    const russian = await route('/ru/contact')
    expect(russian.canonical).toBe('https://norav.dev/ru/work/proof')
    expect(russian.alternates).toEqual([])
  })

  it('keeps an https address as it was written', async () => {
    const writing = await route('/writing')
    expect(writing.canonical).toBe('https://example.com/elsewhere')
    expect(writing.alternates).toEqual([])
  })

  it('leaves a page that names none at its own address, with its translations', async () => {
    const yerkir = await route('/work/yerkir')
    expect(yerkir.canonical).toBe('https://norav.dev/work/yerkir')
    expect(yerkir.alternates.map((alternate) => alternate.hreflang)).toEqual(['en', 'ru', 'x-default'])
    expect(yerkir.noindex).toBeUndefined()
  })
})

describe('a page that asks to stay out of search', () => {
  it('passes noindex on to the head, and no other page gets it', async () => {
    const { routes } = await import('@/entry-server')
    expect(routes().filter((candidate) => candidate.noindex).map((candidate) => candidate.path)).toEqual(['/about'])
  })

  it('writes the robots tag into its prerendered head', async () => {
    const { fillShell } = await import('../../../scripts/prerender.mjs')
    const about = await route('/about')
    const html = fillShell('<html><head></head><body><div id="root"></div></body></html>', { ...about, body: '' })
    expect(html).toContain('<meta name="robots" content="noindex" />')
  })
})

describe('the redirects the build writes stubs for', () => {
  it('are every language’s, with the language they are written in', async () => {
    const { redirects } = await import('@/entry-server')
    expect(redirects()).toEqual([
      { from: '/old', to: '/work/proof', permanent: true, locale: 'en' },
      { from: '/ru/old', to: '/ru/work/proof', permanent: true, locale: 'ru' },
    ])
  })

  it('never include an address a page already has', async () => {
    const { redirects } = await import('@/entry-server')
    expect(redirects().map((redirect) => redirect.from)).not.toContain('/work')
  })
})
