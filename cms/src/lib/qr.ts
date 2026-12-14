/**
 * A QR code for the two-factor setup link, drawn without a library.
 *
 * Only what that link needs: byte mode, error correction level M, versions
 * 1 to 13 (up to 331 bytes). The method and the tables follow ISO/IEC 18004
 * as Project Nayuki's reference encoder lays them out.
 */

export type QrMatrix = boolean[][]

const MAX_VERSION = 13
/** Level M, indexed by version. */
const ECC_PER_BLOCK = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22]
const BLOCKS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9]
/** Level M's two format bits. */
const LEVEL_M = 0b00

function rawDataModules(version: number): number {
  let result = (16 * version + 128) * version + 64
  if (version >= 2) {
    const align = Math.floor(version / 7) + 2
    result -= (25 * align - 10) * align - 55
    if (version >= 7) result -= 36
  }
  return result
}

const dataCodewords = (version: number) =>
  Math.floor(rawDataModules(version) / 8) - ECC_PER_BLOCK[version]! * BLOCKS[version]!

const countBits = (version: number) => (version <= 9 ? 8 : 16)

export function chooseVersion(byteLength: number): number | null {
  for (let version = 1; version <= MAX_VERSION; version += 1) {
    if (4 + countBits(version) + byteLength * 8 <= dataCodewords(version) * 8) return version
  }
  return null
}

// ----- Reed-Solomon over GF(256) with the QR polynomial 0x11D -----

function multiply(x: number, y: number): number {
  let z = 0
  for (let i = 7; i >= 0; i -= 1) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d)
    z ^= ((y >>> i) & 1) * x
  }
  return z
}

export function divisor(degree: number): number[] {
  const result = new Array<number>(degree).fill(0)
  result[degree - 1] = 1
  let root = 1
  for (let i = 0; i < degree; i += 1) {
    for (let j = 0; j < degree; j += 1) {
      result[j] = multiply(result[j]!, root)
      if (j + 1 < degree) result[j]! ^= result[j + 1]!
    }
    root = multiply(root, 0x02)
  }
  return result
}

export function remainder(data: number[], by: number[]): number[] {
  const result = new Array<number>(by.length).fill(0)
  for (const byte of data) {
    const factor = byte ^ result.shift()!
    result.push(0)
    by.forEach((coefficient, i) => {
      result[i]! ^= multiply(coefficient, factor)
    })
  }
  return result
}

// ----- Data -----

function encodeData(bytes: Uint8Array, version: number): number[] {
  const bits: number[] = []
  const push = (value: number, length: number) => {
    for (let i = length - 1; i >= 0; i -= 1) bits.push((value >>> i) & 1)
  }
  push(0b0100, 4)
  push(bytes.length, countBits(version))
  for (const byte of bytes) push(byte, 8)

  const capacity = dataCodewords(version) * 8
  push(0, Math.min(4, capacity - bits.length))
  push(0, (8 - (bits.length % 8)) % 8)
  for (let pad = 0xec; bits.length < capacity; pad ^= 0xec ^ 0x11) push(pad, 8)

  const codewords: number[] = []
  for (let i = 0; i < bits.length; i += 8) codewords.push(parseInt(bits.slice(i, i + 8).join(''), 2))
  return codewords
}

/** Splits the data into blocks, adds each block's error correction, and interleaves them. */
function interleave(data: number[], version: number): number[] {
  const blocks = BLOCKS[version]!
  const eccLength = ECC_PER_BLOCK[version]!
  const raw = Math.floor(rawDataModules(version) / 8)
  const shortBlocks = blocks - (raw % blocks)
  const shortLength = Math.floor(raw / blocks)
  const by = divisor(eccLength)

  const all: number[][] = []
  for (let i = 0, k = 0; i < blocks; i += 1) {
    const chunk = data.slice(k, k + shortLength - eccLength + (i < shortBlocks ? 0 : 1))
    k += chunk.length
    const ecc = remainder(chunk, by)
    if (i < shortBlocks) chunk.push(0)
    all.push([...chunk, ...ecc])
  }

  const result: number[] = []
  for (let i = 0; i < all[0]!.length; i += 1) {
    all.forEach((block, j) => {
      // Short blocks carry a placeholder where the long ones have their extra byte.
      if (i !== shortLength - eccLength || j >= shortBlocks) result.push(block[i]!)
    })
  }
  return result
}

// ----- Layout -----

function alignmentPositions(version: number): number[] {
  if (version === 1) return []
  const count = Math.floor(version / 7) + 2
  const size = version * 4 + 17
  const step = Math.ceil((version * 4 + 4) / (count * 2 - 2)) * 2
  const result = [6]
  for (let position = size - 7; result.length < count; position -= step) result.splice(1, 0, position)
  return result
}

const MASKS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
]

export function formatBits(mask: number): number {
  const data = (LEVEL_M << 3) | mask
  let rem = data
  for (let i = 0; i < 10; i += 1) rem = (rem << 1) ^ ((rem >>> 9) * 0x537)
  return ((data << 10) | rem) ^ 0x5412
}

export function versionBits(version: number): number {
  let rem = version
  for (let i = 0; i < 12; i += 1) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25)
  return (version << 12) | rem
}

class Grid {
  readonly size: number
  readonly modules: boolean[][]
  readonly reserved: boolean[][]

