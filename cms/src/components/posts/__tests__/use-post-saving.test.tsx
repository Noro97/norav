// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, renderHook } from '@testing-library/react'
import type { PostDetail } from '@/app/api/admin/posts/[id]/route'
import { readDrafts } from '@/lib/local-drafts'
import { fakeServer, memoryStorage } from '@/test/admin'
import { usePostSaving } from '../use-post-saving'

function post(title: string, version: number): PostDetail {
  return {
    id: 'p1',
    slug: 'a-post',
    status: 'draft',
    publishedAt: null,
    tags: [],
    version,
    translations: { en: { title, excerpt: '', bodyHtml: '<p>Text</p>', seo: {} } },
  } as unknown as PostDetail
}

const kept = () => readDrafts(window.localStorage, ['post', 'p1'])

/** Someone else saves the post while this screen has it open, so its save is refused and reloaded. */
async function reloadedConflict() {
  const fake = fakeServer((call) =>
    call.method === 'GET'
      ? { body: { data: { post: post('Theirs', 4) } } }
      : { status: 409, body: { error: { code: 'stale_version', message: 'Saved somewhere else.' } } },
  )
  vi.stubGlobal('fetch', fake.fetch)
  const onSaved = () => undefined
  const setFeedback = () => undefined
  const { result } = renderHook(() => usePostSaving({ onSaved, setFeedback }))
  act(() => result.current.open(post('Before', 3)))
  act(() => result.current.edit('title', 'Mine'))
  await act(async () => void (await result.current.autosave.saveNow()))
  await act(async () => void (await result.current.reload()))
  return result
}

beforeEach(() => {
  vi.unstubAllGlobals()
  vi.stubGlobal('localStorage', memoryStorage())
})
afterEach(cleanup)

describe('usePostSaving after a refused save and a reload', () => {
  it('keeps the typed post on this device while it waits beside the form', async () => {
    const result = await reloadedConflict()
    expect(result.current.draft?.title).toBe('Theirs')
    expect(result.current.dirty).toBe(false)
    expect(kept()).toMatchObject([{ value: { title: 'Mine' }, version: 3 }])
  })

  it('offers it back when the post is opened again', async () => {
    const result = await reloadedConflict()
    act(() => result.current.open(null))
    act(() => result.current.open(post('Theirs', 4)))
    expect(result.current.recovery?.drafts).toHaveLength(1)

    act(() => result.current.recovery?.restore())
    expect(result.current.draft?.title).toBe('Mine')
    expect(result.current.post?.version).toBe(3)
  })

  it('lets it go once the person closes the panel', async () => {
    const result = await reloadedConflict()
    act(() => result.current.setConflict(null))
    expect(kept()).toEqual([])
  })
})
