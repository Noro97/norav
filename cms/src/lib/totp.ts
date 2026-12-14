import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

/**
 * One-time codes for two-factor sign-in: HOTP (RFC 4226) and TOTP (RFC 6238)
 * on `node:crypto`, so the CMS needs no library for them. The defaults are
 * what every authenticator app reads from a bare `otpauth://` link: SHA-1,
 * six digits, a new code every thirty seconds.
 */

export type TotpAlgorithm = 'sha1' | 'sha256' | 'sha512'

export interface TotpOptions {
  algorithm?: TotpAlgorithm
  digits?: number
  /** Seconds a code lasts. */
  period?: number
}

const DEFAULTS = { algorithm: 'sha1', digits: 6, period: 30 } as const satisfies Required<TotpOptions>

/** RFC 4226 asks for at least 128 bits and recommends 160: the length of a SHA-1 block's key. */
const SECRET_BYTES = 20

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

/** RFC 4648 base32 without padding, the way authenticator apps take a secret. */
export function base32Encode(bytes: Uint8Array): string {
  let bits = 0
  let value = 0
  let out = ''
  for (const byte of bytes) {
    value = (value << 8) | byte
    bits += 8
    while (bits >= 5) {
      out += BASE32[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits > 0) out += BASE32[(value << (5 - bits)) & 31]
  return out
}

/** Reads a secret as a person might paste it: any case, with spaces or padding. */
export function base32Decode(text: string): Buffer {
  const clean = text.replace(/[\s=]/g, '').toUpperCase()
  let bits = 0
  let value = 0
  const out: number[] = []
  for (const char of clean) {
    const index = BASE32.indexOf(char)
    if (index === -1) throw new Error(`Not a base32 character: ${char}`)
    value = (value << 5) | index
    bits += 5
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255)
      bits -= 8
    }
  }
  return Buffer.from(out)
}

/** RFC 4226: the HMAC of an eight-byte counter, cut down to `digits` decimal digits. */
export function hotp(key: Buffer, counter: number, digits: number = DEFAULTS.digits, algorithm: TotpAlgorithm = DEFAULTS.algorithm): string {
  const message = Buffer.alloc(8)
  message.writeBigUInt64BE(BigInt(counter))
  const mac = createHmac(algorithm, key).update(message).digest()
  // Dynamic truncation: the low four bits of the last byte pick where to read.
  const offset = mac[mac.length - 1]! & 0x0f
  const binary = mac.readUInt32BE(offset) & 0x7fffffff
  return String(binary % 10 ** digits).padStart(digits, '0')
}

/** The time step a moment falls in: RFC 6238's T, counted from the Unix epoch. */
export function totpStep(timeMs: number, period: number = DEFAULTS.period): number {
  return Math.floor(timeMs / 1000 / period)
}

export function totp(key: Buffer, timeMs: number, options: TotpOptions = {}): string {
  const { algorithm, digits, period } = { ...DEFAULTS, ...options }
  return hotp(key, totpStep(timeMs, period), digits, algorithm)
}

export interface VerifyOptions extends TotpOptions {
  timeMs: number
  /** Steps either side of now that still count, for a phone's clock that drifts. */
  window?: number
  /** The last step a code was taken for: a code for it or earlier is a replay. */
  afterStep?: number | null
}

/**
 * The step a code belongs to, or null. Every candidate is compared, in
 * constant time, so how long this takes says nothing about which one matched.
 */
export function verifyTotp(key: Buffer, code: string, options: VerifyOptions): number | null {
  const { algorithm, digits, period } = { ...DEFAULTS, ...options }
  const given = code.replace(/\s/g, '')
  if (!new RegExp(`^\\d{${digits}}$`).test(given)) return null

  const now = totpStep(options.timeMs, period)
  const window = options.window ?? 1
  let matched: number | null = null
  for (let step = now - window; step <= now + window; step += 1) {
    const expected = Buffer.from(hotp(key, step, digits, algorithm))
    const equal = timingSafeEqual(expected, Buffer.from(given))
    if (equal && matched === null && (options.afterStep == null || step > options.afterStep)) matched = step
  }
  return matched
}

/** A new secret, as base32 for the person to type or scan. */
export function generateTotpSecret(): string {
  return base32Encode(randomBytes(SECRET_BYTES))
}

/**
 * The link authenticator apps open or scan. The issuer is said twice, in the
 * label and as a parameter, because apps read one or the other.
 */
export function otpauthUri({ secret, account, issuer }: { secret: string; account: string; issuer: string }): string {
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(account)}`
  const params = new URLSearchParams({ secret, issuer, algorithm: 'SHA1', digits: String(DEFAULTS.digits), period: String(DEFAULTS.period) })
  return `otpauth://totp/${label}?${params.toString().replace(/\+/g, '%20')}`
}
