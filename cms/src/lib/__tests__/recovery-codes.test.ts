import { describe, expect, it } from 'vitest'
import { generateRecoveryCode, generateRecoveryCodes, hashRecoveryCode, normalizeRecoveryCode, RECOVERY_CODE_COUNT } from '../recovery-codes'
import { open, readEncryptionKey, seal } from '../secret-box'

describe('recovery codes', () => {
  it('are ten, different, in four groups of four without look-alike characters', () => {
    const codes = generateRecoveryCodes()
    expect(codes).toHaveLength(RECOVERY_CODE_COUNT)
    expect(new Set(codes).size).toBe(RECOVERY_CODE_COUNT)
    for (const code of codes) expect(code).toMatch(/^[a-hjkmnp-tv-z2-9]{4}(-[a-hjkmnp-tv-z2-9]{4}){3}$/)
  })

  it('are read back ignoring case, spaces and dashes', () => {
    const code = generateRecoveryCode()
    const plain = code.replace(/-/g, '')
    expect(normalizeRecoveryCode(code)).toBe(plain)
    expect(normalizeRecoveryCode(code.toUpperCase().replace(/-/g, ' '))).toBe(plain)
    expect(normalizeRecoveryCode(` ${plain} `)).toBe(plain)
  })

  it('refuse anything that cannot be one, before any lookup', () => {
    expect(normalizeRecoveryCode('')).toBeNull()
    expect(normalizeRecoveryCode('abcd-efgh-jkmn')).toBeNull()
    expect(normalizeRecoveryCode('abcd-efgh-jkmn-pqr0')).toBeNull()
    expect(normalizeRecoveryCode('123456')).toBeNull()
  })

  it('are kept as a SHA-256, the same for the same code and never the code itself', () => {
    const plain = normalizeRecoveryCode(generateRecoveryCode())!
    const hash = hashRecoveryCode(plain)
    expect(hash).toMatch(/^[0-9a-f]{64}$/)
    expect(hash).toBe(hashRecoveryCode(plain))
    expect(hash).not.toContain(plain)
  })
})

describe('the sealed two-factor secret', () => {
  const key = Buffer.alloc(32, 7)

  it('opens with the key and the account it was sealed for', () => {
    const sealed = seal('JBSWY3DPEHPK3PXP', key, 'user-1')
    expect(sealed).toMatch(/^v1:/)
    expect(sealed).not.toContain('JBSWY3DPEHPK3PXP')
    expect(open(sealed, key, 'user-1')).toBe('JBSWY3DPEHPK3PXP')
  })

  it('opens for no other account, with no other key, and not once a byte changes', () => {
    const sealed = seal('JBSWY3DPEHPK3PXP', key, 'user-1')
    expect(() => open(sealed, key, 'user-2')).toThrow()
    expect(() => open(sealed, Buffer.alloc(32, 8), 'user-1')).toThrow()
    const bytes = Buffer.from(sealed.slice(3), 'base64url')
    bytes[bytes.length - 1]! ^= 1
    expect(() => open(`v1:${bytes.toString('base64url')}`, key, 'user-1')).toThrow()
    expect(() => open('plain text', key, 'user-1')).toThrow()
  })

  it('takes its key from the environment, and only the embedded database works without one', () => {
    const good = Buffer.alloc(32, 1).toString('base64')
    expect(readEncryptionKey({ TOTP_ENCRYPTION_KEY: good, DATABASE_URL: 'postgres://x' })).toEqual(Buffer.alloc(32, 1))
    expect(readEncryptionKey({ DATABASE_URL: 'postgres://x' })).toBe('missing')
    expect(readEncryptionKey({ TOTP_ENCRYPTION_KEY: 'c2hvcnQ=', DATABASE_URL: 'postgres://x' })).toBe('malformed')
    expect(Buffer.isBuffer(readEncryptionKey({}))).toBe(true)
  })

  it('never hands its public embedded key to a production build or to Vercel', () => {
    expect(readEncryptionKey({ NODE_ENV: 'production' })).toBe('missing')
    expect(readEncryptionKey({ VERCEL: '1' })).toBe('missing')
    expect(readEncryptionKey({ NODE_ENV: 'development' })).toBeInstanceOf(Buffer)
  })
})
