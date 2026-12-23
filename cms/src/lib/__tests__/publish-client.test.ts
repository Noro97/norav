import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setReauthenticate } from '../api-client'
import { fetchPublishPlan, publishNow } from '../publish-client'

const answer = (status: number, body: unknown = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

let signedIn: boolean
const ask = vi.fn(async () => (signedIn = true))

beforeEach(() => {
  signedIn = false
  ask.mockClear()
  setReauthenticate(ask)
})
afterEach(() => {
  setReauthenticate(null)
  vi.unstubAllGlobals()
})

describe('publishing after the session ran out', () => {
  it('asks to sign in, then publishes with the same note', async () => {
    const fetch = vi.fn(async (_url: string, _init?: RequestInit) => (signedIn ? answer(200, { data: { version: 7 } }) : answer(401)))
    vi.stubGlobal('fetch', fetch)
    expect(await publishNow({ note: ' New words ' })).toMatchObject({ ok: true, version: 7 })
    expect(ask).toHaveBeenCalledTimes(1)
    expect(fetch.mock.calls.map(([, init]) => init?.body)).toEqual(Array(2).fill(JSON.stringify({ note: 'New words' })))
  })

  it('asks for the dialog’s plan, and not for one read in the background', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => (signedIn ? answer(200, { data: { next: 8 } }) : answer(401))))
    expect(await fetchPublishPlan({ quiet: true })).toBeNull()
    expect(ask).not.toHaveBeenCalled()
    expect(await fetchPublishPlan()).toEqual({ next: 8 })
    expect(ask).toHaveBeenCalledTimes(1)
  })
})
