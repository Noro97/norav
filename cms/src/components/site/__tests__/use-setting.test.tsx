// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { readDrafts, writeDraft } from '@/lib/local-drafts'
import { fakeServer, memoryStorage } from '@/test/admin'
import { useSetting } from '../use-setting'

interface Profile {
  name: string
  role: string
}

const kept = () => readDrafts(window.localStorage, ['setting', 'profile'])

/** Someone else saves the profile while this screen has it open, so its save is refused and reloaded. */
async function reloadedConflict() {
  let stored: { value: Profile; version: string } = { value: { name: 'Before', role: 'Engineer' }, version: 'v1' }
  const fake = fakeServer((call) => {
    if (call.method === 'GET') return { body: { data: stored } }
    return { status: 409, body: { error: { code: 'stale_version', message: 'Saved somewhere else.' } } }
  })
  vi.stubGlobal('fetch', fake.fetch)
  const { result } = renderHook(() => useSetting<Profile>('profile'))
  await waitFor(() => expect(result.current.value).not.toBeNull())

  act(() => result.current.edit((current) => ({ ...current, name: 'Mine' })))
  stored = { value: { name: 'Theirs', role: 'Engineer' }, version: 'v2' }
  await act(async () => void (await result.current.autosave.saveNow()))
  await act(async () => void (await result.current.reload()))
  return result
}

beforeEach(() => {
  vi.unstubAllGlobals()
  vi.stubGlobal('localStorage', memoryStorage())
})
afterEach(cleanup)

describe('useSetting after a refused save and a reload', () => {
  it('keeps the typed value on this device while it waits beside the form', async () => {
    const result = await reloadedConflict()
    expect(result.current.value).toEqual({ name: 'Theirs', role: 'Engineer' })
    expect(result.current.dirty).toBe(false)
    expect(kept()).toMatchObject([{ value: { name: 'Mine', role: 'Engineer' }, version: 'v1' }])
  })

  it('lets it go once the person closes the panel', async () => {
    const result = await reloadedConflict()
    act(() => result.current.dismissConflict())
    expect(kept()).toEqual([])
  })
})

describe('useSetting and what this device kept of a translation', () => {
  const profile = { name: 'Name', role: 'Engineer' }
  const russian = { name: 'Имя', role: 'Инженер' }

  it('leaves it to the translation: the setting itself neither offers it nor tidies it away', async () => {
    vi.stubGlobal('fetch', fakeServer(() => ({ body: { data: { value: profile, version: 'v1' } } })).fetch)
    writeDraft(window.localStorage, ['setting', 'profile', 'ru'], russian, null)
    // The same as the setting's own value, which is no reason to forget it either.
    writeDraft(window.localStorage, ['setting', 'profile', 'hy'], profile, 'v1')
    const { result } = renderHook(() => useSetting<Profile>('profile'))
    await waitFor(() => expect(result.current.value).not.toBeNull())
    expect(result.current.recovery).toBeNull()
    expect(kept().map((draft) => draft.scope[2])).toEqual(expect.arrayContaining(['ru', 'hy']))
  })

  it('saves one typed before any was saved as a first one, so a translation saved since meets the conflict check', async () => {
    const fake = fakeServer((call) =>
      call.method === 'GET'
        ? { body: { data: { value: { name: 'Чужое', role: '' }, version: 'v1', source: profile, exists: true } } }
        : { status: 409, body: { error: { code: 'stale_version', message: 'Saved somewhere else.' } } },
    )
    vi.stubGlobal('fetch', fake.fetch)
    writeDraft(window.localStorage, ['setting', 'profile', 'ru'], russian, null)
    const { result } = renderHook(() => useSetting<Profile>('profile', { locale: 'ru' }))
    await waitFor(() => expect(result.current.recovery).not.toBeNull())
    act(() => result.current.recovery!.restore())
    await act(async () => void (await result.current.autosave.saveNow()))
    expect(fake.calls.find((call) => call.method === 'PUT')?.body).toMatchObject({ version: null, value: russian })
  })

  it('offers it on the translation’s own screen', async () => {
    vi.stubGlobal('fetch', fakeServer(() => ({ body: { data: { value: { name: '', role: '' }, version: null, source: profile, exists: false } } })).fetch)
    writeDraft(window.localStorage, ['setting', 'profile', 'ru'], russian, null)
    const { result } = renderHook(() => useSetting<Profile>('profile', { locale: 'ru' }))
    await waitFor(() => expect(result.current.recovery).not.toBeNull())
    act(() => result.current.recovery!.restore())
    expect(result.current.value).toEqual(russian)
  })
})
