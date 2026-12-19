/*
 * The scene of React Bits' Lanyard (https://reactbits.dev/components/lanyard), as the owner asked for it
 * (2026-12-19). MIT + Commons Clause, copyright (c) 2026 David Haz; the licence is in LICENSE.md beside it.
 *
 * Ours is what surrounds it: the canvas covers the whole section, so the card can be dragged over the
 * page, and the camera looks at the card's own place (`slot`) wherever that stands. The section takes the
 * pointer and the canvas lets it through, so the words under it stay words.
 */
import {
  CatmullRomCurve3, Color, DirectionalLight, DoubleSide, Group, Matrix4, Mesh, MeshPhysicalMaterial, MeshStandardMaterial,
  NeutralToneMapping, PerspectiveCamera, Quaternion, Raycaster, RepeatWrapping, Scene, SRGBColorSpace, TorusGeometry, Vector2,
  Vector3, WebGLRenderer,
} from 'three'
import { STEP_MS } from '@/lib/matrix-rain'
import { BAND_COLUMNS, BEVEL, CARD, CLAMP_BODY, RING_RADIUS, THICKNESS } from './card'
import { paintBack, paintFront, paintStrap } from './faces'
import {
  buildBandGeometry, buildCardGeometry, buildClampGeometry, buildEnvironment, buildGrainTexture, buildWeaveTexture, makeCanvasTexture,
} from './meshes'
import { configureSimulation, createSimulation, JOINTS, MAX_STEP, PHYSICS, placeHanging, stepSimulation } from './simulation'

const FOV = 24
const SAMPLES = 72
const RING_TUBE = 0.0135
const EYELET_RADIUS = 0.036
const STRAP = 0.36 * 0.65
const BAND_BEND = [-0.95, -0.28, 0.28, 0.95]
const FLIP_SPIN = 9
const SILVER = '#d9dce2'
/** The view the component shows its card in, 0.6 of it tall: it sets how far the camera stands. */
const VIEW_HEIGHT = CARD.height / 0.6
const DISTANCE = VIEW_HEIGHT / 2 / Math.tan((FOV * Math.PI) / 360)
const CARD_TOP = VIEW_HEIGHT / 2 - VIEW_HEIGHT * 0.27
const NEAR = 0.1
const FAR = 200
/** A press that travels further than this, in px, or lasts longer, in ms, is a drag and not a click. */
const DRAG_PX = 6
const CLICK_MS = 450
const MAX_RATIO = 2
const MAX_PIXELS = 6_000_000
const RAIN_EASE_S = 0.6

export interface LanyardOptions {
  canvas: HTMLCanvasElement
  context: WebGL2RenderingContext
  /** The section it hangs in and is dragged over. */
  section: HTMLElement
  /** The card's place in the page. */
  slot: HTMLElement
  photo: HTMLImageElement
  isStill: boolean
  onTurn(isBack: boolean): void
}

export interface LanyardScene {
  flip(): void
  setBack(photo: HTMLImageElement, backdrop: HTMLImageElement): void
  /** Holds the breeze, for whoever reaches the badge from the keyboard. */
  setCalm(isCalm: boolean): void
  dispose(): void
}

