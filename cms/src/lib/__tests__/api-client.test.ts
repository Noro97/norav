import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiFetch, isStaleVersion, jsonInit, send, setReauthenticate } from '../api-client'

const answer = (status: number, body: unknown = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

afterEach(() => {
  setReauthenticate(null)
  vi.unstubAllGlobals()
})

describe('apiFetch', () => {
  it('asks to sign in again on a 401 and sends the same request once more', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(answer(401)).mockResolvedValueOnce(answer(200, { data: 1 }))
    vi.stubGlobal('fetch', fetch)
    const ask = vi.fn().mockResolvedValue(true)
    setReauthenticate(ask)

    const init = jsonInit('PATCH', { version: 3 })
    const response = await apiFetch('/api/admin/blocks/b1', init)

    expect(response.status).toBe(200)
    expect(ask).toHaveBeenCalledTimes(1)
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(fetch.mock.calls[1]).toEqual(['/api/admin/blocks/b1', init])
  })

  it('asks once for several requests refused together', async () => {
    let calls = 0
    vi.stubGlobal('fetch', vi.fn(async () => answer(++calls <= 2 ? 401 : 200)))
    let resolve: (signedIn: boolean) => void = () => undefined
    const ask = vi.fn(() => new Promise<boolean>((done) => (resolve = done)))
    setReauthenticate(ask)

    const both = Promise.all([apiFetch('/a'), apiFetch('/b')])
    await vi.waitFor(() => expect(ask).toHaveBeenCalledTimes(1))
    resolve(true)
    const [a, b] = await both
    expect([a.status, b.status]).toEqual([200, 200])
    expect(ask).toHaveBeenCalledTimes(1)
  })

  it('sends a request again without asking when its 401 arrives after a sign-in finished', async () => {
    let answerLate: (response: Response) => void = () => undefined
    const late = new Promise<Response>((done) => (answerLate = done))
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(answer(401))
      .mockReturnValueOnce(late)
      .mockResolvedValue(answer(200))
    vi.stubGlobal('fetch', fetch)
    const ask = vi.fn().mockResolvedValue(true)
    setReauthenticate(ask)

    const first = apiFetch('/first')
    const second = apiFetch('/second')
    expect((await first).status).toBe(200)
    answerLate(answer(401))
    expect((await second).status).toBe(200)
    expect(ask).toHaveBeenCalledTimes(1)
  })

  it('hands back the 401 when the person does not sign in, or nobody can ask', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => answer(401)))
    expect((await apiFetch('/a')).status).toBe(401)

    setReauthenticate(async () => false)
    expect((await apiFetch('/a')).status).toBe(401)
  })
})

describe('send', () => {
  it('reads the body, and turns a network failure into no response instead of a throw', async () => {
    const ok = await send(async () => answer(200, { data: { id: 'x' } }))
    expect(ok.body?.data?.id).toBe('x')

    const failed = await send(async () => {
      throw new TypeError('offline')
    })
    expect(failed).toEqual({ response: null, body: null })
  })
})

describe('isStaleVersion', () => {
  it('knows a refused save from any other conflict', () => {
    expect(isStaleVersion(answer(409), { error: { code: 'stale_version' } })).toBe(true)
    expect(isStaleVersion(answer(409), { error: { code: 'conflict' } })).toBe(false)
    expect(isStaleVersion(null, null)).toBe(false)
  })
})
