// Draws the hero's robot at rest into the still picture that stands in its place until the shader has
// loaded, and for good where it can't (src/content/hero.ts names the files).
//
//   node scripts/robot-still.mjs
//
// Run it after changing src/gl/hero/robot.ts, its pose at rest or the theme's colours. It draws the
// shader itself in the system Chrome, at four times the size, and scales that down.
import { writeFileSync } from 'node:fs'
import { defaults } from '../packages/design-tokens/src/index.ts'
import { REST, robotPose, STILL_TIME } from '../src/gl/hero/gaze.ts'
import { ROBOT } from '../src/gl/hero/robot.ts'
import { launchChrome } from './devtools.mjs'

const OUT = 'public/assets/img/hero-robot-v1'
const WIDTH = 680
const HEIGHT = 902
const COPIES = [
  { width: WIDTH, path: `${OUT}.webp`, maxBytes: 50_000 },
  { width: 360, path: `${OUT}.360w.webp`, maxBytes: 20_000 },
]
const SHARPER = 4
const QUALITY = 0.86

const colour = (name) => [1, 3, 5].map((at) => (Number.parseInt(defaults[name].slice(at, at + 2), 16) / 255) ** 2.2)
const uniforms = {
  u_time: [STILL_TIME],
  u_ground: colour('--color-tertiary-bg'),
  u_lead: colour('--color-primary-500'),
  u_trail: colour('--color-primary-700'),
  u_hot: colour('--color-tertiary-ink'),
  u_live: colour('--color-secondary-500'),
  u_place: [0, 0, 1, 1],
  ...robotPose(REST),
}

/** Runs in the page. */
async function draw({ fragment, uniforms, width, height, sharper, widths, quality }) {
  const canvas = Object.assign(document.createElement('canvas'), { width: width * sharper, height: height * sharper })
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true })
  if (!gl) throw new Error('No WebGL2 in this Chrome')
  const vertex = `#version 300 es
    void main() { vec2 c = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)); gl_Position = vec4(c * 4.0 - 1.0, 0.0, 1.0); }`
  const program = gl.createProgram()
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  gl.useProgram(program)
  // What stands behind it is the bare ground.
  const ground = uniforms.u_ground.map((channel) => Math.round(255 * channel ** (1 / 2.2)))
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([...ground, 255]))
  gl.uniform2f(gl.getUniformLocation(program, 'u_size'), canvas.width, canvas.height)
  for (const [name, values] of Object.entries(uniforms)) gl[`uniform${values.length}f`](gl.getUniformLocation(program, name), ...values)
  gl.viewport(0, 0, canvas.width, canvas.height)
  gl.drawArrays(gl.TRIANGLES, 0, 3)

  return widths.map((to) => {
    // By halves: one long step down would skip pixels.
    let from = canvas
    while (from.width > to) {
      const next = document.createElement('canvas')
      next.width = Math.max(to, Math.round(from.width / 2))
      next.height = Math.round((next.width * height) / width)
      const context = next.getContext('2d')
      context.imageSmoothingQuality = 'high'
      context.drawImage(from, 0, 0, next.width, next.height)
      from = next
    }
    return from.toDataURL('image/webp', quality).split(',')[1]
  })
}

const { send, close } = await launchChrome()
try {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' })
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
  const input = { fragment: ROBOT, uniforms, width: WIDTH, height: HEIGHT, sharper: SHARPER, widths: COPIES.map(({ width }) => width), quality: QUALITY }
  const { result, exceptionDetails } = await send(
    'Runtime.evaluate',
    { expression: `(${draw})(${JSON.stringify(input)})`, returnByValue: true, awaitPromise: true },
    sessionId,
  )
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text)
  COPIES.forEach(({ path, maxBytes }, index) => {
    const bytes = Buffer.from(result.value[index], 'base64')
    if (bytes.length > maxBytes) throw new Error(`${path} would be ${bytes.length} bytes, past ${maxBytes}`)
    writeFileSync(path, bytes)
    console.log(`${path}: ${bytes.length} bytes`)
  })
} finally {
  await close()
}
