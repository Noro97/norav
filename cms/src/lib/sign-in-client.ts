/**
 * Signing in from the browser, in its two steps: the password, then a code
 * when two-factor sign-in is on. Shared by the login page and the dialog that
 * signs in again over the editor. Plain `fetch`: a wrong password is a 401,
 * which must not open the sign-in dialog again.
 */

export type SignInStep =
  | { kind: 'done' }
  /** The password was right; a code is needed. */
  | { kind: 'code' }
  /** `restart`: the code step is gone, and the password has to be typed again. */
  | { kind: 'error'; message: string; restart?: boolean }

async function post(path: string, body: unknown): Promise<{ response: Response | null; json: unknown }> {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).catch(() => null)
  return { response, json: await response?.json().catch(() => null) }
}

type Body = { data?: { twoFactor?: boolean }; error?: { code?: string; message?: string } } | null

function refusal(response: Response | null, json: Body, fallback: string): SignInStep {
  return {
    kind: 'error',
    message: json?.error?.message ?? (response ? fallback : 'The server did not answer.'),
    restart: json?.error?.code === 'challenge_expired',
  }
}

export async function signInWithPassword(email: string, password: string): Promise<SignInStep> {
  const { response, json } = await post('/api/auth/login', { email, password })
  const body = json as Body
  if (response?.ok) return body?.data?.twoFactor ? { kind: 'code' } : { kind: 'done' }
  return refusal(response, body, 'Sign-in failed.')
}

export async function signInWithCode(code: string, recovery: boolean): Promise<SignInStep> {
  const { response, json } = await post('/api/auth/login/code', recovery ? { recoveryCode: code } : { code })
  if (response?.ok) return { kind: 'done' }
  return refusal(response, json as Body, 'That code didn’t work.')
}
