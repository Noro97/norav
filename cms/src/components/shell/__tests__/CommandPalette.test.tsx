// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PAGES_VIEW } from '@/lib/admin-route'
import type { SearchHit } from '@/lib/content-search'
import { fakeAdmin, fakeServer, pageSummary, Shell, type Call } from '@/test/admin'
import type { Admin, ScreenCommands } from '../admin-context'
import { CommandPalette } from '../CommandPalette'
import { shortcutFor } from '../shortcuts'

const HITS: SearchHit[] = [
  {
    kind: 'section',
    id: 'b1',
    title: 'Selected work',
    type: 'Work intro',
    place: '/',
    parent: 'home',
    field: 'title',
    fieldLabel: 'Title',
    locale: 'ru',
    snippet: 'Избранное: selected work',
    score: 15,
  },
  { kind: 'post', id: 'p1', title: 'A note on selection', type: 'Post', place: 'Posts', parent: 'posts', locale: 'ru', snippet: 'A note', score: 5 },
]

let server: { calls: Call[] }

function renderPalette(admin: Partial<Admin> = {}, commands: ScreenCommands | null = null, answer = () => ({ body: { data: { hits: HITS } } })) {
  const fake = fakeServer((call) => (call.url.startsWith('/api/admin/search') ? answer() : undefined))
  vi.stubGlobal('fetch', fake.fetch)
  server = fake
  const props = { onRun: vi.fn(), onClose: vi.fn() }
  const full = fakeAdmin({ pages: [pageSummary('home'), pageSummary('about')], go: vi.fn(), reveal: vi.fn(), openPublish: vi.fn(), ...admin })
  render(
    <Shell admin={full}>
      <CommandPalette commands={commands} {...props} />
    </Shell>,
  )
  return { user: userEvent.setup(), admin: full, ...props }
}

const box = () => screen.getByRole('combobox')
const options = () => screen.getAllByRole('option')
const activeOption = () => document.getElementById(box().getAttribute('aria-activedescendant') ?? '')
const searches = () => server.calls.filter((call) => call.url.startsWith('/api/admin/search'))

beforeEach(() => vi.unstubAllGlobals())
afterEach(cleanup)

describe('the command palette', () => {
  it('goes to a screen as you type, the best match first, on Enter', async () => {
    const { user, admin, onClose } = renderPalette()
    expect(options().map((option) => option.textContent)).toEqual(expect.arrayContaining(['Pages', 'Trash', '/', '/about']))

    await user.type(box(), 'tras')
    expect(options()[0]?.textContent).toBe('Trash')
    await user.keyboard('{Enter}')

    expect(onClose).toHaveBeenCalled()
    expect(admin.go).toHaveBeenCalledWith({ kind: 'trash' })
  })

  it('moves through the results with the arrows and runs what the screen offers', async () => {
    const saveAll = vi.fn()
    const { user } = renderPalette({}, { saveAll })
    expect(activeOption()?.textContent).toBe('Save all')
    await user.type(box(), '{ArrowDown}')
    expect(activeOption()?.textContent).toBe('New page')
    await user.type(box(), '{ArrowUp}{Enter}')
    expect(saveAll).toHaveBeenCalledTimes(1)
  })

  it('sends an action this screen lacks to the screen that has it', async () => {
    const { user, onRun } = renderPalette()
    expect(screen.queryByRole('option', { name: 'Save all' })).toBeNull()
    await user.click(screen.getByRole('option', { name: 'New page' }))
    expect(onRun).toHaveBeenCalledWith('newPage', PAGES_VIEW)
    await user.click(screen.getByRole('option', { name: 'Upload files' }))
    expect(onRun).toHaveBeenCalledWith('upload', { kind: 'media' })
  })

  it('searches the content once typing pauses, and a hit opens its section at the field, in its language', async () => {
    const { user, admin } = renderPalette()
    await user.type(box(), 'sel')
    await user.type(box(), 'ected')

    const hit = await screen.findByRole('option', { name: /Selected work/ })
    expect(searches()).toHaveLength(1)
    expect(searches()[0]?.url).toBe('/api/admin/search?q=selected')
    expect(hit.textContent).toContain('Work intro · / · Title · RU')
    expect(within(hit).getByText('selected', { selector: 'mark' })).toBeTruthy()

    await user.click(hit)
    expect(admin.reveal).toHaveBeenCalledWith({ kind: 'section', slug: 'home', id: 'b1', locale: 'ru', field: 'title' })
  })

  it('opens a post in the language the words were found in', async () => {
    const { user, admin } = renderPalette()
    await user.type(box(), 'note on')
    await user.click(await screen.findByRole('option', { name: /A note on selection/ }))
    expect(admin.reveal).toHaveBeenCalledWith({ kind: 'post', id: 'p1', locale: 'ru' })
  })

  it('does not search one letter, and says so when the search fails while screens still work', async () => {
    const { user } = renderPalette({}, null, () => ({ status: 500, body: { error: { code: 'x', message: 'down' } } }) as never)
    await user.type(box(), 'p')
    await new Promise((resolve) => setTimeout(resolve, 250))
    expect(searches()).toHaveLength(0)

    await user.type(box(), 'ages')
    await waitFor(() => expect(screen.getAllByText(/content search did not answer/).length).toBeGreaterThan(0))
    expect(options()[0]?.textContent).toBe('Pages')
  })
})

describe('the shortcuts', () => {
  const key = (init: KeyboardEventInit, target: EventTarget = document.body) => {
    const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
    Object.defineProperty(event, 'target', { value: target })
    return event
  }

  it('reads ⌘K and Ctrl+K anywhere, and the single letters only where a letter is not text', () => {
    const input = document.createElement('input')
    document.body.append(input)
    expect(shortcutFor(key({ key: 'k', metaKey: true }, input))).toBe('palette')
    expect(shortcutFor(key({ key: 'k', ctrlKey: true }))).toBe('palette')
    expect(shortcutFor(key({ key: 'j' }))).toBe('nextSection')
    expect(shortcutFor(key({ key: 'k' }))).toBe('previousSection')
    expect(shortcutFor(key({ key: 'a' }))).toBe('addSection')
    expect(shortcutFor(key({ key: 'p' }))).toBe('preview')
    expect(shortcutFor(key({ key: 'P', shiftKey: true }))).toBe('publish')
    expect(shortcutFor(key({ key: '?', shiftKey: true }))).toBe('help')
    expect(shortcutFor(key({ key: 'a' }, input))).toBeNull()
    input.remove()
  })

  it('turns the single keys off on request, and keeps ⌘K', () => {
    expect(shortcutFor(key({ key: 'j' }), false)).toBeNull()
    expect(shortcutFor(key({ key: 'P', shiftKey: true }), false)).toBeNull()
    expect(shortcutFor(key({ key: '?', shiftKey: true }), false)).toBeNull()
    expect(shortcutFor(key({ key: 'k', metaKey: true }), false)).toBe('palette')
  })

  it('leaves alone a key with a modifier, a held key, or one something else already handled', () => {
    expect(shortcutFor(key({ key: 'a', altKey: true }))).toBeNull()
    expect(shortcutFor(key({ key: 's', metaKey: true }))).toBeNull()
    expect(shortcutFor(key({ key: 'j', repeat: true }))).toBeNull()
    const handled = key({ key: 'j' })
    handled.preventDefault()
    expect(shortcutFor(handled)).toBeNull()
  })
})
