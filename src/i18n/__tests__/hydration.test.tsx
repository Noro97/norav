import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// main.tsx reports web vitals as it loads; there is nothing to measure here.
vi.mock('@/lib/webVitals', () => ({ reportWebVitals: () => {} }))

const roots = vi.hoisted(() => [] as Root[])
const recoverableErrors = vi.hoisted(() => [] as unknown[])

// main.tsx's own hydrateRoot, kept so each page can be unmounted before the next one,
// and listened to: React reports a mismatch it recovered from to onRecoverableError.
vi.mock('react-dom/client', async (importOriginal) => {
  const client = await importOriginal<typeof import('react-dom/client')>()
  return {
    ...client,
    hydrateRoot: (...[container, children, options]: Parameters<typeof client.hydrateRoot>) => {
      const root = client.hydrateRoot(container, children, {
        ...options,
        onRecoverableError: (error) => recoverableErrors.push(error),
      })
      roots.push(root)
      return root
    },
  }
})

const PAGE_TIMEOUT = 20_000

let consoleErrors: string[] = []
const jsdomScrollIntoView = Element.prototype.scrollIntoView

// The server's renderer and the browser's share this process, so React sees both on one
// context provider. A reader's browser only ever has the one.
const BOTH_RENDERERS_IN_ONE_PROCESS = /^Detected multiple renderers concurrently rendering the same context provider/

beforeEach(() => {
  recoverableErrors.length = 0
  consoleErrors = []
  // React reports an attribute that differs to console.error only, and an act warning
  // or a render error lands there too, so every other one fails the page.
  vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
    const text = args.map(String).join(' ')
    if (!BOTH_RENDERERS_IN_ONE_PROCESS.test(text)) consoleErrors.push(text)
  })
  // Never answers, so ContentProvider's idle check for a newer publish stays quiet.
  vi.stubGlobal('fetch', () => new Promise(() => {}))
  // The terminal scrolls itself into view as it opens; jsdom has no layout to scroll.
  Element.prototype.scrollIntoView = () => {}
})

afterEach(() => {
  roots.splice(0).forEach((root) => root.unmount())
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  Element.prototype.scrollIntoView = jsdomScrollIntoView
})

const hydrationProblems = () => [...recoverableErrors.map(String), ...consoleErrors]

/**
 * React's server renderer leaves each context holding the value its last render provided,
 * and restores them only as its next render starts. Here the browser half runs in the
 * same process, and would read the prerender's router as one around its own. An empty
 * render through the same module puts every context back.
 */
async function resetServerContexts() {
  const { prerenderToNodeStream } = await import('react-dom/static')
  const { prelude } = await prerenderToNodeStream(<></>)
  for await (const chunk of prelude) void chunk
}

const isHydrated = (element: Element) => Object.keys(element).some((key) => key.startsWith('__reactFiber$'))

/**
 * A page as a reader gets it: prerendered as the build does, then loaded by main.tsx from
 * a fresh module graph, so every lazy section and every string the entry doesn't carry
 * starts unloaded. Returns the element showing `label` in the server's markup, once
 * React has hydrated it. If the strings came too late, React throws that markup away.
 */
async function openPage(path: string, label: string) {
  vi.resetModules()
  const { renderRoute } = await import('@/entry-server')
  const html = await renderRoute(path)
  await resetServerContexts()

  vi.resetModules()
  window.history.replaceState(null, '', path)
  document.body.innerHTML = `<div id="root" data-prerendered="${path}">${html}</div>`
  const fromServer = screen.getByText(label)

  const { default: i18n } = await import('i18next')
  await import('@/main')
  const locale = /^\/ru(\/|$)/.test(path) ? 'ru' : 'en'
  const hadStringsBeforeHydrating = i18n.hasResourceBundle(locale, 'projects')

  // Settled before any assertion can fail, so this page never hydrates into the next one.
  await waitFor(() => expect(isHydrated(fromServer) || !fromServer.isConnected).toBe(true))
  expect(hadStringsBeforeHydrating).toBe(false)
  expect(fromServer.isConnected).toBe(true)
  expect(fromServer).toHaveTextContent(label)
  return { i18n, fromServer }
}

describe('a prerendered page whose sections read the projects strings', () => {
  it.each([
    ['/work/norav', 'Context'],
    ['/ru/work/norav', 'Контекст'],
  ])(
    '%s hydrates with them',
    async (path, label) => {
      await openPage(path, label)
      expect(hydrationProblems().join('\n\n')).toBe('')
    },
    PAGE_TIMEOUT,
  )

  it(
    '/work/proof hydrates its case study and mounts its demo with them',
    async () => {
      await openPage('/work/proof', 'Context')
      expect(await screen.findByRole('button', { name: 'Start Verification' })).toBeInTheDocument()
      expect(hydrationProblems().join('\n\n')).toBe('')
    },
    PAGE_TIMEOUT,
  )
})

