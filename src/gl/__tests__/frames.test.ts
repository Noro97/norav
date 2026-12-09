import { describe, expect, it } from 'vitest'
import { MEDIAN_LIMIT_MS, SAMPLE_FRAMES, WARM_UP_FRAMES, createFrameMeter, type Verdict } from '../frames'

/** Feeds the meter frames `gaps` apart, from a first frame at `from` ms, and returns its last answer. */
function run(gaps: readonly number[], meter = createFrameMeter(), from = 1000): Verdict {
  let now = from
  let verdict = meter.tick(now)
  for (const gap of gaps) {
    now += gap
    verdict = meter.tick(now)
  }
  return verdict
}

const frames = (count: number, gap: number) => Array.from({ length: count }, () => gap)
const enough = WARM_UP_FRAMES + SAMPLE_FRAMES

describe('the frame meter', () => {
  it('holds at 60 Hz and at 120 Hz', () => {
    expect(run(frames(enough, 16.7))).toBe('holds')
    expect(run(frames(enough, 8.3))).toBe('holds')
  })

  it('drops at a steady 25 ms, and at 24 ms on a 120 Hz screen', () => {
    expect(run(frames(enough, 25))).toBe('drops')
    expect(run(frames(enough, 24))).toBe('drops')
  })

  it('drops when one frame in ten misses by a whole frame', () => {
    const gaps = Array.from({ length: enough }, (_, index) => (index % 10 === 9 ? 50 : 16.7))
    expect(run(gaps)).toBe('drops')
  })

  it('holds through a single long hitch', () => {
    const gaps = frames(enough, 16.7).map((gap, index) => (index === WARM_UP_FRAMES + 10 ? 300 : gap))
    expect(run(gaps)).toBe('holds')
  })

  it('says nothing until it has a full sample, and ignores the warm-up frames', () => {
    expect(run(frames(enough - 1, 16.7))).toBe('measuring')
    const slowStart = [...frames(WARM_UP_FRAMES, 200), ...frames(SAMPLE_FRAMES, 16.7)]
    expect(run(slowStart)).toBe('holds')
  })

  it('drops the part-sample when interrupted, and warms up again after', () => {
    const meter = createFrameMeter()
    run(frames(enough - 2, 30), meter)
    meter.interrupt()
    // A hidden tab: the next frame comes a minute later, and must not count.
    expect(run(frames(enough - 1, 16.7), meter, 60_000)).toBe('measuring')
    expect(meter.tick(60_000 + enough * 16.7)).toBe('holds')
  })

  it('keeps its verdict once given', () => {
    const meter = createFrameMeter()
    expect(run(frames(enough, 30), meter)).toBe('drops')
    expect(meter.tick(1e6)).toBe('drops')
  })

  it('sets the budget at 50 frames a second', () => {
    expect(MEDIAN_LIMIT_MS).toBe(20)
  })
})