  constructor(readonly version: number) {
    this.size = version * 4 + 17
    this.modules = Array.from({ length: this.size }, () => new Array<boolean>(this.size).fill(false))
    this.reserved = Array.from({ length: this.size }, () => new Array<boolean>(this.size).fill(false))
  }

  fixed(x: number, y: number, dark: boolean) {
    this.modules[y]![x] = dark
    this.reserved[y]![x] = true
  }

  drawPatterns() {
    const { size } = this
    for (let i = 0; i < size; i += 1) {
      this.fixed(6, i, i % 2 === 0)
      this.fixed(i, 6, i % 2 === 0)
    }
    for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]] as const) {
      for (let dy = -4; dy <= 4; dy += 1) {
        for (let dx = -4; dx <= 4; dx += 1) {
          const x = cx + dx
          const y = cy + dy
          const distance = Math.max(Math.abs(dx), Math.abs(dy))
          if (x >= 0 && x < size && y >= 0 && y < size) this.fixed(x, y, distance !== 2 && distance !== 4)
        }
      }
    }
    const positions = alignmentPositions(this.version)
    const last = positions.length - 1
    positions.forEach((cy, i) =>
      positions.forEach((cx, j) => {
        if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return
        for (let dy = -2; dy <= 2; dy += 1) {
          for (let dx = -2; dx <= 2; dx += 1) this.fixed(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1)
        }
      }),
    )
    this.drawFormat(0)
    if (this.version >= 7) {
      const bits = versionBits(this.version)
      for (let i = 0; i < 18; i += 1) {
        const dark = ((bits >>> i) & 1) === 1
        const a = size - 11 + (i % 3)
        const b = Math.floor(i / 3)
        this.fixed(a, b, dark)
        this.fixed(b, a, dark)
      }
    }
  }

  drawFormat(mask: number) {
    const bits = formatBits(mask)
    const bit = (i: number) => ((bits >>> i) & 1) === 1
    const { size } = this
    for (let i = 0; i <= 5; i += 1) this.fixed(8, i, bit(i))
    this.fixed(8, 7, bit(6))
    this.fixed(8, 8, bit(7))
    this.fixed(7, 8, bit(8))
    for (let i = 9; i < 15; i += 1) this.fixed(14 - i, 8, bit(i))
    for (let i = 0; i < 8; i += 1) this.fixed(size - 1 - i, 8, bit(i))
    for (let i = 8; i < 15; i += 1) this.fixed(8, size - 15 + i, bit(i))
    this.fixed(8, size - 8, true)
  }

  drawCodewords(codewords: number[]) {
    const { size } = this
    let i = 0
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5
      for (let vertical = 0; vertical < size; vertical += 1) {
        for (let j = 0; j < 2; j += 1) {
          const x = right - j
          const upward = ((right + 1) & 2) === 0
          const y = upward ? size - 1 - vertical : vertical
          if (!this.reserved[y]![x] && i < codewords.length * 8) {
            this.modules[y]![x] = ((codewords[i >>> 3]! >>> (7 - (i & 7))) & 1) === 1
            i += 1
          }
        }
      }
    }
  }

  applyMask(mask: number) {
    const test = MASKS[mask]!
    for (let y = 0; y < this.size; y += 1) {
      for (let x = 0; x < this.size; x += 1) {
        if (!this.reserved[y]![x] && test(x, y)) this.modules[y]![x] = !this.modules[y]![x]
      }
    }
  }
}

/** The standard's four penalties: runs, 2×2 blocks, finder look-alikes and the balance of dark. */
export function penalty(modules: QrMatrix): number {
  const size = modules.length
  let score = 0
  const lines: boolean[][] = []
  for (let i = 0; i < size; i += 1) {
    lines.push(modules[i]!)
    lines.push(modules.map((row) => row[i]!))
  }
  const finderLike = [/10111010000/g, /00001011101/g]
  for (const line of lines) {
    let run = 1
    for (let i = 1; i <= size; i += 1) {
      if (i < size && line[i] === line[i - 1]) run += 1
      else {
        if (run >= 5) score += 3 + (run - 5)
        run = 1
      }
    }
    const text = line.map((dark) => (dark ? '1' : '0')).join('')
    for (const pattern of finderLike) score += 40 * (text.match(pattern)?.length ?? 0)
  }
  let dark = 0
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (modules[y]![x]) dark += 1
      if (x < size - 1 && y < size - 1) {
        const value = modules[y]![x]
        if (value === modules[y]![x + 1] && value === modules[y + 1]![x] && value === modules[y + 1]![x + 1]) score += 3
      }
    }
  }
  score += 10 * Math.floor(Math.abs((dark * 100) / (size * size) - 50) / 5)
  return score
}

/** The code for `text` as rows of dark (true) and light modules, without the quiet zone. Null when it's too long. */
export function encodeQr(text: string): QrMatrix | null {
  const bytes = new TextEncoder().encode(text)
  const version = chooseVersion(bytes.length)
  if (!version) return null
  const codewords = interleave(encodeData(bytes, version), version)

  let best: { score: number; modules: QrMatrix } | null = null
  for (let mask = 0; mask < MASKS.length; mask += 1) {
    const grid = new Grid(version)
    grid.drawPatterns()
    grid.drawCodewords(codewords)
    grid.applyMask(mask)
    grid.drawFormat(mask)
    const score = penalty(grid.modules)
    if (!best || score < best.score) best = { score, modules: grid.modules }
  }
  return best!.modules
}
