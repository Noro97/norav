import { describe, expect, it } from 'vitest'
import { createGaze, REST, robotPose, type Aim } from '../hero/gaze'

const FRAME = 1 / 60
/** `random` held at the middle, so a glance and a blink come when the test says. */
const gazing = () => createGaze(() => 0.5)
const after = (seconds: number, aim: Aim | null, isPleased = false) => {
  const it = gazing()
  for (let time = 0; time < seconds; time += FRAME) it.advance(FRAME, aim, isPleased)
  return it.gaze
}

describe("the robot's gaze", () => {
  it('starts as the still picture has it, and stays there until something moves', () => {
    expect(gazing().gaze).toEqual(REST)
    const { yaw, pitch, blink } = after(1, null)
    expect(yaw).toBeCloseTo(REST.yaw)
    expect(pitch).toBeCloseTo(REST.pitch)
    expect(blink).toBe(0)
  })

  it('follows a point to either side, up and down', () => {
    expect(after(1.5, { x: 0.6, y: 0 }).yaw).toBeGreaterThan(0.3)
    expect(after(1.5, { x: -0.8, y: 0 }).yaw).toBeLessThan(-0.4)
    expect(after(1.5, { x: 0, y: 0.5 }).pitch).toBeGreaterThan(0.2)
    expect(after(1.5, { x: 0, y: -0.5 }).pitch).toBeLessThan(-0.2)
  })

  it('never turns further than a neck would, however far the point', () => {
    const { yaw, pitch, eyeX, eyeY } = after(3, { x: -40, y: 40 })
    expect(Math.abs(yaw)).toBeLessThanOrEqual(0.62)
    expect(Math.abs(pitch)).toBeLessThanOrEqual(0.3)
    expect(Math.abs(eyeX)).toBeLessThanOrEqual(0.05)
    expect(Math.abs(eyeY)).toBeLessThanOrEqual(0.036)
  })

  it('moves the eyes before the head', () => {
    const aim = { x: 0.8, y: 0 }
    const now = after(0.1, aim)
    const end = after(3, aim)
    const share = (from: number, at: number, to: number) => (at - from) / (to - from)
    expect(share(REST.eyeX, now.eyeX, end.eyeX)).toBeGreaterThan(share(REST.yaw, now.yaw, end.yaw))
  })

  it('moves as far in a second at 30 frames as at 120', () => {
    const run = (rate: number) => {
      const it = gazing()
      for (let frame = 0; frame < rate; frame++) it.advance(1 / rate, { x: 0.5, y: 0.2 }, false)
      return it.gaze
    }
    expect(run(30).yaw).toBeCloseTo(run(120).yaw, 2)
  })

  it('looks about by itself, and blinks', () => {
    const it = gazing()
    const yaws = new Set<number>()
    let blinked = 0
    for (let time = 0; time < 12; time += FRAME) {
      const { yaw, blink } = it.advance(FRAME, null, false)
      yaws.add(Math.round(yaw * 10))
      blinked = Math.max(blinked, blink)
    }
    expect(yaws.size).toBeGreaterThan(3)
    expect(blinked).toBeGreaterThan(0.9)
  })

  it('smiles while it is pleased, and stops', () => {
    const it = gazing()
    for (let frame = 0; frame < 60; frame++) it.advance(FRAME, { x: 0, y: 0 }, true)
    expect(it.gaze.smile).toBeGreaterThan(0.95)
    for (let frame = 0; frame < 60; frame++) it.advance(FRAME, { x: 0, y: 0 }, false)
    expect(it.gaze.smile).toBeLessThan(0.05)
  })

  it('gives the shader the pose, with the body turned less than the head', () => {
    const { u_pose: pose } = robotPose({ ...REST, yaw: 0.5 }, 0.01)
    expect(pose).toEqual([0.5, REST.pitch, 0.2, 0.01])
  })
})
