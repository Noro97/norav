/*
 * From React Bits' Lanyard (https://reactbits.dev/components/lanyard), which the owner asked for as it
 * is (2026-12-19). MIT + Commons Clause, copyright (c) 2026 David Haz: this copy is a part of this site
 * and isn't for redistribution on its own. The notice and the full licence are in LICENSE.md beside it.
 */
import {
  BufferAttribute, BufferGeometry, CanvasTexture, Color, DataTexture, DoubleSide, ExtrudeGeometry, LinearFilter,
  LinearMipmapLinearFilter, Mesh, MeshBasicMaterial, Path, PlaneGeometry, PMREMGenerator, RepeatWrapping, Scene, Shape,
  ShapeGeometry, SRGBColorSpace, type WebGLRenderer,
} from 'three'
import { BAND_COLUMNS, BEVEL, CARD, CLAMP_BODY, THICKNESS } from './card'

const seeded = (start: number) => {
  let state = start >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const traceRoundedRect = (path: Path, x: number, y: number, width: number, height: number, radius: number): void => {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2))
  const k = r * 0.4477
  path.moveTo(x + r, y)
  path.lineTo(x + width - r, y)
  path.bezierCurveTo(x + width - k, y, x + width, y + k, x + width, y + r)
  path.lineTo(x + width, y + height - r)
  path.bezierCurveTo(x + width, y + height - k, x + width - k, y + height, x + width - r, y + height)
  path.lineTo(x + r, y + height)
  path.bezierCurveTo(x + k, y + height, x, y + height - k, x, y + height - r)
  path.lineTo(x, y + r)
  path.bezierCurveTo(x, y + k, x + k, y, x + r, y)
}

/** The card's body with its slot cut through, and the flat face a picture goes on. */
export const buildCardGeometry = () => {
  const { width, height, radius, slot } = CARD
  const outline = new Shape()
  traceRoundedRect(
    outline,
    -width / 2 + BEVEL,
    -height / 2 + BEVEL,
    width - BEVEL * 2,
    height - BEVEL * 2,
    Math.max(radius - BEVEL, 0.005)
  )
  const hole = new Path()
  traceRoundedRect(
    hole,
    -slot.width / 2 - BEVEL,
    slot.y - slot.height / 2 - BEVEL,
    slot.width + BEVEL * 2,
    slot.height + BEVEL * 2,
    slot.height / 2 + BEVEL
  )
  outline.holes.push(hole)
  const body = new ExtrudeGeometry(outline, {
    depth: THICKNESS,
    bevelEnabled: true,
    bevelThickness: BEVEL,
    bevelSize: BEVEL,
    bevelSegments: 5,
    curveSegments: 24
  })
  body.translate(0, 0, -THICKNESS / 2)
  const face = new ShapeGeometry(outline, 24)
  const position = face.getAttribute('position')
  const uv = face.getAttribute('uv')
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, (position.getX(i) + width / 2) / width, (position.getY(i) + height / 2) / height)
  }
  uv.needsUpdate = true
  return { body, face }
}

export const buildClampGeometry = (width: number): ExtrudeGeometry => {
  const shape = new Shape()
  const w = width * 1.16
  traceRoundedRect(shape, -w / 2 + 0.014, -CLAMP_BODY / 2 + 0.014, w - 0.028, CLAMP_BODY - 0.028, 0.024)
  const geometry = new ExtrudeGeometry(shape, {
    depth: 0.02,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.014,
    bevelSegments: 6,
    curveSegments: 10
  })
  geometry.translate(0, 0, -0.01)
  return geometry
}

export const buildBandGeometry = (count: number): BufferGeometry => {
  const columns = BAND_COLUMNS.length
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(count * columns * 3), 3))
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(count * columns * 3), 3))
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(count * columns * 2), 2))
  const index: number[] = []
  for (let i = 0; i < count - 1; i++) {
    for (let c = 0; c < columns - 1; c++) {
      const a = i * columns + c
      index.push(a, a + columns, a + 1, a + 1, a + columns, a + columns + 1)
    }
  }
  geometry.setIndex(index)
  return geometry
}

