import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setReauthenticate } from '../api-client'
import { uploadMedia } from '../upload-media'

const upload = vi.hoisted(() => vi.fn())
vi.mock('@vercel/blob/client', () => ({ upload }))

let signedIn: boolean
let sent: string[]

const answer = (body: unknown) =>
  new Response(JSON.stringify(signedIn ? body : { error: { message: 'Sign in.' } }), {
    status: signedIn ? 200 : 401,
    headers: { 'Content-Type': 'application/json' },
  })

/** Enough of the browser's request for one upload through the CMS. */
class FakeRequest {
  upload = {}
  status = 0
  responseText = ''
  onload = () => undefined
  private url = ''
  open(_method: string, url: string) {
    this.url = url
  }
  getResponseHeader() {
    return 'application/json'
  }
  send() {
    sent.push(this.url)
    this.status = signedIn ? 200 : 401
    this.responseText = JSON.stringify(signedIn ? { data: { id: 'f1' } } : { error: { message: 'Sign in.' } })
    queueMicrotask(() => this.onload())
  }
}

beforeEach(() => {
  signedIn = false
  sent = []
  upload.mockReset().mockResolvedValue({ url: 'https://store.test/clip.mp4' })
  vi.stubGlobal('XMLHttpRequest', FakeRequest)
  vi.stubGlobal('fetch', async (url: string) => {
    sent.push(url)
    return answer({ data: { id: 'f2' } })
  })
  setReauthenticate(async () => (signedIn = true))
})
afterEach(() => {
  setReauthenticate(null)
  vi.unstubAllGlobals()
})

describe('uploading after the session ran out', () => {
  it('asks to sign in and sends the file through the CMS again', async () => {
    const file = new File(['x'], 'desk.png', { type: 'image/png' })
    expect(await uploadMedia(file, { storage: 'local' })).toMatchObject({ ok: true, id: 'f1' })
    expect(sent).toEqual(['/api/admin/media', '/api/admin/media'])
  })

  it('asks before a file goes straight to the store, whose client can’t', async () => {
    const file = new File(['x'], 'clip.mp4', { type: 'video/mp4' })
    Object.defineProperty(file, 'size', { value: 20 * 1024 * 1024 })
    expect(await uploadMedia(file, { storage: 'blob' })).toMatchObject({ ok: true, id: 'f2' })
    expect(sent).toEqual(['/api/auth/me', '/api/auth/me', '/api/admin/media/register'])
    expect(upload).toHaveBeenCalledTimes(1)
  })

  it('stops there when nobody signs in', async () => {
    setReauthenticate(async () => false)
    const file = new File(['x'], 'clip.mp4', { type: 'video/mp4' })
    Object.defineProperty(file, 'size', { value: 20 * 1024 * 1024 })
    expect(await uploadMedia(file, { storage: 'blob' })).toEqual({ ok: false, message: 'Sign in.' })
    expect(upload).not.toHaveBeenCalled()
  })
})
