import { apiFetch, jsonInit } from '@/lib/api-client'

/** What the account screen reads in one request. */
export interface AccountData {
  email: string
  minPasswordLength: number
  twoFactor: {
    enabled: boolean
    enabledAt: string | null
    pending: boolean
    recoveryCodesLeft: number
    keyProblem: 'missing' | 'malformed' | null
    embeddedKey: boolean
  }
  sessions: SessionRow[]
}

export interface SessionRow {
  id: string
  device: string
  createdAt: string
  lastSeenAt: string
  expiresAt: string
  ip: string | null
  location: string | null
  current: boolean
}

/** A route's answer, or its refusal with the message and field errors to show. */
export type Outcome<T> =
  | { ok: true; data: T }
  | { ok: false; message: string; fields: Record<string, string> }

export async function send<T>(path: string, method: string, body?: unknown): Promise<Outcome<T>> {
  const response = await apiFetch(path, body === undefined ? { method } : jsonInit(method, body)).catch(() => null)
  const json = await response?.json().catch(() => null)
  if (response?.ok) return { ok: true, data: json?.data as T }
  const fields: Record<string, string> = {}
  for (const field of json?.error?.fields ?? []) fields[field.path] = field.message
  return {
    ok: false,
    message: json?.error?.message ?? (response ? 'The server refused that.' : 'The server did not answer.'),
    fields,
  }
}
