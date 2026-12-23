// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setReauthenticate } from '@/lib/api-client'
import type { Dashboard } from '@/lib/dashboard'
import type { HealthCheck } from '@/lib/health'
import { fakeAdmin, fakeServer, memoryStorage, Shell } from '@/test/admin'
import type { Admin } from '../../shell/admin-context'
import { DashboardScreen } from '../DashboardScreen'
import { announcePublished } from '../LiveStatus'

const CLEAR: HealthCheck = { total: 0, items: [] }
const at = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString()

function dashboard(overrides: Partial<Dashboard> = {}): Dashboard {
  return {
    publishing: {
      live: { version: 12, publishedAt: at, restoredFrom: null, note: 'New case study' },
      next: 13,
      unchanged: false,
      problems: [],
      changes: [
        { label: '/about', kind: 'changed', count: 2, view: { kind: 'page', slug: 'about' } },
        { label: '/old', kind: 'removed', count: 1, view: { kind: 'page', slug: 'old' } },
      ],
    },
    activity: [
      { id: 'a1', summary: 'Edited a section', createdAt: at, problem: false, item: { label: 'Banner on /about', link: { kind: 'page', slug: 'about' } } },
    ],
    health: {
      links: CLEAR,
      alt: CLEAR,
      translations: CLEAR,
      listings: CLEAR,
      shareImages: CLEAR,
      hidden: CLEAR,
      unused: CLEAR,
      leaving: CLEAR,
      failures: CLEAR,
    },
    budget: {
      warnAt: 0.9,
      points: [
        { version: 11, publishedAt: at, shell: { share: 0.5, locale: 'en' }, page: null },
        { version: 12, publishedAt: at, shell: { share: 0.85, locale: 'ru' }, page: { share: 0.64, locale: 'ru', slug: 'work/yerkir' } },
      ],
    },
    system: { database: 'reachable', migrations: 75, publishedVersion: 12, publishedAt: at, storage: 'local' },
    ...overrides,
  }
}

function open(answer: () => Dashboard | null, admin: Partial<Admin> = {}) {
  const server = fakeServer(({ url }) => {
    if (url === '/api/admin/schedules') return { body: { data: { pending: [], recent: [], enabled: true } } }
    if (url !== '/api/admin/dashboard') return undefined
    const data = answer()
    return data ? { body: { data } } : undefined
  })
  vi.stubGlobal('fetch', server.fetch)
  render(
    <Shell admin={fakeAdmin({ view: { kind: 'dashboard' }, ...admin })}>
      <DashboardScreen />
    </Shell>,
  )
  return { reads: () => server.calls.filter(({ url }) => url === '/api/admin/dashboard').length }
}

beforeEach(() => vi.stubGlobal('localStorage', memoryStorage()))
afterEach(() => {
  cleanup()
  setReauthenticate(null)
  vi.unstubAllGlobals()
})

