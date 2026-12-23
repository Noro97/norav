/**
 * The admin's way to call its own API. It is `fetch`, except that a 401 —
 * the session expired while the editor was open — asks the person to sign in
 * again and then sends the same request once more, so nothing typed is lost.
 *
 * The shell registers who asks (the sign-in dialog). Without one, a 401 comes
 * back as it is, which is what the boot request and the tests want.
 */
import { STALE_VERSION } from './error-codes'

export type Reauthenticate = () => Promise<boolean>

let reauthenticate: Reauthenticate | null = null
let pending: Promise<boolean> | null = null
/** Sign-ins that succeeded, so a 401 sent before the latest one retries without asking again. */
let signIns = 0

export function setReauthenticate(handler: Reauthenticate | null): void {
  reauthenticate = handler
  if (!handler) pending = null
}

export function apiFetch(input: string, init?: RequestInit): Promise<Response> {
  return withSignIn(() => fetch(input, init))
}

/** `apiFetch` for a request that isn't a `fetch`, such as an upload that reports its progress. */
export async function withSignIn(request: () => Promise<Response>): Promise<Response> {
  const before = signIns
  const response = await request()
  if (response.status !== 401 || !reauthenticate) return response
  if (signIns !== before) return request()

  // Several requests can fail at once; they all wait on one dialog.
  pending ??= reauthenticate()
    .then((signedIn) => {
      if (signedIn) signIns += 1
      return signedIn
    })
    .finally(() => {
      pending = null
    })
  const signedIn = await pending
  return signedIn ? request() : response
}

/** A JSON request body, with the header the routes expect. */
export function jsonInit(method: string, body: unknown): RequestInit {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
}

export { STALE_VERSION }

interface ErrorBody {
  error?: { code?: string }
}

/** Someone saved the same thing first: offer to reload rather than show a refusal. */
export function isStaleVersion(response: Response | null | undefined, body: unknown): boolean {
  return response?.status === 409 && (body as ErrorBody | null)?.error?.code === STALE_VERSION
}

/** A route's answer, read loosely: the admin checks what it needs. */
export interface ApiBody {
  data?: Record<string, unknown> & { id?: string; version?: number; statuses?: Record<string, string> }
  error?: { code?: string; message?: string; fields?: { path: string; message: string }[] }
}

/** Sends a request and reads its JSON; a network failure comes back as a null response, not a throw. */
export async function send(request: () => Promise<Response>): Promise<{ response: Response | null; body: ApiBody | null }> {
  const response = await request().catch(() => null)
  const body = ((await response?.json().catch(() => null)) ?? null) as ApiBody | null
  return { response, body }
}