export function startLanyard({ canvas, context, section, slot, photo, isStill, onTurn }: LanyardOptions): LanyardScene {
  const renderer = new WebGLRenderer({ canvas, context })
  renderer.setClearColor(0x000000, 0)
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = NeutralToneMapping
  renderer.toneMappingExposure = 1

  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
  const scene = new Scene()
  const environment = buildEnvironment(renderer)
  scene.environment = environment.texture
  const camera = new PerspectiveCamera(FOV, 1, NEAR, FAR)
  camera.position.set(0, 0, DISTANCE)
  camera.updateMatrixWorld()
  const keyLight = new DirectionalLight(0xffffff, 1.6)
  keyLight.position.set(-2.5, 4, 6)
  const fillLight = new DirectionalLight(0xffffff, 0.35)
  fillLight.position.set(3, -1, 4)
  scene.add(keyLight, fillLight)

  const front = paintFront(photo)
  const strap = paintStrap()
  const frontTexture = makeCanvasTexture(front, anisotropy)
  let backTexture = frontTexture
  let backFace: ReturnType<typeof paintBack> | undefined
  const strapTexture = makeCanvasTexture(strap.canvas, anisotropy)
  strapTexture.wrapT = RepeatWrapping
  const grain = buildGrainTexture()
  const weave = buildWeaveTexture()
  weave.repeat.set(2, 2 * strap.ratio)

  // The component's glossy finish.
  const lacquer = { roughness: 0.42, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06, normalMap: grain, normalScale: new Vector2(0.06, 0.06) }
  const frontMaterial = new MeshPhysicalMaterial({ ...lacquer, map: frontTexture })
  const backMaterial = new MeshPhysicalMaterial({ ...lacquer, map: frontTexture })
  const edgeMaterial = new MeshPhysicalMaterial({ roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08 })
  edgeMaterial.color.setRGB(0.92, 0.92, 0.92, SRGBColorSpace)
  const metalMaterial = new MeshStandardMaterial({ metalness: 1, color: SILVER, roughness: 0.16 })
  const bandMaterial = new MeshPhysicalMaterial({
    map: strapTexture,
    normalMap: weave,
    normalScale: new Vector2(0.7, 0.7),
    roughness: 0.68,
    sheen: 1,
    sheenRoughness: 0.42,
    sheenColor: new Color(0.32, 0.32, 0.34),
    side: DoubleSide,
  })

  const geometry = buildCardGeometry()
  const cardGroup = new Group()
  const bodyMesh = new Mesh(geometry.body, edgeMaterial)
  const frontMesh = new Mesh(geometry.face, frontMaterial)
  const backMesh = new Mesh(geometry.face, backMaterial)
  frontMesh.position.z = THICKNESS / 2 + BEVEL + 0.0006
  backMesh.rotation.y = Math.PI
  backMesh.position.z = -frontMesh.position.z
  const ring = new Mesh(new TorusGeometry(RING_RADIUS, RING_TUBE, 18, 72), metalMaterial)
  ring.rotation.y = Math.PI / 2 - 0.7
  ring.position.set(0, CARD.ringY, 0)
  cardGroup.add(bodyMesh, frontMesh, backMesh, ring)
  scene.add(cardGroup)

  const bandGeometry = buildBandGeometry(SAMPLES)
  const band = new Mesh(bandGeometry, bandMaterial)
  band.frustumCulled = false
  scene.add(band)

  const clampGroup = new Group()
  const clampMesh = new Mesh(buildClampGeometry(STRAP), metalMaterial)
  clampMesh.position.y = EYELET_RADIUS + CLAMP_BODY / 2 - 0.004
  const eyelet = new Mesh(new TorusGeometry(EYELET_RADIUS, 0.0105, 14, 40), metalMaterial)
  clampGroup.add(clampMesh, eyelet)
  scene.add(clampGroup)

  const sim = createSimulation()
  const controls: Vector3[] = []
  const mouth = new Vector3()
  const tuck = new Vector3()
  const curve = new CatmullRomCurve3(controls, false, 'centripetal')
  const listeners = new AbortController()
  const { signal } = listeners
  let raf = 0
  let last = 0
  let time = 0
  let owed = 0
  let isVisible = true
  let isAlive = true
  let isPlaced = false
  let isHovering = false
  let isCalm = false
  let press: { x: number; y: number; time: number; point: Vector3 } | null = null
  let isAfterGrab = false
  let rainLevel = 0
  let rainTime = 0
  let rainDrawn = -1

  /** Points the camera so the card, at rest, fills its place in the page at the component's own perspective. */
  function frameView() {
    const stage = canvas.getBoundingClientRect()
    const place = slot.getBoundingClientRect()
    if (stage.width === 0 || stage.height === 0 || place.height === 0) return
    const unit = place.height / CARD.height
    const left = (stage.left - place.left - place.width / 2) / unit
    const top = CARD_TOP + (place.top - stage.top) / unit
    const near = NEAR / DISTANCE
    camera.projectionMatrix.makePerspective(
      left * near, (left + stage.width / unit) * near, top * near, (top - stage.height / unit) * near, NEAR, FAR, camera.coordinateSystem,
    )
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    const ratio = Math.min(window.devicePixelRatio || 1, MAX_RATIO, Math.sqrt(MAX_PIXELS / (stage.width * stage.height)))
    renderer.setPixelRatio(ratio)
    renderer.setSize(stage.width, stage.height, false)

    const anchorY = top + 0.2
    sim.anchor.set(0, anchorY, 0)
    configureSimulation(sim, anchorY - CARD_TOP - (CARD.hangY - CARD.height / 2))
    sim.nodes[0]!.copy(sim.anchor)
    sim.previous[0]!.copy(sim.anchor)
    if (!isPlaced) placeHanging(sim, !isStill)
    isPlaced = true
    render()
    start()
  }

  const points = Array.from({ length: SAMPLES }, () => new Vector3())
  const sides = Array.from({ length: SAMPLES }, () => new Vector3())
  const bends = BAND_BEND.map((angle): [number, number] => [Math.cos(angle), Math.sin(angle)])
  const spare = new Vector3()
  const turnBack = new Quaternion()
  const tangent = new Vector3()
  const toCamera = new Vector3()
  const basis = new Matrix4()
  const axis = new Vector3()
  const across = new Vector3()
  const facing = new Vector3()
  const end = new Vector3()

  function updateBand() {
    const hang = sim.nodes[JOINTS]!
    const reach = EYELET_RADIUS + CLAMP_BODY + 0.05
    let guide = JOINTS - 1
    while (guide > 0 && sim.nodes[guide]!.distanceTo(hang) < reach * 1.1) guide--
    axis.subVectors(sim.nodes[guide]!, hang)
    if (axis.lengthSq() < 1e-8) axis.set(0, 1, 0).applyQuaternion(sim.body.quaternion)
    axis.normalize()
    mouth.copy(hang).addScaledVector(axis, reach)
    tuck.copy(hang).addScaledVector(axis, EYELET_RADIUS + CLAMP_BODY * 0.35)
    controls.length = 0
    for (let i = 0; i <= guide; i++) controls.push(sim.nodes[i]!)
    controls.push(mouth, tuck)
    curve.updateArcLengths()
    for (let i = 0; i < SAMPLES; i++) curve.getPointAt(i / (SAMPLES - 1), points[i]!)
    const length = curve.getLength()
    const held = 1 - mouth.distanceTo(tuck) / Math.max(length, 0.001)
    const position = bandGeometry.getAttribute('position')
    const normal = bandGeometry.getAttribute('normal')
    const uv = bandGeometry.getAttribute('uv')
    const columns = BAND_COLUMNS.length
    const restLength = sim.rest * JOINTS
    const repeats = restLength / (STRAP * strap.ratio)
    const width = STRAP / Math.pow(Math.max(1, length / Math.max(restLength, 0.001)), 0.35)
    for (let i = 0; i < SAMPLES; i++) {
      tangent.subVectors(points[Math.min(SAMPLES - 1, i + 1)]!, points[Math.max(0, i - 1)]!)
      if (tangent.lengthSq() < 1e-12) tangent.set(0, -1, 0)
      tangent.normalize()
      toCamera.subVectors(camera.position, points[i]!).normalize()
      const side = sides[i]!.crossVectors(toCamera, tangent)
      if (side.lengthSq() < 1e-10) side.copy(i > 0 ? sides[i - 1]! : spare.set(1, 0, 0))
      side.normalize()
      if (i > 0 && side.dot(sides[i - 1]!) < 0) side.negate()
      const angle = -sim.twist * Math.pow(Math.min(1, i / (SAMPLES - 1) / held), 1.3)
      facing.crossVectors(tangent, side)
      across.copy(side).multiplyScalar(Math.cos(angle)).addScaledVector(facing, Math.sin(angle))
      facing.crossVectors(tangent, across)
      const p = points[i]!
      const v = (1 - i / (SAMPLES - 1)) * repeats
      for (let c = 0; c < columns; c++) {
        const k = i * columns + c
        const offset = (BAND_COLUMNS[c]! - 0.5) * width
        const [bendCos, bendSin] = bends[c]!
        position.setXYZ(k, p.x + across.x * offset, p.y + across.y * offset, p.z + across.z * offset)
        normal.setXYZ(
          k,
          facing.x * bendCos + across.x * bendSin,
          facing.y * bendCos + across.y * bendSin,
          facing.z * bendCos + across.z * bendSin
        )
        uv.setXY(k, BAND_COLUMNS[c]!, v)
      }
    }
    end.copy(across)
    position.needsUpdate = true
    normal.needsUpdate = true
    uv.needsUpdate = true

    across.copy(end).addScaledVector(axis, -end.dot(axis)).normalize()
    facing.crossVectors(across, axis).normalize()
    basis.makeBasis(across, axis, facing)
    clampGroup.quaternion.setFromRotationMatrix(basis)
    clampGroup.position.copy(hang)
  }

  function render() {
    cardGroup.position.copy(sim.body.position)
    cardGroup.quaternion.copy(sim.body.quaternion)
    updateBand()
    renderer.render(scene, camera)
  }

  /** The rain behind him comes up as the back turns into view and fades as it turns away. */
  function fallRain(dt: number) {
    if (!backFace || isStill) return
    const isBack = Math.cos(sim.twist) < 0
    if (!isBack && rainLevel === 0) return
    rainLevel = Math.min(1, Math.max(0, rainLevel + (isBack ? dt : -dt) / RAIN_EASE_S))
    rainTime = rainLevel === 0 ? 0 : rainTime + dt * 1000
    const step = Math.floor(rainTime / STEP_MS)
    if (step === rainDrawn && rainLevel !== 0) return
    rainDrawn = step
    backFace.rain(step, rainLevel)
    backTexture.needsUpdate = true
  }

  function tick(now: number) {
    raf = 0
    if (!isAlive) return
    const dt = Math.min(1 / 30, Math.max(1 / 240, (now - last) / 1000))
    last = now
    time += dt
    const breeze = isStill || isCalm ? 0 : PHYSICS.breeze
    // Whole steps, the rest owed to the next frame. The strap's give depends on the step's length, so one
    // that followed the screen's uneven frames would keep the badge trembling.
    owed += dt
    const steps = Math.floor(owed / MAX_STEP)
    owed -= steps * MAX_STEP
    stepSimulation(sim, steps * MAX_STEP, { ...PHYSICS, breeze }, time)
    const { position, quaternion } = sim.body
    if (!Number.isFinite(position.x + position.y + position.z + quaternion.w)) {
      sim.grab = null
      placeHanging(sim, false)
    }
    fallRain(dt)
    render()
    const isResting = sim.calm > 1.2 && !sim.grab && breeze === 0 && (rainLevel === 0 || isCalm)
    if (isVisible && !isResting) raf = requestAnimationFrame(tick)
  }

  function start() {
    if (raf || !isVisible || !isAlive) return
    sim.calm = 0
    last = performance.now()
    raf = requestAnimationFrame(tick)
  }

  const raycaster = new Raycaster()
  const pointer = new Vector2()

  function aim(at: { clientX: number; clientY: number }) {
    const box = canvas.getBoundingClientRect()
    pointer.set(((at.clientX - box.left) / box.width) * 2 - 1, -((at.clientY - box.top) / box.height) * 2 + 1)
    raycaster.setFromCamera(pointer, camera)
  }

  function pickCard() {
    cardGroup.updateMatrixWorld()
    return raycaster.intersectObjects([bodyMesh, frontMesh, backMesh], false)[0] ?? null
  }

  function setCursor(value: string) {
    if (section.style.cursor !== value) section.style.cursor = value
  }

  function flip(point?: Vector3) {
    const { body } = sim
    const up = new Vector3(0, 1, 0).applyQuaternion(body.quaternion)
    let direction = sim.turn > 0 ? -1 : 1
    if (sim.turn === 0 && point) {
      const away = new Vector3().subVectors(point, camera.position).normalize()
      direction = new Vector3().subVectors(point, body.position).cross(away).dot(up) < 0 ? -1 : 1
    }
    sim.turn = sim.turn === 0 ? Math.PI * direction : 0
    if (isStill) {
      // At once, where less motion was asked for.
      body.quaternion.premultiply(turnBack.setFromAxisAngle(up, sim.turn - sim.twist))
      sim.twist = sim.turn
      sim.twistRaw = sim.turn
    } else {
      body.angular.addScaledVector(up, FLIP_SPIN * direction)
    }
    onTurn(sim.turn !== 0)
    start()
  }

  section.addEventListener('pointerdown', (event) => {
    isAfterGrab = false
    if (event.button > 0 || !event.isPrimary) return
    aim(event)
    const hit = pickCard()
    if (!hit) return
    sim.grab = {
      local: hit.point.clone().sub(sim.body.position).applyQuaternion(turnBack.copy(sim.body.quaternion).invert()),
      rotation: sim.body.quaternion.clone(),
      reach: hit.distance,
      from: hit.point.clone(),
      target: hit.point.clone(),
    }
    press = { x: event.clientX, y: event.clientY, time: performance.now(), point: hit.point.clone() }
    section.setPointerCapture(event.pointerId)
    setCursor('grabbing')
    start()
  }, { signal })

  section.addEventListener('pointermove', (event) => {
    if (!event.isPrimary) return
    if (!sim.grab && event.pointerType === 'touch') return
    aim(event)
    if (sim.grab) {
      if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > DRAG_PX) press = null
      raycaster.ray.at(sim.grab.reach, sim.grab.target)
      start()
      return
    }
    isHovering = pickCard() !== null
    setCursor(isHovering ? 'grab' : '')
  }, { signal })

  function letGo(event: PointerEvent) {
    if (!sim.grab || !event.isPrimary) return
    sim.grab = null
    isAfterGrab = true
    if (press && event.type === 'pointerup' && performance.now() - press.time < CLICK_MS) flip(press.point)
    press = null
    setCursor(isHovering && event.pointerType !== 'touch' ? 'grab' : '')
    start()
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) section.addEventListener(type, letGo, { signal })

  // While it is held, the words and links under the card are left alone.
  section.addEventListener('mousedown', (event) => {
    if (sim.grab) event.preventDefault()
  }, { signal })
  section.addEventListener('click', (event) => {
    if (!isAfterGrab || event.detail === 0) return
    isAfterGrab = false
    event.preventDefault()
    event.stopPropagation()
  }, { signal, capture: true })
  section.addEventListener('touchstart', (event) => {
    const touch = event.touches[0]
    if (!touch || event.touches.length !== 1) return
    aim(touch)
    if (pickCard()) event.preventDefault()
  }, { signal, passive: false })

  const sizes = new ResizeObserver(frameView)
  sizes.observe(section)
  sizes.observe(slot)
  const sight = new IntersectionObserver((entries) => {
    isVisible = entries[entries.length - 1]?.isIntersecting ?? false
    start()
  })
  sight.observe(canvas)
  frameView()

  return {
    flip: () => flip(),
    setBack(picture, backdrop) {
      backFace = paintBack(picture, backdrop)
      backTexture = makeCanvasTexture(backFace.canvas, anisotropy)
      backMaterial.map = backTexture
      start()
    },
    setCalm(next) {
      isCalm = next
      start()
    },
    dispose() {
      isAlive = false
      cancelAnimationFrame(raf)
      listeners.abort()
      sizes.disconnect()
      sight.disconnect()
      setCursor('')
      for (const mesh of [bodyMesh, frontMesh, ring, clampMesh, eyelet, band]) mesh.geometry.dispose()
      for (const material of [frontMaterial, backMaterial, edgeMaterial, metalMaterial, bandMaterial]) material.dispose()
      for (const texture of [frontTexture, backTexture, strapTexture, grain, weave]) texture.dispose()
      environment.dispose()
      renderer.dispose()
    },
  }
}
