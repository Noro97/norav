// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { listCollectionDefinitions } from '@norav/content-schema'
import { fakeAdmin, fakeServer, memoryStorage, Shell, type Call } from '@/test/admin'
import { readDrafts } from '@/lib/local-drafts'
import type { CollectionEntry } from '../entry-drafts'
import { CollectionScreen } from '../CollectionScreen'

const NAVIGATION = listCollectionDefinitions().find((definition) => definition.key === 'navigation')!

function entry(id: string, label: string): CollectionEntry {
  return {
    id,
    slug: label.toLowerCase(),
    is_visible: true,
    data: { page: '/', external: '' },
    version: 1,
    translations: { en: { data: { label }, status: 'ready' }, ru: { data: { label: `${label} RU` }, status: 'ready' } },
  }
}

let server: { calls: Call[] }

function renderScreen(start: CollectionEntry[]) {
  let rows = start
  const fake = fakeServer((call) => {
    if (call.method === 'GET') return { body: { data: { entries: rows } } }
    if (call.url === '/api/admin/entries/reorder') return { body: { data: { ok: true } } }
    if (call.method === 'DELETE') {
      rows = rows.filter((row) => !call.url.endsWith(row.id))
      return { body: { data: { id: call.url.split('/').pop() } } }
    }
    if (call.url.startsWith('/api/admin/trash/row/')) {
      rows = start
      return { body: { data: { id: call.url.split('/').pop(), parent: 'navigation', note: null } } }
    }
    return undefined
  })
  vi.stubGlobal('fetch', fake.fetch)
  server = fake
  render(
    <Shell admin={fakeAdmin({ collections: [NAVIGATION], view: { kind: 'collection', key: 'navigation' } })}>
      <CollectionScreen definition={NAVIGATION} />
    </Shell>,
  )
  return userEvent.setup()
}

const rowNames = () => screen.getAllByRole('button', { name: /^(Home|Work|About)$/ }).map((button) => button.textContent)
const sent = (fragment: string) => server.calls.filter((call) => call.method !== 'GET' && call.url.includes(fragment))
const reads = () => server.calls.filter((call) => call.method === 'GET').length

beforeEach(() => {
  vi.unstubAllGlobals()
  vi.stubGlobal('localStorage', memoryStorage())
})
afterEach(cleanup)

describe('CollectionScreen', () => {
  it('moves a row with Alt+↑ in one request and no reload, keeps the focus on it, and Undo puts it back', async () => {
    const user = renderScreen([entry('e1', 'Home'), entry('e2', 'Work'), entry('e3', 'About')])
    await screen.findByRole('button', { name: 'About' })
    const before = reads()

    screen.getByRole('button', { name: 'About' }).focus()
    await user.keyboard('{Alt>}{ArrowUp}{/Alt}')

    expect(rowNames()).toEqual(['Home', 'About', 'Work'])
    await waitFor(() => expect(sent('reorder')).toHaveLength(1))
    expect(sent('reorder')[0]?.body).toEqual({ collection: 'navigation', order: ['e1', 'e3', 'e2'] })
    expect(reads()).toBe(before)
    expect(document.activeElement?.textContent).toBe('About')
    expect(screen.getByText('“About” moved to position 2 of 3.')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Undo' }))
    expect(rowNames()).toEqual(['Home', 'Work', 'About'])
    await waitFor(() => expect(sent('reorder')).toHaveLength(2))
    expect(sent('reorder')[1]?.body).toEqual({ collection: 'navigation', order: ['e1', 'e2', 'e3'] })
  })

  it('removes a row without asking, and Undo brings it back from the trash', async () => {
    const user = renderScreen([entry('e1', 'Home'), entry('e2', 'Work')])
    await user.click(await screen.findByRole('button', { name: 'Remove Work' }))

    await screen.findByText('Removed “Work”. It is in the Trash.')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(rowNames()).toEqual(['Home'])

    await user.click(screen.getByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(rowNames()).toEqual(['Home', 'Work']))
    expect(sent('/api/admin/trash/row/e2')).toHaveLength(1)
  })

  it('opens a row in the drawer and copies the English into Russian, marked as not translated', async () => {
    const user = renderScreen([entry('e1', 'Home')])
    await user.click(await screen.findByRole('button', { name: 'Home' }))
    await user.click(screen.getByRole('tab', { name: /RU/ }))
    expect((screen.getByLabelText(/^Label/) as HTMLInputElement).value).toBe('Home RU')

    await user.click(screen.getByRole('button', { name: 'Copy all from EN' }))
    expect((screen.getByLabelText(/^Label/) as HTMLInputElement).value).toBe('Home')
    expect(screen.getByText(/Some fields hold the EN text/)).toBeTruthy()

    // The drawer's own Save all, beside the bar's.
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /^Save all/ }))
    await waitFor(() => expect(sent('/api/admin/entries/e1')).toHaveLength(1))
    expect(sent('/api/admin/entries/e1')[0]?.body).toMatchObject({
      translations: [{ locale: 'ru', content: { label: 'Home' }, stale: true }],
    })
  })
  it('undoes a copy in the row it was made in, though another is open by then', async () => {
    const user = renderScreen([entry('e1', 'Home'), entry('e2', 'Work')])
    const label = () => (screen.getByLabelText(/^Label/) as HTMLInputElement).value
    await user.click(await screen.findByRole('button', { name: 'Home' }))
    await user.click(screen.getByRole('tab', { name: /RU/ }))
    await user.click(screen.getByRole('button', { name: 'Copy all from EN' }))
    await user.click(screen.getByRole('button', { name: 'Work', hidden: true }))
    expect(label()).toBe('Work RU')

    await user.click(screen.getByRole('button', { name: 'Undo', hidden: true }))
    expect(label()).toBe('Work RU')
    await user.click(screen.getByRole('button', { name: 'Home', hidden: true }))
    expect(label()).toBe('Home RU')
  })

  it('keeps the text held after a reload on this device until it is discarded', async () => {
    let stored = entry('e1', 'Home')
    const fake = fakeServer((call) => {
      if (call.method === 'GET') return { body: { data: { entries: [stored] } } }
      if (call.method === 'PATCH') return { status: 409, body: { error: { code: 'stale_version', message: 'Saved somewhere else.' } } }
      return undefined
    })
    vi.stubGlobal('fetch', fake.fetch)
    render(
      <Shell admin={fakeAdmin({ collections: [NAVIGATION], view: { kind: 'collection', key: 'navigation' } })}>
        <CollectionScreen definition={NAVIGATION} />
      </Shell>,
    )
    const user = userEvent.setup()
    const kept = () => readDrafts(window.localStorage, ['collection', 'navigation'])
    await user.click(await screen.findByRole('button', { name: 'Home' }))
    await user.type(screen.getByLabelText(/^Label/), ' of mine')
    stored = { ...entry('e1', 'Home'), version: 2, translations: { ...stored.translations, en: { data: { label: 'Theirs' }, status: 'ready' } } }
    const drawer = () => within(screen.getByRole('dialog'))
    await user.click(drawer().getByRole('button', { name: /^Save all/ }))
    await user.click(await screen.findByRole('button', { name: 'Reload this row' }))
    await screen.findByText('Your unsaved text')

    expect((screen.getByLabelText(/^Label/) as HTMLInputElement).value).toBe('Theirs')
    expect(kept()).toMatchObject([{ scope: ['collection', 'navigation', 'e1', 'en'], value: { label: 'Home of mine' }, version: 1 }])
  })
})
