// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { setReauthenticate } from '@/lib/api-client'
import { fakeAdmin, fakeServer, Shell, type Call } from '@/test/admin'
import { MediaDetails } from '../MediaDetails'
import type { MediaItem } from '../use-media'

const FILE: MediaItem = {
  id: 'f1',
  url: '/uploads/desk.png',
  mime: 'image/png',
  width: 800,
  height: 600,
  size_bytes: '1000',
  alt: { en: 'A desk' },
  caption: {},
  name: 'Desk',
  tags: [],
  version: 'v1',
  usedBy: [],
}

let server: { calls: Call[] }

function renderDrawer(handle: (call: Call) => { status?: number; body: unknown } | undefined) {
  const fake = fakeServer(handle)
  vi.stubGlobal('fetch', fake.fetch)
  server = fake
  const props = { onClose: vi.fn(), onRead: vi.fn(), onSaved: vi.fn(), onChanged: vi.fn(), onTrashed: vi.fn() }
  const setUnsaved = vi.fn()
  render(
    <Shell admin={fakeAdmin({ setUnsaved })}>
      <MediaDetails item={FILE} storage="local" tags={[]} trashDays={30} {...props} />
    </Shell>,
  )
  return { user: userEvent.setup(), setUnsaved, ...props }
}

const field = (name: RegExp) => screen.getByLabelText(name) as HTMLInputElement
const saves = () => server.calls.filter((call) => call.method === 'PATCH')

beforeEach(() => vi.unstubAllGlobals())
afterEach(() => {
  setReauthenticate(null)
  cleanup()
})

describe('a file’s description', () => {
  it('asks to sign in again when the session ran out, then saves what was typed', async () => {
    let signedIn = false
    const { user, onSaved } = renderDrawer((call) => {
      if (!signedIn) return { status: 401, body: { error: { code: 'unauthorized', message: 'Sign in.' } } }
      return { body: { data: { ...FILE, name: (call.body as { name: string }).name, version: 'v2' } } }
    })
    setReauthenticate(async () => (signedIn = true))

    await user.type(field(/^Name/), ' at night')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('button', { name: 'Saved' })).toBeTruthy()
    expect(saves().map((call) => call.body)).toEqual([
      { version: 'v1', name: 'Desk at night' },
      { version: 'v1', name: 'Desk at night' },
    ])
    expect(onSaved).toHaveBeenCalledTimes(1)
  })

  it('tells the shell while words are unsaved, so leaving asks first', async () => {
    const { user, setUnsaved, onClose } = renderDrawer(() => undefined)
    await user.type(field(/^Name/), '!')
    expect(setUnsaved).toHaveBeenLastCalledWith(true, expect.objectContaining({ title: 'Discard your changes?' }))

    await user.click(screen.getByRole('button', { name: 'Close' }))
    await user.click(await screen.findByRole('button', { name: 'Discard' }))
    // Answered once: closing changes the address, and the shell must not ask again.
    expect(setUnsaved).toHaveBeenLastCalledWith(false)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('keeps the typed words when the file is read again after someone else saved it', async () => {
    const theirs = { ...FILE, name: 'Their name', alt: { en: 'Their alt' }, version: 'v2' }
    const { user, onRead, onSaved } = renderDrawer((call) =>
      call.method === 'GET'
        ? { body: { data: theirs } }
        : (call.body as { version: string }).version === 'v1'
          ? { status: 409, body: { error: { code: 'stale_version', message: 'Saved somewhere else.' } } }
          : { body: { data: { ...theirs, name: 'My name', version: 'v3' } } },
    )
    await user.clear(field(/^Name/))
    await user.type(field(/^Name/), 'My name')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await user.click(await screen.findByRole('button', { name: 'Reload this file' }))

    await vi.waitFor(() => expect(field(/^Alt text/).value).toBe('Their alt'))
    expect(field(/^Name/).value).toBe('My name')
    expect(onRead).toHaveBeenCalledWith(theirs)
    expect(onSaved).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByRole('button', { name: 'Saved' })
    expect(saves().at(-1)?.body).toEqual({ version: 'v2', name: 'My name' })
  })
})
