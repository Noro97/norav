import { describe, expect, it } from 'vitest'
import { Vector3 } from 'three'
import { configureSimulation, createSimulation, JOINTS, PHYSICS, placeHanging, stepSimulation, type Simulation } from '../lanyard/simulation'

const FRAME = 1 / 60
const STILL_AIR = { ...PHYSICS, breeze: 0 }

function hanging(length = 1.2): Simulation {
  const sim = createSimulation()
  sim.anchor.set(0, 2, 0)
  configureSimulation(sim, length)
  placeHanging(sim, false)
  return sim
}
const play = (sim: Simulation, seconds: number, physics = STILL_AIR) => {
  for (let time = 0; time < seconds; time += FRAME) stepSimulation(sim, FRAME, physics, time)
}

describe('the lanyard', () => {
  it('hangs still where it was placed, and knows it', () => {
    const sim = hanging()
    const start = sim.body.position.clone()
    play(sim, 4)
    expect(sim.body.position.distanceTo(start)).toBeLessThan(0.06)
    expect(sim.calm).toBeGreaterThan(1.2)
  })

  it('drops from the side and swings into its place', () => {
    const sim = hanging()
    const rest = sim.body.position.clone()
    placeHanging(sim, true)
    expect(sim.body.position.x).toBeGreaterThan(1)
    play(sim, 12)
    expect(sim.body.position.distanceTo(rest)).toBeLessThan(0.06)
  })

  it('follows the pointer past its strap, then springs back and stays finite', () => {
    const sim = hanging()
    const rest = sim.body.position.clone()
    sim.grab = { local: new Vector3(), rotation: sim.body.quaternion.clone(), reach: 8, from: rest.clone(), target: new Vector3(-4, -2, 0) }
    play(sim, 1)
    expect(sim.body.position.distanceTo(new Vector3(-4, -2, 0))).toBeLessThan(0.1)
    sim.grab = null
    play(sim, 12)
    expect(Number.isFinite(sim.body.quaternion.w)).toBe(true)
    expect(sim.body.position.distanceTo(rest)).toBeLessThan(0.06)
    expect(sim.nodes[JOINTS]!.distanceTo(sim.anchor)).toBeCloseTo(1.25, 1)
  })

  it('turns to its back when asked, and round again', () => {
    const sim = hanging()
    sim.turn = Math.PI
    play(sim, 6)
    expect(sim.twist).toBeCloseTo(Math.PI, 1)
    sim.turn = 0
    play(sim, 6)
    expect(sim.twist).toBeCloseTo(0, 1)
  })
})
