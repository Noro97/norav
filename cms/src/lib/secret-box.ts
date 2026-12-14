import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'

/**
 * The two-factor secret, encrypted at rest. A database dump alone can't mint
 * codes: the key lives in the environment, `TOTP_ENCRYPTION_KEY`, 32 random
 * bytes in base64 (`openssl rand -base64 32`).
 *
 * AES-256-GCM, with the account's id as associated data, so a secret copied
 * onto another account's row doesn't open there.
 */

export const KEY_VARIABLE = 'TOTP_ENCRYPTION_KEY'
const VERSION = 'v1'
const IV_BYTES = 12
const TAG_BYTES = 16
const KEY_BYTES = 32

/**
 * The embedded database is a throwaway copy on one laptop, so it gets a fixed
 * key and two-factor sign-in can be tried there without setting anything.
 * The key is public, being in this file, so Postgres and any production build
 * never get it: without the variable, enrolment is refused.
 */
const EMBEDDED_KEY = createHash('sha256').update('norav-cms embedded database only').digest()

export type KeyProblem = 'missing' | 'malformed'

export function readEncryptionKey(env: Record<string, string | undefined> = process.env): Buffer | KeyProblem {
  const raw = env[KEY_VARIABLE]?.trim()
  if (!raw) return env.DATABASE_URL || env.VERCEL || env.NODE_ENV === 'production' ? 'missing' : EMBEDDED_KEY
  const key = Buffer.from(raw, 'base64')
  return key.length === KEY_BYTES ? key : 'malformed'
}

/** The key, or null when it's missing or malformed. */
export function encryptionKey(): Buffer | null {
  const key = readEncryptionKey()
  return Buffer.isBuffer(key) ? key : null
}

/** Why there's no key, for the account screen to say. Null when there is one. */
export function encryptionKeyProblem(): KeyProblem | null {
  const key = readEncryptionKey()
  return Buffer.isBuffer(key) ? null : key
}

/** True when the key is the embedded database's fixed one, so the screen can say codes here are for trying out. */
export function usingEmbeddedKey(): boolean {
  return readEncryptionKey() === EMBEDDED_KEY
}

export function seal(plaintext: string, key: Buffer, context: string): string {
  const iv = randomBytes(IV_BYTES)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  cipher.setAAD(Buffer.from(context))
  const body = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  return `${VERSION}:${Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url')}`
}

/** Throws on a wrong key, a wrong context or a changed byte: GCM checks all three. */
export function open(sealed: string, key: Buffer, context: string): string {
  const [version, payload] = sealed.split(':')
  if (version !== VERSION || !payload) throw new Error('Not a sealed secret.')
  const bytes = Buffer.from(payload, 'base64url')
  if (bytes.length <= IV_BYTES + TAG_BYTES) throw new Error('Not a sealed secret.')
  const decipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, IV_BYTES))
  decipher.setAAD(Buffer.from(context))
  decipher.setAuthTag(bytes.subarray(IV_BYTES, IV_BYTES + TAG_BYTES))
  return Buffer.concat([decipher.update(bytes.subarray(IV_BYTES + TAG_BYTES)), decipher.final()]).toString('utf8')
}