/** Studio light: the panels the lacquer and the metal reflect. */
export const buildEnvironment = (renderer: WebGLRenderer) => {
  const scene = new Scene()
  scene.background = new Color(0.035, 0.035, 0.04)
  const geometry = new PlaneGeometry(1, 1)
  const materials: MeshBasicMaterial[] = []
  const panel = (intensity: number, position: [number, number, number], scale: [number, number], rotation = 0) => {
    const material = new MeshBasicMaterial({
      color: new Color(intensity, intensity, intensity),
      side: DoubleSide
    })
    materials.push(material)
    const mesh = new Mesh(geometry, material)
    mesh.position.set(...position)
    mesh.scale.set(scale[0], scale[1], 1)
    mesh.lookAt(0, 0, 0)
    mesh.rotateZ(rotation)
    scene.add(mesh)
  }
  panel(2.6, [0, 4.5, 8], [9, 4])
  panel(6, [-5.5, 0.5, 7], [0.9, 14])
  panel(4, [5, -0.5, 8], [0.6, 14])
  panel(3.5, [0, -1, 9], [24, 0.35], Math.PI / 3)
  panel(2.5, [1, 2.5, 9], [24, 0.2], Math.PI / 3)
  panel(1.4, [0, 6, -6], [12, 4])
  panel(0.5, [0, -7, 1], [16, 6])
  panel(0.9, [8, 0, -2], [4, 10])
  const pmrem = new PMREMGenerator(renderer)
  const target = pmrem.fromScene(scene, 0.035)
  pmrem.dispose()
  geometry.dispose()
  materials.forEach(material => material.dispose())
  return target
}

export const makeCanvasTexture = (canvas: HTMLCanvasElement, anisotropy: number): CanvasTexture => {
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = anisotropy
  return texture
}

export const buildGrainTexture = (): CanvasTexture => {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return new CanvasTexture(canvas)
  const random = seeded(7)
  const field = Float32Array.from({ length: size * size }, () => random())
  const height = (x: number, y: number) => {
    let sum = 0
    for (let j = -1; j <= 1; j++) {
      for (let i = -1; i <= 1; i++) sum += field[((y + j + size) % size) * size + ((x + i + size) % size)]!
    }
    return (sum / 9) * 1.6
  }
  const image = ctx.createImageData(size, size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = height((x - 1 + size) % size, y) - height((x + 1) % size, y)
      const ny = height(x, (y - 1 + size) % size) - height(x, (y + 1) % size)
      const length = Math.hypot(nx, ny, 1)
      const i = (y * size + x) * 4
      image.data[i] = ((nx / length) * 0.5 + 0.5) * 255
      image.data[i + 1] = ((ny / length) * 0.5 + 0.5) * 255
      image.data[i + 2] = ((1 / length) * 0.5 + 0.5) * 255
      image.data[i + 3] = 255
    }
  }
  ctx.putImageData(image, 0, 0)
  const texture = new CanvasTexture(canvas)
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.repeat.set(5, 7)
  return texture
}

export const buildWeaveTexture = (): DataTexture => {
  const size = 128
  const threads = 8
  const random = seeded(19)
  const fiber = Float32Array.from({ length: size * size }, () => random())
  const profile = (f: number) => Math.sqrt(Math.max(0, 1 - 4 * f * f))
  const height = (x: number, y: number) => {
    const px = ((x % size) + size) % size
    const py = ((y % size) + size) % size
    const u = (px / size) * threads
    const v = (py / size) * threads
    const cu = Math.floor(u)
    const cv = Math.floor(v)
    const fu = u - cu - 0.5
    const fv = v - cv - 0.5
    const lift = (cu + cv) % 2 === 0
    const warp = profile(fu) * (0.55 + 0.45 * Math.cos(fv * Math.PI * (lift ? 1 : 0.6)))
    const weft = profile(fv) * (0.55 + 0.45 * Math.cos(fu * Math.PI * (lift ? 0.6 : 1)))
    return (lift ? Math.max(warp, weft * 0.7) : Math.max(weft, warp * 0.7)) + fiber[py * size + px]! * 0.08
  }
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (height(x - 1, y) - height(x + 1, y)) * 1.6
      const ny = (height(x, y - 1) - height(x, y + 1)) * 1.6
      const length = Math.hypot(nx, ny, 1)
      const i = (y * size + x) * 4
      data[i] = ((nx / length) * 0.5 + 0.5) * 255
      data[i + 1] = ((ny / length) * 0.5 + 0.5) * 255
      data[i + 2] = ((1 / length) * 0.5 + 0.5) * 255
      data[i + 3] = 255
    }
  }
  const texture = new DataTexture(data, size, size)
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}
