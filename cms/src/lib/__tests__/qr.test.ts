import { describe, expect, it } from 'vitest'
import { chooseVersion, divisor, encodeQr, formatBits, remainder, versionBits, type QrMatrix } from '../qr'

/** A finder pattern: a dark 7×7 ring, a light ring, a dark 3×3 core. */
function hasFinder(modules: QrMatrix, top: number, left: number): boolean {
  for (let y = 0; y < 7; y += 1) {
    for (let x = 0; x < 7; x += 1) {
      const ring = Math.max(Math.abs(x - 3), Math.abs(y - 3))
      if (modules[top + y]![left + x] !== (ring !== 2)) return false
    }
  }
  return true
}

/** The format bits as drawn beside the top-left finder, read back. */
function readFormat(modules: QrMatrix): number {
  let bits = 0
  for (let i = 0; i <= 5; i += 1) bits |= (modules[i]![8] ? 1 : 0) << i
  bits |= (modules[7]![8] ? 1 : 0) << 6
  bits |= (modules[8]![8] ? 1 : 0) << 7
  bits |= (modules[8]![7] ? 1 : 0) << 8
  for (let i = 9; i < 15; i += 1) bits |= (modules[8]![14 - i] ? 1 : 0) << i
  return bits
}

describe('QR code', () => {
  it('picks the smallest version that holds the bytes at level M', () => {
    expect(chooseVersion(14)).toBe(1)
    expect(chooseVersion(15)).toBe(2)
    expect(chooseVersion(152)).toBe(8)
    expect(chooseVersion(331)).toBe(13)
    expect(chooseVersion(332)).toBeNull()
  })

  it('computes Reed-Solomon error correction as the standard’s worked example does', () => {
    // "HELLO WORLD" at 1-M, alphanumeric: the 16 data codewords and their 10 EC codewords.
    const data = [32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17]
    expect(remainder(data, divisor(10))).toEqual([196, 35, 39, 119, 235, 215, 231, 226, 93, 23])
  })

  it('writes the format and version information from the standard’s tables', () => {
    expect(formatBits(0)).toBe(0b101010000010010)
    expect(formatBits(1)).toBe(0b101000100100101)
    expect(formatBits(4)).toBe(0b100010111111001)
    expect(formatBits(7)).toBe(0b100101010100000)
    expect(versionBits(7)).toBe(0b000111110010010100)
    expect(versionBits(13)).toBe(0b001101100001000111)
  })

  it('draws the finders, timing, dark module and format of the version it chose', () => {
    const uri = 'otpauth://totp/norav%20CMS:owner%40example.test?secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP&issuer=norav%20CMS&algorithm=SHA1&digits=6&period=30'
    const modules = encodeQr(uri)!
    const version = chooseVersion(new TextEncoder().encode(uri).length)!
    const size = version * 4 + 17

    expect(modules).toHaveLength(size)
    expect(modules.every((row) => row.length === size)).toBe(true)
    expect(hasFinder(modules, 0, 0)).toBe(true)
    expect(hasFinder(modules, 0, size - 7)).toBe(true)
    expect(hasFinder(modules, size - 7, 0)).toBe(true)
    for (let i = 8; i < size - 8; i += 1) {
      expect(modules[6]![i]).toBe(i % 2 === 0)
      expect(modules[i]![6]).toBe(i % 2 === 0)
    }
    expect(modules[size - 8]![8]).toBe(true)
    expect([0, 1, 2, 3, 4, 5, 6, 7].map(formatBits)).toContain(readFormat(modules))
  })

  it('returns null for text too long to scan comfortably', () => {
    expect(encodeQr('x'.repeat(332))).toBeNull()
    expect(encodeQr('hi')).toHaveLength(21)
  })
})