describe('a demo', () => {
  it.each(['/work/proof', '/demos/merchforge', '/ru/demos/merchforge', '/demos/nexusroute', '/demos/filtergraph', '/ru/demos/omnigrid'])(
    '%s is prerendered with its blueprint, hidden from screen readers, and none of its controls',
    async (path) => {
      vi.resetModules()
      const { renderRoute } = await import('@/entry-server')
      document.body.innerHTML = await renderRoute(path)
      await resetServerContexts()
      const stage = document.querySelector('[data-demo]')!
      expect(stage.querySelector(':scope > [aria-hidden="true"][inert]')).not.toBeNull()
      expect(stage.querySelector('button, input:not([disabled])')).toBeNull()
    },
    PAGE_TIMEOUT,
  )

  it.each([
    ['/work/proof', 'Proof App', 'Start Verification'],
    ['/ru/demos/merchforge', 'MerchForge', 'Футболка'],
  ])(
    '%s keeps the heading it was prerendered with while its demo comes in',
    async (path, title, control) => {
      // The heading is the page's largest text: it must be the server's, never redrawn once the demo's code arrives.
      const { fromServer } = await openPage(path, title)
      expect(await screen.findByRole('button', { name: control })).toBeInTheDocument()
      expect(fromServer.isConnected).toBe(true)
      expect(screen.getByRole('heading', { level: 1, name: title })).toBe(fromServer)
      expect(hydrationProblems().join('\n\n')).toBe('')
    },
    PAGE_TIMEOUT,
  )
})

describe('the home page', () => {
  // `/ru`, as the prerender writes it in `data-prerendered`: main.tsx hydrates only markup
  // written for the address without its trailing slash, and renders anything else afresh.
  it.each([
    ['/', 'Interfaces at scale,', 'Norayr Avetisyan'],
    ['/ru', 'Масштабные интерфейсы', 'Норайр Аветисян'],
  ])(
    '%s keeps the H1 and the photo the server drew, and hydrates them without a mismatch',
    async (path, title, name) => {
      const { fromServer } = await openPage(path, title)
      const photo = screen.getByRole('img', { name })
      expect(photo).toHaveAttribute('fetchpriority', 'low')
      await waitFor(() => expect(isHydrated(photo)).toBe(true))
      expect(photo.isConnected).toBe(true)
      expect(screen.getByRole('heading', { level: 1 })).toBe(fromServer)
      expect(hydrationProblems().join('\n\n')).toBe('')
    },
    PAGE_TIMEOUT,
  )
})

describe('a post', () => {
  const TITLE = 'Why this site bakes its content into the build'
  const DRAWN = /^\/covers\/writing\/baked-content\.[0-9a-f]{8}\.svg$/

  it.each(['/writing/baked-content', '/ru/writing/baked-content'])(
    '%s hydrates with the cover the build drew, its box reserved',
    async (path) => {
      await openPage(path, TITLE)
      const cover = document.querySelector('img.post-cover')
      expect(cover?.getAttribute('src')).toMatch(DRAWN)
      expect(cover).toHaveAttribute('alt', '')
      expect(cover).toHaveAttribute('width', '1200')
      expect(cover).toHaveAttribute('height', '300')
      expect(hydrationProblems().join('\n\n')).toBe('')
    },
    PAGE_TIMEOUT,
  )

  it(
    'has its cover on its card in /writing, loaded lazily',
    async () => {
      const { fromServer } = await openPage('/writing', TITLE)
      const card = fromServer.closest('li')!
      const cover = card.querySelector('img')
      expect(cover?.getAttribute('src')).toMatch(DRAWN)
      expect(cover).toHaveAttribute('alt', '')
      expect(cover).toHaveAttribute('loading', 'lazy')
      expect(hydrationProblems().join('\n\n')).toBe('')
    },
    PAGE_TIMEOUT,
  )
})

describe('the terminal', () => {
  it(
    'fetches its strings as it opens and answers in them',
    async () => {
      const user = userEvent.setup()
      const { i18n } = await openPage('/work/norav', 'Context')
      expect(i18n.hasResourceBundle('en', 'terminal')).toBe(false)

      await user.click(screen.getByRole('button', { name: '$ open terminal' }))
      await user.type(await screen.findByRole('textbox'), 'help{Enter}')

      expect(await screen.findByText('Available commands:')).toBeInTheDocument()
      expect(hydrationProblems().join('\n\n')).toBe('')
    },
    PAGE_TIMEOUT,
  )
})
