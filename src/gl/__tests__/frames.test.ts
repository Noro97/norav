import { describe, expect, it } from 'vitest'
import { MEDIAN_LIMIT_MS, REST_FRAMES, SAMPLE_FRAMES, WARM_UP_FRAMES, createFrameMeter, type Verdict } from '../frames'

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
const rest = WARM_UP_FRAMES + REST_FRAMES

describe('the frame meter', () => {
  it('holds at 60 Hz and at 120 Hz', () => {
    expect(run(frames(enough, 16.7))).toBe('holds')
    expect(run(frames(enough, 8.3))).toBe('holds')
  })

  it('drops where the drawing is what slows the page: a steady 30, and more once it rests', () => {
    expect(run([...frames(enough, 33.3), ...frames(rest, 16.7)])).toBe('drops')
    expect(run([...frames(enough, 24), ...frames(rest, 8.3)])).toBe('drops')
  })

  it('holds where the browser keeps every page to 30, drawing or not', () => {
    expect(run([...frames(enough, 33.4), ...frames(rest, 33.3)])).toBe('holds')
  })

  it('tells the two apart at 48 a second as well, through a little jitter', () => {
    const jitter = (count: number) => Array.from({ length: count }, (_, index) => 20.8 + (index % 3) - 1)
    expect(run([...jitter(enough), ...jitter(rest)])).toBe('holds')
    expect(run([...jitter(enough), ...frames(rest, 16.7)])).toBe('drops')
  })

  it('drops at once at a stutter among quick frames, on a 75 Hz screen and on a 144 Hz one', () => {
    const stutter = (gap: number, hitch: number) => Array.from({ length: enough }, (_, index) => (index % 6 === 5 ? hitch : gap))
    expect(run(stutter(13.3, 40))).toBe('drops')
    expect(run(stutter(6.9, 34.7))).toBe('drops')
  })

  it('drops at once when the frames are uneven, or slower than 30', () => {
    const uneven = Array.from({ length: enough }, (_, index) => (index % 2 ? 50 : 16.7))
    expect(run(uneven)).toBe('drops')
    expect(run(frames(enough, 50))).toBe('drops')
  })

  it('rests only to compare, and starts the rest again after a pause', () => {
    const meter = createFrameMeter()
    run(frames(enough - 1, 33.3), meter)
    expect(meter.isResting).toBe(false)
    meter.tick(1000 + enough * 33.3)
    expect(meter.isResting).toBe(true)
    run(frames(rest - 2, 33.3), meter, 1000 + (enough + 1) * 33.3)
    meter.interrupt()
    expect(run(frames(rest - 1, 33.3), meter, 60_000)).toBe('measuring')
    expect(meter.isResting).toBe(true)
    expect(meter.tick(60_000 + rest * 33.3)).toBe('holds')
    expect(meter.isResting).toBe(false)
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
    expect(run(frames(enough, 60), meter)).toBe('drops')
    expect(meter.tick(1e6)).toBe('drops')
  })

  it('sets the budget at 50 frames a second', () => {
    expect(MEDIAN_LIMIT_MS).toBe(20)
  })
})
