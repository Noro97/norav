/**
 * The physics of a badge on a strap, in the badge's own units: its width is 100, down is positive,
 * and the origin is where the badge hangs at rest. Plain numbers, so it is tested without a page;
 * `badge-motion.ts` draws it.
 *
 * The strap is a chain of points that only resists being longer than it is, and gives under a hard
 * pull. The badge is two points a fixed distance apart, its ring and a point in its lower half, so
 * one solver moves both. Turning over is a spring of its own.
 */
export interface Point {
  x: number
  y: number
}

export interface Lanyard {
  /** The strap from the top down; the last point is the badge's ring. */
  strap: Point[]
  /** The badge's lean, in radians: 0 hangs straight. */
  lean: number
  /** How far it is turned over, in radians: 0 is the front, ±π the back. */
  turn: number
  /** Advances by `seconds`. Says whether anything still moves. */
  step(seconds: number): boolean
  /** Takes hold of the badge at a point of it, as seen on the page. */
  grab(at: Point): void
  drag(to: Point): void
  release(): void
  /** Pushes the badge sideways, in units a second. */
  nudge(speed: number): void
  /** Turns to the back or the front, at once where nothing may move. */
  show(side: 'front' | 'back', options?: { still?: boolean; direction?: 1 | -1 }): void
}

const SEGMENTS = 5
/** From the ring to the badge's second point, a little below its middle. */
const ARM = 84
const GRAVITY = 2400
const SUBSTEP = 1 / 480
/** How far the badge's weight draws the strap out at that step, so it can hang where it was drawn. */
const SAG = 1.15
const LONGEST_STEP = 1 / 30
/** How readily each kind of point moves: the top is fixed, the strap is light, the badge is heavy. */
const STRAP_WEIGHT = 20
const RING_WEIGHT = 4
const BADGE_WEIGHT = 1
/** The strap's pull, at most: about three times what the badge weighs, and a little more as it stretches. */
const HOLD = 3 * GRAVITY * 1.3
const STRETCH = 18
/** What the swing loses in a second, on the strap and on the badge. */
const STRAP_DRAG = 2
const BADGE_DRAG = 1.1
const FASTEST = 1400
const TURN_SPRING = 30
const TURN_DRAG = 3
const FLIP_SPIN = 9
/** A badge that moves sideways leads with one edge. */
const YAW_PER_SPEED = 0.0011
const WIDEST_YAW = 0.6
/** Under this much motion, for this long, it has come to rest. */
const CALM_SPEED = 2
const CALM_TURN = 0.02
const CALM_SECONDS = 0.4

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

