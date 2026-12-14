import { describe, expect, it } from 'vitest'
import { base32Decode, base32Encode, generateTotpSecret, hotp, otpauthUri, totp, totpStep, verifyTotp } from '../totp'

/** RFC 6238, Appendix B: the seeds are ASCII digits, one length per hash. */
const SEEDS = {
  sha1: Buffer.from('12345678901234567890'),
  sha256: Buffer.from('12345678901234567890123456789012'),
  sha512: Buffer.from('1234567890123456789012345678901234567890123456789012345678901234'),
}

const RFC_6238: [seconds: number, sha1: string, sha256: string, sha512: string][] = [
  [59, '94287082', '46119246', '90693936'],
  [1111111109, '07081804', '68084774', '25091201'],
  [1111111111, '14050471', '67062674', '99943326'],
  [1234567890, '89005924', '91819424', '93441116'],
  [2000000000, '69279037', '90698825', '38618901'],
  [20000000000, '65353130', '77737706', '47863826'],
]

describe('TOTP against RFC 6238', () => {
  it.each(RFC_6238)('at %i s gives the published eight-digit codes for SHA-1, SHA-256 and SHA-512', (seconds, sha1, sha256, sha512) => {
    const at = seconds * 1000
    expect(totp(SEEDS.sha1, at, { digits: 8, algorithm: 'sha1' })).toBe(sha1)
    expect(totp(SEEDS.sha256, at, { digits: 8, algorithm: 'sha256' })).toBe(sha256)
    expect(totp(SEEDS.sha512, at, { digits: 8, algorithm: 'sha512' })).toBe(sha512)
  })
})

describe('HOTP against RFC 4226', () => {
  it('gives the published six-digit codes for counters 0 to 9', () => {
    const expected = ['755224', '287082', '359152', '969429', '338314', '254676', '287922', '162583', '399871', '520489']
    expect(expected.map((_, counter) => hotp(SEEDS.sha1, counter))).toEqual(expected)
  })
})

describe('base32', () => {
  it('matches RFC 4648, without padding', () => {
    const vectors: [string, string][] = [
      ['', ''],
      ['f', 'MY'],
      ['fo', 'MZXQ'],
      ['foo', 'MZXW6'],
      ['foob', 'MZXW6YQ'],
      ['fooba', 'MZXW6YTB'],
      ['foobar', 'MZXW6YTBOI'],
    ]
    for (const [plain, encoded] of vectors) {
      expect(base32Encode(Buffer.from(plain))).toBe(encoded)
      expect(base32Decode(encoded).toString()).toBe(plain)
    }
  })

  it('reads a secret as a person types it: any case, spaces, padding', () => {
    expect(base32Decode('mzxw 6ytb oi======').toString()).toBe('foobar')
    expect(() => base32Decode('MZXW1')).toThrow(/base32/)
  })
})

describe('checking a code', () => {
  const key = base32Decode(generateTotpSecret())
  const now = Date.UTC(2026, 11, 14, 12, 0, 10)

  it('takes the code for now, and for one step either side of a drifting clock', () => {
    const step = totpStep(now)
    expect(verifyTotp(key, totp(key, now), { timeMs: now })).toBe(step)
    expect(verifyTotp(key, totp(key, now - 30_000), { timeMs: now })).toBe(step - 1)
    expect(verifyTotp(key, totp(key, now + 30_000), { timeMs: now })).toBe(step + 1)
    expect(verifyTotp(key, totp(key, now - 60_000), { timeMs: now })).toBeNull()
  })

  it('refuses a code for a step already used, so a code works once', () => {
    const code = totp(key, now)
    expect(verifyTotp(key, code, { timeMs: now, afterStep: totpStep(now) })).toBeNull()
    expect(verifyTotp(key, code, { timeMs: now, afterStep: totpStep(now) - 1 })).toBe(totpStep(now))
  })

  it('ignores spaces and refuses anything that is not six digits', () => {
    const code = totp(key, now)
    expect(verifyTotp(key, `${code.slice(0, 3)} ${code.slice(3)}`, { timeMs: now })).toBe(totpStep(now))
    expect(verifyTotp(key, '12345', { timeMs: now })).toBeNull()
    expect(verifyTotp(key, 'abcdef', { timeMs: now })).toBeNull()
    expect(verifyTotp(key, '', { timeMs: now })).toBeNull()
  })
})

describe('setup', () => {
  it('makes a 160-bit secret, as 32 base32 characters', () => {
    const secret = generateTotpSecret()
    expect(secret).toMatch(/^[A-Z2-7]{32}$/)
    expect(base32Decode(secret)).toHaveLength(20)
    expect(generateTotpSecret()).not.toBe(secret)
  })

  it('writes the link apps open, with the issuer in the label and as a parameter', () => {
    const uri = otpauthUri({ secret: 'JBSWY3DPEHPK3PXP', account: 'owner@example.test', issuer: 'norav CMS' })
    expect(uri).toBe(
      'otpauth://totp/norav%20CMS:owner%40example.test?secret=JBSWY3DPEHPK3PXP&issuer=norav%20CMS&algorithm=SHA1&digits=6&period=30',
    )
  })
})
