/** Where the robot's head and eyes are. Angles are in radians, the eyes' shift in the shader's units. */
export interface Gaze {
  yaw: number
  pitch: number
  eyeX: number
  eyeY: number
  /** 0 open, 1 shut. */
  blink: number
  /** 0 plain, 1 smiling. */
  smile: number
}

/** A point to look at, from the middle of the face: 1 is the width of the robot's own box, right and down. */
export interface Aim {
  x: number
  y: number
}

/** How it stands in the still picture: turned to the words, looking at the reader. */
export const REST: Gaze = { yaw: -0.34, pitch: 0.04, eyeX: 0.012, eyeY: 0, blink: 0, smile: 0 }

/** The moment the still picture is drawn at: cells open across the grid, the light at the foot of the face. */
export const STILL_TIME = 14

/** How much of the head's turn the body takes. */
const BODY_SHARE = 0.4
const MAX_YAW = 0.62
const MAX_PITCH = 0.3
const EYE_X = 0.05
const EYE_Y = 0.036
/** How fast each part closes on its target, per second. The eyes arrive first and the head follows. */
const HEAD_RATE = 4.2
const EYE_RATE = 13
const SMILE_RATE = 16
const BLINK_SECONDS = 0.17
/** Left alone, it looks at the words, the reader, the ribbon and the words again. */
const GLANCES: readonly Aim[] = [
  { x: -0.75, y: 0.05 },
  { x: -0.35, y: 0 },
  { x: -0.9, y: 0.45 },
  { x: 0.1, y: 0.05 },
  { x: -0.6, y: -0.15 },
]

/** A gaze as the robot's shader reads it, with the body following the head and `breath` lifting it. */
export const robotPose = ({ yaw, pitch, eyeX, eyeY, blink, smile }: Gaze, breath = 0) => ({
  u_pose: [yaw, pitch, yaw * BODY_SHARE, breath],
  u_eyes: [eyeX, eyeY, blink, smile],
})

const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value))
const closer = (from: number, to: number, rate: number, seconds: number) => from + (to - from) * (1 - Math.exp(-rate * seconds))
const lidAt = (age: number) => (age < 0 || age > BLINK_SECONDS ? 0 : Math.sin((age / BLINK_SECONDS) * Math.PI))

export interface Gazing {
  readonly gaze: Gaze
  /** Moves on by `seconds`, towards `aim`, or looking about by itself without one. */
  advance(seconds: number, aim: Aim | null, isPleased: boolean): Gaze
}

/** The robot's attention: it follows a point, glances about without one, and blinks. `random` is 0 to 1. */
export function createGaze(random: () => number = Math.random): Gazing {
  let gaze = REST
  let time = 0
  let blinkAt = 2 + random() * 2
  let glanceAt = 1.6
  let glance = 0
  let isAtRest = true

  return {
    get gaze() {
      return gaze
    },
    advance(seconds, aim, isPleased) {
      time += seconds
      if (time > blinkAt + BLINK_SECONDS) blinkAt = time + 1.8 + random() * 4
      if (aim) isAtRest = false
      else if (time > glanceAt) {
        isAtRest = false
        glance = (glance + 1 + Math.floor(random() * (GLANCES.length - 1))) % GLANCES.length
        glanceAt = time + 1.8 + random() * 2.6
      }
      const point = aim ?? GLANCES[glance]!
      const yaw = isAtRest ? REST.yaw : clamp(point.x * 0.62, MAX_YAW)
      const pitch = isAtRest ? REST.pitch : clamp(point.y * 0.5, MAX_PITCH)
      // The eyes make up what the head hasn't turned yet, and stay a little ahead of it.
      const eyeX = isAtRest ? REST.eyeX : clamp((yaw - gaze.yaw) * 0.14 + point.x * 0.035, EYE_X)
      const eyeY = isAtRest ? REST.eyeY : clamp(-(pitch - gaze.pitch) * 0.14 - point.y * 0.03, EYE_Y)
      gaze = {
        yaw: closer(gaze.yaw, yaw, HEAD_RATE, seconds),
        pitch: closer(gaze.pitch, pitch, HEAD_RATE, seconds),
        eyeX: closer(gaze.eyeX, eyeX, EYE_RATE, seconds),
        eyeY: closer(gaze.eyeY, eyeY, EYE_RATE, seconds),
        blink: lidAt(time - blinkAt),
        smile: closer(gaze.smile, isPleased ? 1 : 0, SMILE_RATE, seconds),
      }
      return gaze
    },
  }
}