export function createLanyard(length: number): Lanyard {
  const segment = (length - SAG) / SEGMENTS
  // The chain from the top, the ring, then the badge's second point.
  const points: Point[] = [
    ...Array.from({ length: SEGMENTS + 1 }, (_, index) => ({ x: 0, y: ((index - SEGMENTS) * length) / SEGMENTS })),
    { x: 0, y: ARM },
  ]
  const speeds = points.map(() => ({ x: 0, y: 0 }))
  const before = points.map((point) => ({ ...point }))
  const weights = points.map((_, index) =>
    index === 0 ? 0 : index < SEGMENTS ? STRAP_WEIGHT : index === SEGMENTS ? RING_WEIGHT : BADGE_WEIGHT,
  )
  const ring = points[SEGMENTS]!
  const badge = points[SEGMENTS + 1]!
  let held: { grip: Point; from: Point; to: Point } | undefined
  let side = 0
  let turnSpeed = 0
  let calm = 0

  /** Moves two points towards `rest` apart, as far as `most` allows. */
  function pull(from: number, to: number, rest: number, most: number) {
    const a = points[from]!
    const b = points[to]!
    const dx = b.x - a.x
    const dy = b.y - a.y
    const distance = Math.hypot(dx, dy)
    if (distance === 0) return
    const over = distance - rest
    const give = clamp(over / (weights[from]! + weights[to]!), -most, most) / distance
    a.x += dx * give * weights[from]!
    a.y += dy * give * weights[from]!
    b.x -= dx * give * weights[to]!
    b.y -= dy * give * weights[to]!
  }

  /**
   * Brings the held spot to the pointer. The spot is `ring + grip × (badge − ring)` in complex
   * numbers, so each of the two points takes the share of the move that its part in that sum gives it.
   */
  function pin(grip: Point, to: Point) {
    const dx = badge.x - ring.x
    const dy = badge.y - ring.y
    const missX = to.x - (ring.x + grip.x * dx - grip.y * dy)
    const missY = to.y - (ring.y + grip.x * dy + grip.y * dx)
    const ringX = 1 - grip.x
    const share =
      RING_WEIGHT * (ringX * ringX + grip.y * grip.y) + BADGE_WEIGHT * (grip.x * grip.x + grip.y * grip.y)
    const x = missX / share
    const y = missY / share
    // Times the conjugate of each part: (1 − grip) for the ring, grip for the badge.
    ring.x += RING_WEIGHT * (ringX * x - grip.y * y)
    ring.y += RING_WEIGHT * (ringX * y + grip.y * x)
    badge.x += BADGE_WEIGHT * (grip.x * x + grip.y * y)
    badge.y += BADGE_WEIGHT * (grip.x * y - grip.y * x)
  }

  function substep(h: number, progress: number) {
    points.forEach((point, index) => {
      if (index === 0) return
      const speed = speeds[index]!
      before[index]!.x = point.x
      before[index]!.y = point.y
      speed.y += GRAVITY * h
      point.x += speed.x * h
      point.y += speed.y * h
    })

    for (let index = 0; index < SEGMENTS; index += 1) {
      const a = points[index]!
      const b = points[index + 1]!
      const over = Math.hypot(b.x - a.x, b.y - a.y) - segment
      if (over > 0) pull(index, index + 1, segment, (HOLD + STRETCH * over * SEGMENTS) * h * h)
    }
    pull(SEGMENTS, SEGMENTS + 1, ARM, Infinity)
    if (held) {
      const { grip, from, to } = held
      pin(grip, { x: from.x + (to.x - from.x) * progress, y: from.y + (to.y - from.y) * progress })
      pull(SEGMENTS, SEGMENTS + 1, ARM, Infinity)
    }

    points.forEach((point, index) => {
      if (index === 0) return
      const keep = Math.exp(-(index < SEGMENTS ? STRAP_DRAG : BADGE_DRAG) * h)
      const x = ((point.x - before[index]!.x) / h) * keep
      const y = ((point.y - before[index]!.y) / h) * keep
      const slow = Math.min(1, FASTEST / Math.max(1, Math.hypot(x, y)))
      speeds[index] = { x: x * slow, y: y * slow }
    })

    const lead = clamp(speeds[SEGMENTS + 1]!.x * YAW_PER_SPEED, -WIDEST_YAW, WIDEST_YAW)
    turnSpeed += (TURN_SPRING * (side + lead - lanyard.turn) - TURN_DRAG * turnSpeed) * h
    lanyard.turn += turnSpeed * h
  }

  const lanyard: Lanyard = {
    strap: points.slice(0, SEGMENTS + 1),
    lean: 0,
    turn: 0,

    step(seconds) {
      // Browsers round their clocks, so two frames can share a time. Nothing moves in none.
      if (seconds <= 0) return true
      const time = Math.min(seconds, LONGEST_STEP)
      const count = Math.max(1, Math.round(time / SUBSTEP))
      for (let index = 1; index <= count; index += 1) substep(time / count, index / count)
      if (held) held.from = held.to
      lanyard.lean = Math.atan2(ring.x - badge.x, badge.y - ring.y)

      const speed = Math.max(...speeds.map(({ x, y }) => Math.hypot(x, y)))
      const still = speed < CALM_SPEED && Math.abs(turnSpeed) < CALM_TURN && Math.abs(side - lanyard.turn) < CALM_TURN
      calm = still && !held ? calm + time : 0
      return calm < CALM_SECONDS
    },

    grab(at) {
      const dx = badge.x - ring.x
      const dy = badge.y - ring.y
      const size = dx * dx + dy * dy
      const x = at.x - ring.x
      const y = at.y - ring.y
      held = { grip: { x: (x * dx + y * dy) / size, y: (y * dx - x * dy) / size }, from: at, to: at }
      calm = 0
    },
    drag(to) {
      if (held) held.to = to
    },
    release() {
      held = undefined
      calm = 0
    },
    nudge(speed) {
      speeds[SEGMENTS + 1]!.x += speed
      calm = 0
    },
    show(next, { still = false, direction = 1 } = {}) {
      // Back round the way it came, so the strap never winds up.
      const spin = side === 0 ? direction : -Math.sign(side)
      side = next === 'front' ? 0 : Math.PI * direction
      calm = 0
      if (still) {
        lanyard.turn = side
        turnSpeed = 0
        return
      }
      turnSpeed += FLIP_SPIN * spin
    },
  }
  return lanyard
}

/** A smooth line through the strap's points, as a path: it bends between them, not at them. */
export function strapPath(strap: readonly Point[]): string {
  const at = ({ x, y }: Point) => `${x.toFixed(2)} ${y.toFixed(2)}`
  const between = strap.slice(1, -2).map((point, index) => {
    const next = strap[index + 2]!
    return `Q${at(point)} ${at({ x: (point.x + next.x) / 2, y: (point.y + next.y) / 2 })}`
  })
  return `M${at(strap[0]!)}${between.join('')}Q${at(strap[strap.length - 2]!)} ${at(strap[strap.length - 1]!)}`
}

/** The spot `distance` up the strap from the ring, and the strap's direction there in degrees: 0 runs straight down. */
export function alongStrap(strap: readonly Point[], distance: number): Point & { angle: number } {
  let left = distance
  for (let index = strap.length - 1; index > 0; index -= 1) {
    const low = strap[index]!
    const high = strap[index - 1]!
    const length = Math.hypot(high.x - low.x, high.y - low.y)
    // Past the top it carries on straight.
    if (left <= length || index === 1) {
      const share = length === 0 ? 0 : left / length
      return {
        x: low.x + (high.x - low.x) * share,
        y: low.y + (high.y - low.y) * share,
        angle: (Math.atan2(high.x - low.x, low.y - high.y) * 180) / Math.PI,
      }
    }
    left -= length
  }
  return { ...strap[0]!, angle: 0 }
}
