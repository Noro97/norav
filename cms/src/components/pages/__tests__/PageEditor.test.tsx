// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { listBlockDefinitions } from '@norav/content-schema'
import type { EditorBlock } from '@/lib/page-drafts'
import { draftKey, readDrafts } from '@/lib/local-drafts'
import { fakeAdmin, fakeServer, memoryStorage, Shell, type Call } from '@/test/admin'
import { PageEditor } from '../PageEditor'

// A real section type: a save is checked against its schema, here as on the server.
const WORK_INTRO = listBlockDefinitions().find((definition) => definition.type === 'projects_intro')!

function block(id: string, title: string, ru: string, version = 1): EditorBlock {
  return {
    id,
    type: 'projects_intro',
    anchor_id: null,
    is_visible: true,
    settings: { image: '', linkHref: '/work' },
    version,
    translations: {
      en: { content: { title, body: '', imageAlt: '', linkLabel: '' }, status: 'ready' },
      ru: { content: { title: ru }, status: 'ready' },
    },
  }
}

let server: { calls: Call[] }

/** Lets timers that are due run, and the fetches they start answer. */
async function settle(ms = 0) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}

async function renderEditor(handle: (call: Call) => { status?: number; body: unknown } | undefined) {
  const fake = fakeServer(handle)
  vi.stubGlobal('fetch', fake.fetch)
  server = fake
  render(
    <Shell admin={fakeAdmin({ definitions: [WORK_INTRO] })}>
      <PageEditor slug="home" pane="editor" onPane={() => undefined} />
    </Shell>,
  )
  await settle()
  return userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) })
}

const sent = (method: string, fragment: string) =>
  server.calls.filter((call) => call.method === method && call.url.includes(fragment))

const titleField = () => screen.getByLabelText(/^Title/) as HTMLInputElement
const tab = (name: RegExp) => screen.getByRole('tab', { name })
const saveAll = () => screen.getByRole('button', { name: /^Save all/ })
const tree = () => screen.getByRole('list', { name: 'Sections of /' })
const rows = () => within(tree()).getAllByRole('button')

const savedBlock = (call: Call) => ({ body: { data: { id: call.url.split('/').pop(), version: 4, statuses: { en: 'ready', ru: 'ready' } } } })

