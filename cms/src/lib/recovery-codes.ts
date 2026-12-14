import { createHash, randomInt } from 'node:crypto'

/**
 * Codes that sign in when the phone is lost. Each works once.
 *
 * Sixteen characters from thirty without look-alikes (no 0/o, 1/l/i, u) is
 * about 78 bits, enough that a plain SHA-256 is a safe way to keep them: there
 * is nothing to guess offline in a dump. They're shown in four groups of four and
 * read back ignoring case, spaces and dashes.
 */

export const RECOVERY_CODE_COUNT = 10
const SYMBOLS = 'abcdefghjkmnpqrstvwxyz23456789'
const LENGTH = 16
const GROUP = 4

export function generateRecoveryCode(): string {
  const chars = Array.from({ length: LENGTH }, () => SYMBOLS[randomInt(SYMBOLS.length)]!)
  return chars.join('').match(new RegExp(`.{${GROUP}}`, 'g'))!.join('-')
}

export function generateRecoveryCodes(count: number = RECOVERY_CODE_COUNT): string[] {
  const codes = new Set<string>()
  while (codes.size < count) codes.add(generateRecoveryCode())
  return [...codes]
}

/** The code as stored: lower case, no separators. Null for anything that can't be one. */
export function normalizeRecoveryCode(input: string): string | null {
  const clean = input.toLowerCase().replace(/[\s-]/g, '')
  if (clean.length !== LENGTH) return null
  return [...clean].every((char) => SYMBOLS.includes(char)) ? clean : null
}

export function hashRecoveryCode(normalized: string): string {
  return createHash('sha256').update(normalized).digest('hex')
}
