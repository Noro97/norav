/*
 * The contacts of React Bits' Radar (reactbits.dev, (c) 2026 David Haz, LICENSE.md): they drift across
 * the scope, and the sweep records an echo of each as it passes over it.
 */
import { SWEEP_START } from './scope'

const TAU = Math.PI * 2
const TARGETS = 6
/** The echoes kept of each contact: the fresh one, and where it was on the passes before. */
const HISTORY = 4
/** One turn of the sweep, in seconds. */
export const PERIOD = 6
const SEED = 7919

export interface Echo {
  x: number
  y: number
  time: number
}

interface Marked {
  x: number
  y: number
  echoes: Echo[]
}

interface Contact extends Marked {
  heading: number
  velocity: number
  turn: number
}

export interface Traffic {
  contacts: Contact[]
  /** The pointer, which the sweep picks up like any contact. */
  cursor: Marked & { isInside: boolean }
  time: number
  sweep: number
  cycle: number
}

function seeded(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A contact somewhere on the scope, or, with `isArriving`, at its edge and headed in. */
function spawn(random: () => number, isArriving: boolean) {
  const angle = random() * TAU
  const radius = isArriving ? 0.94 : 0.2 + random() * 0.68
  const heading = isArriving ? angle + Math.PI + (random() - 0.5) * 1.6 : random() * TAU
  return {
    x: Math.sin(angle) * radius,
    y: Math.cos(angle) * radius,
    heading,
    velocity: 0.012 + random() * 0.03,
    turn: (random() - 0.5) * 0.18,
  }
}

/** The traffic over the scope, and `advance(seconds)`, which moves it and the sweep on in place, frame by frame. */
export function createTraffic(): Traffic & { advance(seconds: number): void } {
  const random = seeded(SEED)
  const traffic: Traffic = {
    contacts: Array.from({ length: TARGETS }, () => ({ ...spawn(random, false), echoes: [] })),
    cursor: { x: 0, y: 0, isInside: false, echoes: [] },
    time: 0,
    sweep: SWEEP_START,
    cycle: 0,
  }

  const record = (mark: Marked) => {
    mark.echoes = [{ x: mark.x, y: mark.y, time: traffic.time }, ...mark.echoes].slice(0, HISTORY)
  }

  return Object.assign(traffic, {
    advance(seconds: number) {
      traffic.time += seconds
      const delta = (seconds / PERIOD) * TAU
      const isPassed = ({ x, y }: Marked) => {
        const gap = (((Math.atan2(x, y) - traffic.sweep) % TAU) + TAU) % TAU
        return gap > 0 && gap <= delta
      }
      for (const contact of traffic.contacts) {
        contact.heading += contact.turn * seconds
        contact.x += Math.sin(contact.heading) * contact.velocity * seconds
        contact.y += Math.cos(contact.heading) * contact.velocity * seconds
        if (Math.hypot(contact.x, contact.y) > 0.96) Object.assign(contact, spawn(random, true))
        if (isPassed(contact)) record(contact)
      }
      if (traffic.cursor.isInside && isPassed(traffic.cursor)) record(traffic.cursor)
      traffic.sweep += delta
      if (traffic.sweep >= TAU) {
        traffic.sweep -= TAU
        traffic.cycle += 1
      }
    },
  })
}

/** How long an echo lasts: a little over a turn, so the last one fades as the next comes. */
const PERSIST = PERIOD * 1.1
const PING_SECONDS = 1.4
const STRIDE = 8
/** A cursor and six contacts, each with its echoes and one spreading ring. */
export const MAX_SPRITES = (TARGETS + 1) * (HISTORY + 1)

/** Writes the sprites to draw now into `out`, eight numbers each, and says how many. `unit` is a pixel, in radii. */
export function writeSprites(traffic: Traffic, unit: number, out: Float32Array): number {
  let count = 0
  const push = (echo: Echo, radius: number, kind: number, intensity: number, core: number, angle: number) => {
    out.set([echo.x, echo.y, radius, kind, intensity, core, 0, angle], count * STRIDE)
    count += 1
  }
  const emit = ({ echoes }: Marked, strength: number) =>
    echoes.forEach((echo, index) => {
      const age = traffic.time - echo.time
      const isFresh = index === 0
      const fade = Math.exp(-age / PERSIST) * (isFresh ? 1 : 0.8)
      if (fade < 0.01) return
      push(echo, unit * (isFresh ? 3.4 : 2.4), 0, fade * strength * 2.2, isFresh ? 1 : 0.3, -Math.atan2(echo.x, echo.y))
      if (!isFresh || age >= PING_SECONDS) return
      const left = 1 - age / PING_SECONDS
      push(echo, unit * (4 + 26 * (1 - left ** 3)), 1, left * left * strength * 1.4, 0, 0)
    })
  traffic.contacts.forEach((contact) => emit(contact, 1))
  emit(traffic.cursor, 1.3)
  return count
}