beforeEach(() => {
  vi.unstubAllGlobals()
  vi.stubGlobal('localStorage', memoryStorage())
  // Testing Library waits out a zero timeout after each action, and advances it only for Jest's fake timers.
  vi.stubGlobal('jest', { advanceTimersByTime: (ms: number) => vi.advanceTimersByTime(ms) })
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] })
  vi.setSystemTime(new Date('2026-12-14T12:03:00'))
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('PageEditor autosave', () => {
  it('saves a section 1.5 s after typing stops, and not before', async () => {
    const user = await renderEditor((call) => {
      if (call.method === 'GET') return { body: { data: { blocks: [block('b1', 'Hello', 'Привет', 3)] } } }
      if (call.method === 'PATCH') return savedBlock(call)
      return undefined
    })

    expect(titleField().value).toBe('Hello')
    await user.type(titleField(), ' wor')
    await settle(1000)
    await user.type(titleField(), 'ld')
    // Each keystroke starts the wait again.
    await settle(1000)
    expect(sent('PATCH', '/api/admin/blocks/b1')).toHaveLength(0)
    expect(screen.getAllByText('Unsaved').length).toBeGreaterThan(0)

    await settle(500)
    expect(sent('PATCH', '/api/admin/blocks/b1')).toHaveLength(1)
    expect(sent('PATCH', '/api/admin/blocks/b1')[0]?.body).toMatchObject({
      version: 3,
      translations: [{ locale: 'en', content: { title: 'Hello world' } }],
    })
    expect(screen.getAllByText('Saved 12:03').length).toBeGreaterThan(0)
    expect(tab(/EN/).textContent).not.toContain('unsaved edits')
    // Saved means nothing is left on this device either.
    expect(readDrafts(window.localStorage, ['page', 'home'])).toEqual([])
  })

  it('says a save that could not reach the server was not saved, and keeps the text on this device', async () => {
    const user = await renderEditor((call) => {
      if (call.method === 'GET') return { body: { data: { blocks: [block('b1', 'Hello', 'Привет', 3)] } } }
      return undefined
    })
    vi.stubGlobal('fetch', async (_input: RequestInfo | URL, init?: RequestInit) => {
      if ((init?.method ?? 'GET') === 'PATCH') throw new TypeError('Failed to fetch')
      return new Response(JSON.stringify({ data: { blocks: [block('b1', 'Hello', 'Привет', 3)] } }), { status: 200 })
    })

    await user.type(titleField(), '!')
    await settle(1500)

    expect(screen.getAllByText('Not saved: offline, kept on this device').length).toBeGreaterThan(0)
    const kept = readDrafts(window.localStorage, ['page', 'home'])
    expect(kept.map((draft) => draft.scope)).toEqual([['page', 'home', 'b1', 'en']])
    expect(kept[0]?.value).toMatchObject({ title: 'Hello!' })
  })

  it('after a reload offers what this device kept, and restores it into the form, still unsaved', async () => {
    window.localStorage.setItem(
      draftKey(['page', 'home', 'b1', 'en']),
      JSON.stringify({ value: { title: 'Kept', body: '', imageAlt: '', linkLabel: '' }, version: 3, at: '2026-12-14T11:58:00' }),
    )
    const user = await renderEditor((call) => {
      if (call.method === 'GET') return { body: { data: { blocks: [block('b1', 'Hello', 'Привет', 3)] } } }
      if (call.method === 'PATCH') return savedBlock(call)
      return undefined
    })

    expect(screen.getByText(/Edits to 1 section from 11:58 never reached the server/)).toBeTruthy()
    expect(titleField().value).toBe('Hello')

    await user.click(screen.getByRole('button', { name: 'Restore them' }))
    expect(titleField().value).toBe('Kept')
    expect(tab(/EN/).textContent).toContain('unsaved edits')
    expect(screen.queryByText(/never reached the server/)).toBeNull()

    await settle(1500)
    expect(sent('PATCH', '/api/admin/blocks/b1')[0]?.body).toMatchObject({
      version: 3,
      translations: [{ locale: 'en', content: { title: 'Kept' } }],
    })
  })

  it('brings back a translation copied from English still marked as copied', async () => {
    window.localStorage.setItem(
      draftKey(['page', 'home', 'b1', 'ru']),
      JSON.stringify({ value: { title: 'Hello', body: '', imageAlt: '', linkLabel: '' }, version: 3, copied: ['title'], at: '2026-12-14T11:58:00' }),
    )
    const user = await renderEditor((call) => {
      if (call.method === 'GET') return { body: { data: { blocks: [block('b1', 'Hello', 'Привет', 3)] } } }
      if (call.method === 'PATCH') return savedBlock(call)
      return undefined
    })
    await user.click(screen.getByRole('button', { name: 'Restore them' }))
    // Kept again as it is now, the mark with it.
    expect(readDrafts(window.localStorage, ['page', 'home'])).toMatchObject([{ copied: ['title'] }])

    await settle(1500)
    expect(sent('PATCH', '/api/admin/blocks/b1')[0]?.body).toMatchObject({
      translations: [{ locale: 'ru', content: { title: 'Hello' }, stale: true }],
    })
  })

  it('leaves a kept draft on offer as it was while the person types in the same part', async () => {
    const key = draftKey(['page', 'home', 'b1', 'en'])
    window.localStorage.setItem(
      key,
      JSON.stringify({ value: { title: 'Kept', body: '', imageAlt: '', linkLabel: '' }, version: 3, at: '2026-12-14T11:58:00' }),
    )
    const user = await renderEditor((call) => {
      if (call.method === 'GET') return { body: { data: { blocks: [block('b1', 'Hello', 'Привет', 3)] } } }
      return undefined
    })

    await user.type(titleField(), ' there')
    expect(JSON.parse(window.localStorage.getItem(key) ?? '{}').value).toMatchObject({ title: 'Kept' })

    await user.click(screen.getByRole('button', { name: 'Discard' }))
    // Answered: from now on this device keeps what is typed.
    expect(JSON.parse(window.localStorage.getItem(key) ?? '{}').value).toMatchObject({ title: 'Hello there' })
  })

  it('lets kept edits go on Discard, and offers nothing the server already holds', async () => {
    window.localStorage.setItem(
      draftKey(['page', 'home', 'b1', 'en']),
      JSON.stringify({ value: { title: 'Kept', body: '' }, version: 3, at: '2026-12-14T11:58:00' }),
    )
    window.localStorage.setItem(
      draftKey(['page', 'home', 'b1', 'ru']),
      JSON.stringify({ value: { title: 'Привет' }, version: 3, at: '2026-12-14T11:58:00' }),
    )
    const user = await renderEditor((call) => {
      if (call.method === 'GET') return { body: { data: { blocks: [block('b1', 'Hello', 'Привет', 3)] } } }
      return undefined
    })

    await user.click(screen.getByRole('button', { name: 'Discard' }))
    expect(screen.queryByText(/never reached the server/)).toBeNull()
    expect(titleField().value).toBe('Hello')
    expect(readDrafts(window.localStorage, ['page', 'home'])).toEqual([])
  })
})

