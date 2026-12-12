import { describe, expect, it, vi } from 'vitest'
import { motion } from '@norav/design-tokens'
import { POWER_ON, powerOn } from '../terminal-power-on'

function screen() {
  const animate = vi.fn()
  return { element: { animate } as unknown as HTMLElement, animate }
}

describe('the terminal powering on', () => {
  it('takes 200 ms: two instant steps, a line that widens, then opens', () => {
    const { element, animate } = screen()
    powerOn(element, 'full')
    expect(animate).toHaveBeenCalledTimes(1)
    const [frames, timing] = animate.mock.calls[0]!
    expect(timing.duration).toBe(motion.duration.instant * 2)
    expect(timing.duration).toBe(200)
    expect(frames).toBe(POWER_ON)
  })

  it('moves only transform and opacity, and ends at rest', () => {
    const keys = new Set(POWER_ON.flatMap((frame) => Object.keys(frame)))
    expect([...keys].filter((key) => !['transform', 'opacity', 'offset', 'easing'].includes(key))).toEqual([])
    expect(POWER_ON[0]!.transform).not.toBe('none')
    expect(POWER_ON[POWER_ON.length - 1]).toMatchObject({ transform: 'none', opacity: 1 })
  })

  it('opens as it is where the browser has no Web Animations', () => {
    expect(() => powerOn({} as HTMLElement, 'full')).not.toThrow()
  })

  it('never starts under reduced motion', () => {
    const { element, animate } = screen()
    powerOn(element, 'gentle')
    expect(animate).not.toHaveBeenCalled()
  })
})
