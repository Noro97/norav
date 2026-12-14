// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { EditorBlock } from '@/lib/page-drafts'
import { fakeAdmin, fakeServer, Shell, type Call } from '@/test/admin'
import { PageEditor } from '../PageEditor'

function block(id: string, title: string, ru: string, version = 1): EditorBlock {
  return {
    id,
    type: 'note',
    anchor_id: null,
    is_visible: true,
    settings: {},
    version,
    translations: {
      en: { content: { title, body: '' }, status: 'ready' },
      ru: { content: { title: ru }, status: 'ready' },
    },
  }
}

let server: { calls: Call[] }

function renderEditor(handle: (call: Call) => { status?: number; body: unknown } | undefined) {
  const fake = fakeServer(handle)
  vi.stubGlobal('fetch', fake.fetch)
  server = fake
  render(
    <Shell admin={fakeAdmin()}>
      <PageEditor slug="home" pane="editor" onPane={() => undefined} />
    </Shell>,
  )
  return userEvent.setup()
}

const sent = (method: string, fragment: string) =>
  server.calls.filter((call) => call.method === method && call.url.includes(fragment))

const titleField = () => screen.getByLabelText('Title') as HTMLInputElement
const tab = (name: RegExp) => screen.getByRole('tab', { name })

beforeEach(() => {
  vi.unstubAllGlobals()
})
afterEach(cleanup)

describe('PageEditor saving', () => {
  it('marks each language it was edited in, and Save sends both, the source first', async () => {
    const user = renderEditor((call) => {
      if (call.method === 'GET') return { body: { data: { blocks: [block('b1', 'Hello', 'Привет', 3)] } } }
      if (call.method === 'PATCH') return { body: { data: { id: 'b1', version: 4, statuses: { en: 'ready', ru: 'ready' } } } }
      return undefined
    })

    await waitFor(() => expect(titleField().value).toBe('Hello'))
    await user.type(titleField(), ' world')
    expect(tab(/EN/).textContent).toContain('unsaved edits')
    expect(tab(/RU/).textContent).not.toContain('unsaved edits')

    await user.click(tab(/RU/))
    expect(titleField().value).toBe('Привет')
    await user.type(titleField(), ' мир')
    expect(tab(/RU/).textContent).toContain('unsaved edits')

    await user.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByText(/Saved in EN and RU/)

    const [patch] = sent('PATCH', '/api/admin/blocks/b1')
    expect(patch?.body).toMatchObject({
      version: 3,
      translations: [
        { locale: 'en', content: { title: 'Hello world' } },
        { locale: 'ru', content: { title: 'Привет мир' } },
      ],
    })
    expect(tab(/EN/).textContent).not.toContain('unsaved edits')
    expect(tab(/RU/).textContent).not.toContain('unsaved edits')
    expect(screen.getByRole('button', { name: 'Save' })).toHaveProperty('disabled', true)
  })

  it('keeps unsaved text in one section through a move of another, and the selection with it', async () => {
    let order = ['b1', 'b2']
    const blocks: Record<string, EditorBlock> = { b1: block('b1', 'First', 'Первый'), b2: block('b2', 'Second', 'Второй') }
    const user = renderEditor((call) => {
      if (call.method === 'GET') return { body: { data: { blocks: order.map((id) => blocks[id]) } } }
      if (call.method === 'POST' && call.url.includes('reorder')) {
        order = (call.body as { order: string[] }).order
        return { body: { data: { ok: true } } }
      }
      return undefined
    })

    await waitFor(() => expect(titleField().value).toBe('First'))
    await user.type(titleField(), ' draft')

    const tree = screen.getByRole('list', { name: 'Sections of /' })
    const rows = () => within(tree).getAllByRole('button')
    await user.click(rows()[1]!)
    await waitFor(() => expect(titleField().value).toBe('Second'))
    await user.click(screen.getByRole('button', { name: 'Move the section up' }))

    await screen.findByText(/Moved up/)
    expect(sent('POST', 'reorder')[0]?.body).toEqual({ pageSlug: 'home', order: ['b2', 'b1'] })
    // Still on the moved section, which is first now.
    expect(titleField().value).toBe('Second')
    expect(screen.getByText('1 of 2')).toBeTruthy()

    // The other section's typing survived the reload, still marked unsaved.
    expect(rows()[1]?.querySelector('.dot-warn')).not.toBeNull()
    await user.click(rows()[1]!)
    expect(titleField().value).toBe('First draft')
    expect(screen.getByRole('button', { name: 'Save' })).toHaveProperty('disabled', false)
  })

  it('on a version conflict offers a reload, then shows the typed text beside the saved one', async () => {
    let stored = block('b1', 'Hello', 'Привет', 3)
    const user = renderEditor((call) => {
      if (call.method === 'GET') return { body: { data: { blocks: [stored] } } }
      if (call.method === 'PATCH') {
        return { status: 409, body: { error: { code: 'stale_version', message: 'Saved somewhere else.' } } }
      }
      return undefined
    })

    await waitFor(() => expect(titleField().value).toBe('Hello'))
    await user.clear(titleField())
    await user.type(titleField(), 'Mine')
    stored = block('b1', 'Theirs', 'Привет', 4)
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await user.click(await screen.findByRole('button', { name: 'Reload this section' }))
    await screen.findByText('Your unsaved text')
    expect(titleField().value).toBe('Theirs')
    expect(screen.getByText('Mine')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Use mine' }))
    expect(titleField().value).toBe('Mine')
    expect(screen.getByRole('button', { name: 'Save' })).toHaveProperty('disabled', false)
  })

  it('does not drop the text typed in another language when the panel is closed in this one', async () => {
    let stored = block('b1', 'Hello', 'Привет', 3)
    const user = renderEditor((call) => {
      if (call.method === 'GET') return { body: { data: { blocks: [stored] } } }
      if (call.method === 'PATCH') {
        return { status: 409, body: { error: { code: 'stale_version', message: 'Saved somewhere else.' } } }
      }
      return undefined
    })

    await waitFor(() => expect(titleField().value).toBe('Hello'))
    await user.type(titleField(), ' there')
    await user.click(tab(/RU/))
    await user.clear(titleField())
    await user.type(titleField(), 'Моё')
    await user.click(tab(/EN/))
    stored = block('b1', 'Theirs', 'Их', 4)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await user.click(await screen.findByRole('button', { name: 'Reload this section' }))

    await user.click(await screen.findByRole('button', { name: 'Use mine' }))
    expect(screen.getByText(/Your text in RU is still on its tab/)).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Discard my text' }))
    expect(await screen.findByRole('dialog', { name: 'Discard your text?' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    await user.click(tab(/RU/))
    expect(screen.getByText('Моё')).toBeTruthy()
  })
})
