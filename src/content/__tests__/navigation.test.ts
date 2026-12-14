import { renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { activeNavItem, resolveTarget, useNavigation } from '../navigation'

const content = vi.hoisted(() => ({
  rows: [] as { id: string; data: Record<string, unknown> }[],
  locale: 'en',
}))
vi.mock('../ContentProvider', () => ({
  useCollection: () => content.rows,
  useContent: () => ({ locale: content.locale, snapshot: { pages: [{ slug: 'home', blocks: [{ anchorId: 'hero' }] }] } }),
  useAnchorPages: () => new Map(),
}))

const pages = [
  { slug: 'home', blocks: [{ anchorId: 'hero' }] },
  { slug: 'about', blocks: [{ anchorId: 'about' }, { anchorId: 'vibecoding' }] },
  { slug: 'skills', blocks: [{ anchorId: 'skills' }] },
  { slug: 'site', blocks: [{ anchorId: 'terminal' }] },
]
const index = new Map([
  ['hero', 'home'],
  ['about', 'about'],
  ['vibecoding', 'about'],
  ['skills', 'skills'],
  ['terminal', 'site'],
])

describe('resolveTarget', () => {
  it('uses the page the editor chose', () => {
    expect(resolveTarget(pages, 'about', 'about', index)).toBe('about')
  })

  it('does not let the anchor index override that choice', () => {
    // The bug this replaces: the index decided first, so every item with an
    // anchor ignored its Page field — which is every item.
    expect(resolveTarget(pages, 'about', 'vibecoding', index)).toBe('about')
  })

  it('keeps the chosen page even when its old section moved elsewhere', () => {
    // A page is the whole address: the menu does not send a reader somewhere
    // the editor did not pick because a section it once scrolled to moved.
    expect(resolveTarget(pages, 'home', 'skills', index)).toBe('home')
  })

  it('follows the section only when the chosen page is empty or gone', () => {
    const withEmpty = [...pages, { slug: 'automation', blocks: [] }]
    expect(resolveTarget(withEmpty, 'automation', 'skills', index)).toBe('skills')
    expect(resolveTarget(pages, 'retired', 'skills', index)).toBe('skills')
  })

  it('uses the page alone when the item names no section', () => {
    expect(resolveTarget(pages, 'skills', '', index)).toBe('skills')
  })

  it('falls back to the anchor when there is no page', () => {
    expect(resolveTarget(pages, '', 'terminal', index)).toBe('site')
  })

  it('lands on home when it can resolve neither', () => {
    expect(resolveTarget(pages, '', '', index)).toBe('home')
    expect(resolveTarget(pages, '', 'nowhere', index)).toBe('home')
  })
})

describe('useNavigation', () => {
  const item = (external: string, locale = 'en') => {
    content.locale = locale
    content.rows = [{ id: 'x', data: { label: 'X', page: '', external, footerOnly: true } }]
    return renderHook(() => useNavigation()).result.current[0]
  }

  it('opens a full URL in a new tab', () => {
    expect(item('https://github.com/Noro97')).toMatchObject({ href: 'https://github.com/Noro97', external: true, newTab: true })
  })

  it('opens a protocol-relative address in a new tab, since it names another host', () => {
    expect(item('//example.com/x')).toMatchObject({ external: true, newTab: true })
    // Browsers read a backslash there as a slash, and drop a tab or a newline from any address.
    expect(item('/\\example.com/x')).toMatchObject({ external: true, newTab: true })
    expect(item('/\t/example.com/x')).toMatchObject({ external: true, newTab: true })
    expect(item('/\n/example.com/x')).toMatchObject({ external: true, newTab: true })
  })

  it("loads a path this site doesn't route in the same tab, as written in either language", () => {
    // /lab/ is another project behind a rewrite, in English only.
    expect(item('/lab/')).toMatchObject({ href: '/lab/', page: null, external: true, newTab: false, placement: 'footer' })
    expect(item('/lab/', 'ru')).toMatchObject({ href: '/lab/', external: true, newTab: false })
  })

  it('leads a page item to its route, in the same tab', () => {
    content.locale = 'en'
    content.rows = [{ id: 'home', data: { label: 'Home', page: 'home', external: '' } }]
    expect(renderHook(() => useNavigation()).result.current[0]).toMatchObject({ href: '/', external: false, newTab: false })
  })
})

describe('useNavigation placement', () => {
  const placed = (data: Record<string, unknown>) => {
    content.locale = 'en'
    content.rows = [{ id: 'x', data: { label: 'X', page: 'home', external: '', ...data } }]
    return renderHook(() => useNavigation()).result.current[0]?.placement
  }

  it('lists an item where its placement says', () => {
    expect(placed({ placement: 'header' })).toBe('header')
    expect(placed({ placement: 'footer' })).toBe('footer')
    expect(placed({ placement: 'both' })).toBe('both')
  })

  it('reads a row saved before placement as it always was: footer only, or both', () => {
    expect(placed({ footerOnly: true })).toBe('footer')
    expect(placed({ footerOnly: false })).toBe('both')
    expect(placed({})).toBe('both')
  })

  it('lets placement win over the older flag', () => {
    expect(placed({ placement: 'header', footerOnly: true })).toBe('header')
  })
})

describe('activeNavItem', () => {
  const item = (id: string, page: string | null) => ({
    id,
    label: id,
    href: page ? `/${page}` : 'https://example.com',
    page,
    external: page === null,
    newTab: page === null,
    placement: 'both' as const,
  })
  const items = [
    item('home', 'home'),
    item('overview', 'work'),
    item('projects', 'work'),
    item('writing', 'writing'),
    item('cv', null),
  ]

  it('lights the item whose page this is', () => {
    expect(activeNavItem(items, 'writing')?.id).toBe('writing')
  })

  it('lights the nearest page above a nested one', () => {
    expect(activeNavItem(items, 'writing/content-pipelines')?.id).toBe('writing')
    expect(activeNavItem(items, 'work/merch')?.id).toBe('overview')
  })

  it('lights Home only at home, never as the parent of everything', () => {
    expect(activeNavItem(items, 'home')?.id).toBe('home')
    expect(activeNavItem(items, 'about')).toBeUndefined()
  })

  it('lights one item when two lead to the same page', () => {
    expect(activeNavItem(items, 'work')?.id).toBe('overview')
  })
})
