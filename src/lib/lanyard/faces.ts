import { NORAV_LOGO } from '@norav/content-schema/brand'
import { createRain } from '@/lib/matrix-rain'
import { CARD } from './card'

const INK = '#10141f'
const PAPER = '#f1eee8'
const NIGHT = '#060d0d'
const CORAL = '#ff6a4d'
const WIDTH = 1024
const HEIGHT = Math.round((WIDTH * CARD.height) / CARD.width)
const STRAP = '#0b0d13'

type Picture = HTMLImageElement | HTMLCanvasElement

function surface(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return [canvas, canvas.getContext('2d')]
}

function drawLogo(context: CanvasRenderingContext2D, x: number, y: number, height: number, ink: string) {
  const [left = 0, top = 0, , size = 1] = NORAV_LOGO.viewBox.split(' ').map(Number)
  context.save()
  context.translate(x, y)
  context.scale(height / size, height / size)
  context.translate(-left, -top)
  for (const path of NORAV_LOGO.paths) {
    if (path.role === 'cut') continue
    context.fillStyle = path.role === 'accent' ? CORAL : ink
    context.fill(new Path2D(path.d))
  }
  context.restore()
}

/**
 * Covers a box with the photo, cropped evenly. It names no part of the photo, because an `img` with a
 * `srcset` gives its size in page pixels and browsers disagree on which ones a crop is in.
 */
function cover(context: CanvasRenderingContext2D, photo: HTMLImageElement, width: number, height: number) {
  const scale = Math.max(width / photo.naturalWidth, height / photo.naturalHeight)
  const w = photo.naturalWidth * scale
  const h = photo.naturalHeight * scale
  context.imageSmoothingQuality = 'high'
  context.drawImage(photo, (width - w) / 2, (height - h) / 2, w, h)
}

/** The photo as a square as wide as the card, at its foot, with its own backdrop carried up to the card's top. */
function drawPhoto(context: CanvasRenderingContext2D, photo: HTMLImageElement, width: number, height: number) {
  const [square, inner] = surface(width, width)
  if (!inner) return
  cover(inner, photo, width, width)
  // A strip of the backdrop made tiny and drawn large is its light, left to right, with no grain.
  const [strip, small] = surface(8, 1)
  small?.drawImage(square, 0, 0, width, width * 0.04, 0, 0, 8, 1)
  context.imageSmoothingQuality = 'high'
  context.drawImage(strip, 0.5, 0, 7, 1, 0, 0, width, height)

  inner.globalCompositeOperation = 'destination-in'
  const fade = inner.createLinearGradient(0, 0, 0, width * 0.07)
  fade.addColorStop(0, 'rgb(0 0 0 / 0)')
  fade.addColorStop(1, 'rgb(0 0 0 / 1)')
  inner.fillStyle = fade
  inner.fillRect(0, 0, width, width)
  context.drawImage(square, 0, height - width)
}

/** The logo in one corner and the address in the other, either side of the slot. */
function drawHeader(context: CanvasRenderingContext2D, width: number, ink: string) {
  const unit = width / WIDTH
  drawLogo(context, 64 * unit, 150 * unit, 84 * unit, ink)
  context.fillStyle = ink
  context.font = `500 ${40 * unit}px "JetBrains Mono", monospace`
  context.textAlign = 'right'
  context.textBaseline = 'middle'
  context.fillText('norav.dev', width - 64 * unit, 192 * unit)
}

export function paintFront(photo: HTMLImageElement): HTMLCanvasElement {
  const [canvas, context] = surface(WIDTH, HEIGHT)
  if (!context) return canvas
  context.fillStyle = '#d6d5d8'
  context.fillRect(0, 0, WIDTH, HEIGHT)
  drawPhoto(context, photo, WIDTH, HEIGHT)
  drawHeader(context, WIDTH, INK)
  return canvas
}

export interface BackFace {
  canvas: HTMLCanvasElement
  /** Draws the rain behind him at this time and strength. It is the only part of the face that changes. */
  rain(steps: number, level: number): void
}

/** Smaller than the front: the rain is drawn and sent to the GPU again some twenty times a second. */
const BACK_WIDTH = 640
const BACK_HEIGHT = Math.round((BACK_WIDTH * CARD.height) / CARD.width)

/** The second photo, with digital rain falling behind him through the mask of its backdrop. */
export function paintBack(photo: HTMLImageElement, backdrop: Picture): BackFace {
  const [still, base] = surface(BACK_WIDTH, BACK_HEIGHT)
  const [canvas, context] = surface(BACK_WIDTH, BACK_HEIGHT)
  const [drops, wet] = surface(BACK_WIDTH, BACK_HEIGHT)
  if (base) {
    base.fillStyle = NIGHT
    base.fillRect(0, 0, BACK_WIDTH, BACK_HEIGHT)
    drawPhoto(base, photo, BACK_WIDTH, BACK_HEIGHT)
    drawHeader(base, BACK_WIDTH, PAPER)
  }
  const draw = createRain(BACK_WIDTH, BACK_HEIGHT)
  // Below the header, and behind him: opaque where the backdrop shows.
  const [mask, veil] = surface(BACK_WIDTH, BACK_HEIGHT)
  const top = BACK_HEIGHT - BACK_WIDTH
  if (veil) {
    const fade = veil.createLinearGradient(0, top * 0.8, 0, top)
    fade.addColorStop(0, 'rgb(0 0 0 / 0)')
    fade.addColorStop(1, 'rgb(0 0 0 / 1)')
    veil.fillStyle = fade
    veil.fillRect(0, 0, BACK_WIDTH, top)
    veil.drawImage(backdrop, 0, top, BACK_WIDTH, BACK_WIDTH)
  }

  const rain = (steps: number, level: number) => {
    if (!context || !wet) return
    context.globalAlpha = 1
    context.drawImage(still, 0, 0)
    if (level <= 0) return
    draw(wet, steps)
    wet.globalAlpha = 1
    wet.globalCompositeOperation = 'destination-in'
    wet.drawImage(mask, 0, 0)
    wet.globalCompositeOperation = 'source-over'
    context.globalAlpha = level
    context.drawImage(drops, 0, 0)
  }
  rain(0, 0)
  return { canvas, rain }
}

const STRAP_ACROSS = 192
const STRAP_ALONG = 720

/** One length of the strap with the logo along it, turned as the band's texture runs. */
export function paintStrap(): { canvas: HTMLCanvasElement; ratio: number } {
  const [canvas, context] = surface(STRAP_ACROSS, STRAP_ALONG)
  if (context) {
    context.fillStyle = STRAP
    context.fillRect(0, 0, STRAP_ACROSS, STRAP_ALONG)
    context.translate(STRAP_ACROSS, 0)
    context.rotate(Math.PI / 2)
    const height = STRAP_ACROSS * 0.56
    drawLogo(context, (STRAP_ALONG - height * NORAV_LOGO.aspectRatio) / 2, (STRAP_ACROSS - height) / 2, height, PAPER)
  }
  return { canvas, ratio: STRAP_ALONG / STRAP_ACROSS }
}