describe('PageEditor saving', () => {
  it('marks each language it was edited in, and Save all sends both, the source first', async () => {
    const user = await renderEditor((call) => {
      if (call.method === 'GET') return { body: { data: { blocks: [block('b1', 'Hello', 'Привет', 3)] } } }
      if (call.method === 'PATCH') return savedBlock(call)
      return undefined
    })

    await user.type(titleField(), ' world')
    expect(tab(/EN/).textContent).toContain('unsaved edits')
    expect(tab(/RU/).textContent).not.toContain('unsaved edits')

    await user.click(tab(/RU/))
    expect(titleField().value).toBe('Привет')
    await user.type(titleField(), ' мир')
    expect(tab(/RU/).textContent).toContain('unsaved edits')

    await user.click(saveAll())
    await settle()

    const patches = sent('PATCH', '/api/admin/blocks/b1')
    expect(patches).toHaveLength(1)
    expect(patches[0]?.body).toMatchObject({
      version: 3,
      translations: [
        { locale: 'en', content: { title: 'Hello world' } },
        { locale: 'ru', content: { title: 'Привет мир' } },
      ],
    })
    expect(tab(/EN/).textContent).not.toContain('unsaved edits')
    expect(tab(/RU/).textContent).not.toContain('unsaved edits')
    expect(saveAll()).toHaveProperty('disabled', true)
  })

  it('Save all covers every section with edits, and ⌘S runs it', async () => {
    const user = await renderEditor((call) => {
      if (call.method === 'GET') return { body: { data: { blocks: [block('b1', 'First', 'Первый'), block('b2', 'Second', 'Второй')] } } }
      if (call.method === 'PATCH') return savedBlock(call)
      return undefined
    })

    await user.type(titleField(), ' one')
    await user.click(rows()[1]!)
    await user.type(titleField(), ' two')
    expect(saveAll().textContent).toBe('Save all (2)')

    await user.keyboard('{Meta>}s{/Meta}')
    await settle()

    expect(sent('PATCH', '/api/admin/blocks/b1')[0]?.body).toMatchObject({ translations: [{ content: { title: 'First one' } }] })
    expect(sent('PATCH', '/api/admin/blocks/b2')[0]?.body).toMatchObject({ translations: [{ content: { title: 'Second two' } }] })
    expect(saveAll()).toHaveProperty('disabled', true)
  })

  it('on a version conflict offers a reload, then shows the typed text beside the saved one', async () => {
    let stored = block('b1', 'Hello', 'Привет', 3)
    const user = await renderEditor((call) => {
      if (call.method === 'GET') return { body: { data: { blocks: [stored] } } }
      if (call.method === 'PATCH') {
        return { status: 409, body: { error: { code: 'stale_version', message: 'Saved somewhere else.' } } }
      }
      return undefined
    })

    await user.clear(titleField())
    await user.type(titleField(), 'Mine')
    stored = block('b1', 'Theirs', 'Привет', 4)
    await user.click(saveAll())
    await settle()

    await user.click(screen.getByRole('button', { name: 'Reload this section' }))
    await settle()
    expect(screen.getByText('Your unsaved text')).toBeTruthy()
    expect(titleField().value).toBe('Theirs')
    expect(screen.getByText('Mine')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Use mine' }))
    expect(titleField().value).toBe('Mine')
    expect(saveAll()).toHaveProperty('disabled', false)
  })

  it('does not drop the text typed in another language when the panel is closed in this one', async () => {
    let stored = block('b1', 'Hello', 'Привет', 3)
    const user = await renderEditor((call) => {
      if (call.method === 'GET') return { body: { data: { blocks: [stored] } } }
      if (call.method === 'PATCH') {
        return { status: 409, body: { error: { code: 'stale_version', message: 'Saved somewhere else.' } } }
      }
      return undefined
    })

    await user.type(titleField(), ' there')
    await user.click(tab(/RU/))
    await user.clear(titleField())
    await user.type(titleField(), 'Моё')
    await user.click(tab(/EN/))
    stored = block('b1', 'Theirs', 'Их', 4)
    await user.click(saveAll())
    await settle()
    await user.click(screen.getByRole('button', { name: 'Reload this section' }))
    await settle()

    await user.click(screen.getByRole('button', { name: 'Use mine' }))
    expect(screen.getByText(/Your text in RU is still on its tab/)).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Discard my text' }))
    await settle()
    expect(screen.getByRole('dialog', { name: 'Discard your text?' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await settle()

    await user.click(tab(/RU/))
    expect(screen.getByText('Моё')).toBeTruthy()
  })
})

/** A page of one section that someone else saved first: every save is refused until the reload. */
async function reloadedConflict(mine: string, theirs: string) {
  let stored = block('b1', 'Hello', 'Привет', 3)
  const user = await renderEditor((call) => {
    if (call.method === 'GET') return { body: { data: { blocks: [stored] } } }
    if (call.method === 'PATCH') {
      const { version } = call.body as { version: number }
      return version === stored.version
        ? savedBlock(call)
        : { status: 409, body: { error: { code: 'stale_version', message: 'Saved somewhere else.' } } }
    }
    return undefined
  })
  await user.clear(titleField())
  await user.type(titleField(), mine)
  stored = block('b1', theirs, 'Привет', 4)
  await user.click(saveAll())
  await settle()
  await user.click(screen.getByRole('button', { name: 'Reload this section' }))
  await settle()
  return user
}

describe('PageEditor text held after a reload', () => {
  const kept = () => readDrafts(window.localStorage, ['page', 'home'])

  it('keeps the text on this device while it waits beside the form, on the version it was typed over', async () => {
    await reloadedConflict('Mine', 'Theirs')
    expect(titleField().value).toBe('Theirs')
    expect(kept()).toMatchObject([{ scope: ['page', 'home', 'b1', 'en'], value: { title: 'Mine' }, version: 3 }])
  })

  it('offers it back on return, and restoring it meets the conflict check again', async () => {
    await reloadedConflict('Mine', 'Theirs')
    cleanup()

    const user = await renderEditor((call) => {
      if (call.method === 'GET') return { body: { data: { blocks: [block('b1', 'Theirs', 'Привет', 4)] } } }
      return { status: 409, body: { error: { code: 'stale_version', message: 'Saved somewhere else.' } } }
    })
    await user.click(screen.getByRole('button', { name: 'Restore them' }))
    expect(titleField().value).toBe('Mine')
    await settle(1500)
    expect(sent('PATCH', '/api/admin/blocks/b1')[0]?.body).toMatchObject({ version: 3 })
    expect(screen.getByRole('button', { name: 'Reload this section' })).toBeTruthy()
  })

  it('lets it go once the person discards it', async () => {
    const user = await reloadedConflict('Mine', 'Theirs')
    await user.click(screen.getByRole('button', { name: 'Discard my text' }))
    await settle()
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Discard' }))
    await settle()
    expect(screen.queryByText('Your unsaved text')).toBeNull()
    expect(kept()).toEqual([])
  })

  it('lets it go once it is back in the form and saved', async () => {
    const user = await reloadedConflict('Mine', 'Theirs')
    await user.click(screen.getByRole('button', { name: 'Use mine' }))
    await settle(1500)
    expect(sent('PATCH', '/api/admin/blocks/b1').at(-1)?.body).toMatchObject({ version: 4, translations: [{ content: { title: 'Mine' } }] })
    expect(kept()).toEqual([])
  })
})

describe('PageEditor copying a language', () => {
  it('undoes the copy in the section it was made in, though another is open by then', async () => {
    const user = await renderEditor((call) => {
      if (call.method === 'GET') return { body: { data: { blocks: [block('b1', 'First', 'Первый'), block('b2', 'Second', 'Второй')] } } }
      if (call.method === 'PATCH') return savedBlock(call)
      return undefined
    })
    await user.click(tab(/RU/))
    await user.click(screen.getByRole('button', { name: 'Copy all from EN' }))
    await user.click(rows()[1]!)
    await user.click(screen.getByRole('button', { name: 'Undo' }))

    expect(titleField().value).toBe('Второй')
    await user.click(rows()[0]!)
    expect(titleField().value).toBe('Первый')
    await settle(1500)
    expect(sent('PATCH', '/api/admin/blocks/b2')).toHaveLength(0)
  })
})

describe('PageEditor’s Undo for a copied language', () => {
  const undo = () => screen.queryByRole('button', { name: 'Undo' })

  it('goes when the page does, since there is no form left to undo it in', async () => {
    const fake = fakeServer((call) =>
      call.method === 'PATCH' ? savedBlock(call) : { body: { data: { blocks: [block('b1', 'First', 'Первый')] } } },
    )
    vi.stubGlobal('fetch', fake.fetch)
    const on = (slug: string) => (
      <Shell admin={fakeAdmin({ definitions: [WORK_INTRO] })}>
        <PageEditor key={slug} slug={slug} pane="editor" onPane={() => undefined} />
      </Shell>
    )
    const { rerender } = render(on('home'))
    await settle()
    const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) })
    await user.click(tab(/RU/))
    await user.click(screen.getByRole('button', { name: 'Copy all from EN' }))
    expect(undo()).toBeTruthy()

    rerender(on('work'))
    await settle()
    expect(undo()).toBeNull()
  })

  it('goes once the section is reloaded over a conflict, so it can’t put old text over the saved one', async () => {
    let stored = block('b1', 'First', 'Первый', 3)
    const user = await renderEditor((call) => {
      if (call.method === 'GET') return { body: { data: { blocks: [stored] } } }
      return { status: 409, body: { error: { code: 'stale_version', message: 'Saved somewhere else.' } } }
    })
    await user.click(tab(/RU/))
    stored = block('b1', 'First', 'Их перевод', 4)
    await user.click(screen.getByRole('button', { name: 'Copy all from EN' }))
    await user.click(saveAll())
    await settle()
    await user.click(screen.getByRole('button', { name: 'Reload this section' }))
    await settle()
    expect(titleField().value).toBe('Их перевод')
    expect(undo()).toBeNull()
  })
})

describe('PageEditor structure', () => {
  it('holds autosave while a copy is made, so the section saves once, and a second click makes no second copy', async () => {
    let copied = false
    const user = await renderEditor((call) => {
      if (call.method === 'GET') {
        const blocks = [block('b1', 'Hello', 'Привет', 3), ...(copied ? [block('b2', 'Hello world', 'Привет', 1)] : [])]
        return { body: { data: { blocks } } }
      }
      if (call.method === 'PATCH') return savedBlock(call)
      if (call.method === 'POST' && call.url.endsWith('/duplicate')) {
        copied = true
        return { body: { data: { id: 'b2' } } }
      }
      return undefined
    })
    // A slow save: it is still on its way when the pause after typing ends.
    const answer = globalThis.fetch
    vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
      if ((init?.method ?? 'GET') === 'PATCH') await new Promise((resolve) => setTimeout(resolve, 1000))
      return answer(input, init)
    })

    await user.type(titleField(), ' world')
    await settle(1000)
    const duplicate = screen.getByRole('button', { name: 'Duplicate the section' })
    await user.click(duplicate)
    await user.click(duplicate)
    await settle(3000)

    expect(sent('PATCH', '/api/admin/blocks/b1')).toHaveLength(1)
    expect(sent('POST', '/duplicate')).toHaveLength(1)
    const order = server.calls.map((call) => call.method + ' ' + call.url.replace(/^.*\/api\/admin/, ''))
    expect(order.indexOf('PATCH /blocks/b1')).toBeLessThan(order.indexOf('POST /blocks/b1/duplicate'))
    expect(screen.getByText(/Copied “Work intro”. The copy is below the original./)).toBeTruthy()
    expect(screen.queryByText(/saved somewhere else|did not save/)).toBeNull()
  })
})

