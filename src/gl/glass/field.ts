import { INK, LOGO_BOX, SAMPLE } from '@/components/sections/lab/logo/geometry'

/** The logo's field is this many texels a side: its strokes are straight, so it stays sharp drawn larger. */
export const FIELD_SIZE = 512
/** How much of the field the logo's width fills. The rest is room for the distance round it. */
export const FIELD_FILL = 0.75

const FAR = 1e20

/** The nearest filled texel along one row or column: the lower envelope of parabolas (Felzenszwalb and Huttenlocher). */
function nearest(grid: Float64Array, offset: number, stride: number, size: number, work: { f: Float64Array; z: Float64Array; v: Uint16Array }) {
  const { f, z, v } = work
  v[0] = 0
  z[0] = -FAR
  z[1] = FAR
  f[0] = grid[offset]!
  for (let q = 1, k = 0; q < size; q++) {
    let s: number
    f[q] = grid[offset + q * stride]!
    do {
      const r = v[k]!
      s = (f[q]! - f[r]! + q * q - r * r) / (q - r) / 2
    } while (s <= z[k]! && --k > -1)
    k++
    v[k] = q
    z[k] = s
    z[k + 1] = FAR
  }
  for (let q = 0, k = 0; q < size; q++) {
    while (z[k + 1]! < q) k++
    const r = v[k]!
    grid[offset + q * stride] = f[r]! + (q - r) * (q - r)
  }
}

function squaredDistances(grid: Float64Array, size: number) {
  const work = { f: new Float64Array(size), z: new Float64Array(size + 1), v: new Uint16Array(size) }
  for (let x = 0; x < size; x++) nearest(grid, x, size, size, work)
  for (let y = 0; y < size; y++) nearest(grid, y * size, 1, size, work)
}

/** How far each texel is from the edge of what the RGBA `pixels` draw, in sides of the field: positive outside, negative within. */
export function signedDistances(pixels: Uint8ClampedArray, size: number): Float32Array {
  const outside = new Float64Array(size * size)
  const within = new Float64Array(size * size)
  for (let index = 0; index < outside.length; index++) {
    const coverage = pixels[index * 4 + 3]! / 255
    // A texel the edge crosses is as far from it as its coverage is from a half.
    const offset = 0.5 - coverage
    outside[index] = coverage >= 1 ? 0 : coverage <= 0 ? FAR : Math.max(0, offset) ** 2
    within[index] = coverage <= 0 ? 0 : coverage >= 1 ? FAR : Math.max(0, -offset) ** 2
  }
  squaredDistances(outside, size)
  squaredDistances(within, size)
  const signed = new Float32Array(size * size)
  for (let index = 0; index < signed.length; index++) {
    signed[index] = (Math.sqrt(outside[index]!) - Math.sqrt(within[index]!)) / size
  }
  return signed
}

/** The logo as a field of distances, from the same shapes the still logo draws. Null where a canvas gives no 2D context. */
export function logoField(): Float32Array | null {
  const canvas = document.createElement('canvas')
  canvas.width = FIELD_SIZE
  canvas.height = FIELD_SIZE
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) return null
  const scale = (FIELD_SIZE * FIELD_FILL) / LOGO_BOX.width
  context.translate(FIELD_SIZE / 2, FIELD_SIZE / 2)
  context.scale(scale, scale)
  context.translate(-LOGO_BOX.x - LOGO_BOX.width / 2, -LOGO_BOX.y - LOGO_BOX.height / 2)
  context.fill(new Path2D(INK), 'evenodd')
  context.fillRect(SAMPLE.x, SAMPLE.y, SAMPLE.size, SAMPLE.size)
  return signedDistances(context.getImageData(0, 0, FIELD_SIZE, FIELD_SIZE).data, FIELD_SIZE)
}