describe('the dashboard', () => {
  it('asks to sign in when Try again is pressed, and not on coming back to the tab', async () => {
    let signedIn = true
    const server = fakeServer(({ url }) => {
      if (!signedIn) return { status: 401, body: { error: { code: 'unauthorized', message: 'Sign in.' } } }
      if (url === '/api/admin/dashboard') return { body: { data: dashboard() } }
      return url === '/api/admin/schedules' ? { body: { data: { pending: [], recent: [], enabled: true } } } : undefined
    })
    vi.stubGlobal('fetch', server.fetch)
    render(
      <Shell admin={fakeAdmin({ view: { kind: 'dashboard' } })}>
        <DashboardScreen />
      </Shell>,
    )
    await screen.findByRole('heading', { level: 1, name: '2 places to publish' })
    const ask = vi.fn(async () => (signedIn = true))
    setReauthenticate(ask)

    signedIn = false
    window.dispatchEvent(new Event('focus'))
    const retry = await screen.findByRole('button', { name: 'Try again' })
    expect(ask).not.toHaveBeenCalled()

    await userEvent.setup().click(retry)
    expect(ask).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull())
  })

  it('says what waits for a publish, and opens the page that changed', async () => {
    const go = vi.fn()
    const openPublish = vi.fn()
    open(dashboard, { go, openPublish })
    const user = userEvent.setup()

    expect(await screen.findByRole('heading', { level: 1, name: '2 places to publish' })).toBeTruthy()
    expect(screen.getByText(/New case study/)).toBeTruthy()
    const publishing = within(screen.getByRole('region', { name: 'Publishing' }))
    expect(publishing.getByText('3 unpublished changes in 2 places')).toBeTruthy()
    // A page that goes away has no screen to open.
    expect(publishing.queryByRole('button', { name: '/old' })).toBeNull()

    await user.click(publishing.getByRole('button', { name: '/about' }))
    expect(go).toHaveBeenCalledWith({ kind: 'page', slug: 'about' })
    await user.click(screen.getByRole('button', { name: 'Publish' }))
    expect(openPublish).toHaveBeenCalled()
  })

  it('leads from a broken link straight to its field', async () => {
    const reveal = vi.fn()
    const target = { kind: 'section' as const, slug: 'about', id: 'b1', field: 'tiles.4.href' }
    const links = { total: 1, items: [{ key: 'l1', label: 'Bento grid on /about', detail: 'Nothing answers at /gone.', fix: { reveal: target } }] }
    open(() => dashboard({ health: { ...dashboard().health, links } }), { reveal })

    await userEvent.setup().click(await screen.findByRole('button', { name: /Bento grid on \/about/ }))
    expect(reveal).toHaveBeenCalledWith(target)
  })

  it('shows five of a long check, then the rest, then how many are not listed', async () => {
    const items = Array.from({ length: 30 }, (_, index) => ({
      key: `k${index}`,
      label: `File ${index}`,
      detail: 'No alt text',
      fix: { view: { kind: 'media' as const } },
    }))
    open(() => dashboard({ health: { ...dashboard().health, alt: { total: 42, items } } }))
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Show 25 more' }))
    expect(screen.getAllByRole('button', { name: /^File/ })).toHaveLength(30)
    expect(screen.getByText('and 12 more')).toBeTruthy()
    expect(document.activeElement?.textContent).toContain('File 5')
  })

  it('says which part could not be read and still shows the others', async () => {
    open(() => dashboard({ publishing: null, budget: null, system: null, health: { ...dashboard().health, links: null } }))
    expect(await screen.findByText(/Could not check for broken links/)).toBeTruthy()
    expect(screen.getByText(/The content budget could not be read/)).toBeTruthy()
    expect(screen.getByText(/could not read its own health/)).toBeTruthy()
    expect(screen.getByText('Edited a section')).toBeTruthy()
  })

  it('runs the quick actions on the screens that own them', async () => {
    const run = vi.fn()
    const go = vi.fn()
    open(dashboard, { run, go })
    const user = userEvent.setup()
    const actions = within(screen.getByRole('group', { name: 'Quick actions' }))
    for (const name of ['New post', 'New page', 'Upload files', 'Translations']) {
      await user.click(actions.getByRole('button', { name }))
    }
    expect(run.mock.calls).toEqual([
      ['newPost', { kind: 'posts' }],
      ['newPage', { kind: 'page', slug: 'home' }],
      ['upload', { kind: 'media' }],
    ])
    expect(go).toHaveBeenCalledWith({ kind: 'translations' })
  })

  it('reads again after a publish, and keeps what it showed when that read fails', async () => {
    let answer: Dashboard | null = dashboard()
    const { reads } = open(() => answer)
    await screen.findByText('Edited a section')
    expect(reads()).toBe(1)

    answer = null
    announcePublished()
    expect(await screen.findByText(/did not refresh/)).toBeTruthy()
    expect(screen.getByText('Edited a section')).toBeTruthy()

    answer = dashboard({ publishing: { ...dashboard().publishing!, unchanged: true, changes: [] } })
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Everything is live' })).toBeTruthy()
    await waitFor(() => expect(screen.queryByText(/did not refresh/)).toBeNull())
  })

  it('gives the budget trend as a table, the newest version first', async () => {
    open(dashboard)
    await userEvent.setup().click(await screen.findByText('Show the numbers'))
    const rows = screen.getAllByRole('row').slice(1).map((row) => row.textContent)
    expect(rows[0]).toContain('v12')
    expect(rows[0]).toContain('85%')
    expect(rows[0]).toContain('/work/yerkir')
    expect(rows[1]).toContain('None')
  })
})