describe('PageEditor ordering', () => {
  function orderedServer(blocks: Record<string, EditorBlock>, start: string[]) {
    let order = start
    return (call: Call) => {
      if (call.method === 'GET') return { body: { data: { blocks: order.map((id) => blocks[id]) } } }
      if (call.method === 'POST' && call.url.includes('reorder')) {
        order = (call.body as { order: string[] }).order
        return { body: { data: { ok: true } } }
      }
      return undefined
    }
  }

  it('moves a section with Alt+↓ in one request and no reload, says where it went, and Undo puts it back', async () => {
    const blocks = { b1: block('b1', 'First', 'Первый'), b2: block('b2', 'Second', 'Второй'), b3: block('b3', 'Third', 'Третий') }
    const user = await renderEditor(orderedServer(blocks, ['b1', 'b2', 'b3']))
    const reads = sent('GET', '/api/admin/pages/home').length

    rows()[0]!.focus()
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}')
    await settle()

    expect(sent('POST', 'reorder')).toHaveLength(1)
    expect(sent('POST', 'reorder')[0]?.body).toEqual({ pageSlug: 'home', order: ['b2', 'b1', 'b3'] })
    expect(sent('GET', '/api/admin/pages/home')).toHaveLength(reads)
    expect(screen.getAllByRole('status').some((status) => /moved to position 2 of 3/.test(status.textContent ?? ''))).toBe(true)
    // The focus stays on the moved section, so the next Alt+↓ moves it again.
    expect(document.activeElement).toBe(rows()[1])
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}')
    await settle()
    expect(sent('POST', 'reorder')[1]?.body).toEqual({ pageSlug: 'home', order: ['b2', 'b3', 'b1'] })

    // One Undo for the run of moves, back to the order before the first.
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    await settle()
    expect(sent('POST', 'reorder')[2]?.body).toEqual({ pageSlug: 'home', order: ['b1', 'b2', 'b3'] })
    await user.click(rows()[0]!)
    expect(titleField().value).toBe('First')
  })

  it('keeps unsaved text in one section through a move of another, and the selection with it', async () => {
    const blocks = { b1: block('b1', 'First', 'Первый'), b2: block('b2', 'Second', 'Второй') }
    const user = await renderEditor(orderedServer(blocks, ['b1', 'b2']))

    await user.type(titleField(), ' draft')
    await user.click(rows()[1]!)
    expect(titleField().value).toBe('Second')
    await user.click(screen.getByRole('button', { name: 'Move the section up' }))
    await settle()

    expect(screen.getByText(/Moved “Work intro” to 1 of 2/)).toBeTruthy()
    expect(sent('POST', 'reorder').at(-1)?.body).toEqual({ pageSlug: 'home', order: ['b2', 'b1'] })
    // Still on the moved section, which is first now.
    expect(titleField().value).toBe('Second')
    expect(screen.getByText('1 of 2')).toBeTruthy()

    // The other section's typing survived the move, still marked unsaved.
    expect(rows()[1]?.querySelector('.dot-warn')).not.toBeNull()
    await user.click(rows()[1]!)
    expect(titleField().value).toBe('First draft')
    expect(saveAll()).toHaveProperty('disabled', false)
  })
})
