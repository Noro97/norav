#!/usr/bin/env node
// =============================================================================
// Measures the case-study captures in public/ and writes their pixel sizes to
// src/content/image-sizes.json, so a figure can hold its file's real frame from
// the first paint instead of a 16:9 guess.
//
// A file from the media library gets its size from the CMS at publish. These are
// the site's own files, which the CMS never sees, so the site measures them. It
// reads each file's first bytes: WebP, PNG and JPEG keep their size there, and no
// dependency is needed to find it.
//
// Run `npm run images:sizes` after adding a capture. A test fails until you do.
// =============================================================================
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, extname, join, relative, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

/** The folder under public/ whose files case-study figures show. */
export const SIZED_FOLDER = 'assets/case-studies'

const MEASURED = new Set(['.webp', '.png', '.jpg', '.jpeg'])

const ascii = (bytes, at, length) => String.fromCharCode(...bytes.subarray(at, at + length))
const uint16be = (bytes, at) => (bytes[at] << 8) | bytes[at + 1]
const uint16le = (bytes, at) => bytes[at] | (bytes[at + 1] << 8)
const uint24le = (bytes, at) => bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16)
const uint32 = (bytes, at, littleEndian) =>
  new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(at, littleEndian)

/** A WebP's size from its first chunk. Its data starts at byte 20. */
function webpSize(bytes) {
  if (bytes.length < 16 || ascii(bytes, 0, 4) !== 'RIFF' || ascii(bytes, 8, 4) !== 'WEBP') return null
  const chunk = ascii(bytes, 12, 4)
  // Lossy: a key frame's start code, then each side in 14 bits (the top two scale it).
  if (chunk === 'VP8 ' && bytes.length >= 30 && bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) {
    return { width: uint16le(bytes, 26) & 0x3fff, height: uint16le(bytes, 28) & 0x3fff }
  }
  // Lossless: a signature byte, then each side less one in 14 bits.
  if (chunk === 'VP8L' && bytes.length >= 25 && bytes[20] === 0x2f) {
    const bits = uint32(bytes, 21, true)
    return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 }
  }
  // Extended (alpha, animation, metadata): the canvas, each side less one in 24 bits.
  if (chunk === 'VP8X' && bytes.length >= 30) {
    return { width: uint24le(bytes, 24) + 1, height: uint24le(bytes, 27) + 1 }
  }
  return null
}

/** A PNG's size from its header chunk, which comes first. */
function pngSize(bytes) {
  if (bytes.length < 24 || bytes[0] !== 0x89 || ascii(bytes, 1, 3) !== 'PNG' || ascii(bytes, 12, 4) !== 'IHDR') return null
  return { width: uint32(bytes, 16, false), height: uint32(bytes, 20, false) }
}

// Start-of-frame markers, which hold the size. C4, C8 and CC share the range and don't.
const isFrameHeader = (marker) => marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)

/** A JPEG's size from its frame header, found by stepping over the segments before it. */
function jpegSize(bytes) {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null
  let at = 2
  // A segment is FF, its marker and a length; a frame header has its size 5 bytes in.
  while (at + 9 <= bytes.length) {
    if (bytes[at] !== 0xff) return null
    const marker = bytes[at + 1]
    if (marker === 0xff) {
      at += 1
      continue
    }
    if (isFrameHeader(marker)) return { width: uint16be(bytes, at + 7), height: uint16be(bytes, at + 5) }
    at += 2 + uint16be(bytes, at + 2)
  }
  return null
}

/** The pixel size an image's first bytes give, or null for a format it doesn't read or a file cut short. */
export function imageSize(bytes) {
  const size = webpSize(bytes) ?? pngSize(bytes) ?? jpegSize(bytes)
  return size && size.width > 0 && size.height > 0 ? size : null
}

function filesUnder(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? filesUnder(join(dir, entry.name)) : [join(dir, entry.name)],
  )
}

/**
 * Every WebP, PNG and JPEG under public/<folder>, by the path the site serves it at.
 * Other files, such as the clips, are skipped. An image it can't read stops it, so a
 * capture can't quietly fall back to a 16:9 frame.
 */
export function measureFolder(publicDir, folder) {
  const sizes = filesUnder(join(publicDir, folder))
    .filter((file) => MEASURED.has(extname(file).toLowerCase()))
    .map((file) => {
      const size = imageSize(readFileSync(file))
      if (!size) throw new Error(`[image-sizes] can't read the size of ${relative(publicDir, file)}`)
      return [`/${relative(publicDir, file).split(sep).join('/')}`, size]
    })
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  return Object.fromEntries(sizes)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..')
  const sizes = measureFolder(join(root, 'public'), SIZED_FOLDER)
  writeFileSync(join(root, 'src', 'content', 'image-sizes.json'), `${JSON.stringify(sizes, null, 2)}\n`)
  console.log(`[image-sizes] measured ${Object.keys(sizes).length} files in public/${SIZED_FOLDER}.`)
}
