import { describe, expect, it } from 'vitest'
import { canDrawHeavy, canRunHeavy, type HeavyView } from '../canRunHeavy'

/** A capable machine, with `change` applied: a phone on 4G with 8 GB and 8 cores, no preferences set. */
function view(change: {
  reducedMotion?: boolean
  connection?: HeavyView['navigator']['connection']
  deviceMemory?: number
  hardwareConcurrency?: number
  webgl2?: boolean
} = {}): HeavyView {
  return {
    matchMedia: (query) => ({ matches: query === '(prefers-reduced-motion: reduce)' && change.reducedMotion === true }),
    navigator: {
      connection: 'connection' in change ? change.connection : { saveData: false, effectiveType: '4g' },
      deviceMemory: 'deviceMemory' in change ? change.deviceMemory : 8,
      hardwareConcurrency: 'hardwareConcurrency' in change ? change.hardwareConcurrency : 8,
    },
    WebGL2RenderingContext: change.webgl2 === false ? undefined : function WebGL2RenderingContext() {},
  }
}

describe('canRunHeavy', () => {
  it('says yes on a capable machine', () => {
    expect(canRunHeavy(view())).toBe(true)
  })

  it('says no under reduced motion', () => {
    expect(canRunHeavy(view({ reducedMotion: true }))).toBe(false)
  })

  it('says no when the reader asked to save data', () => {
    expect(canRunHeavy(view({ connection: { saveData: true, effectiveType: '4g' } }))).toBe(false)
  })

  it.each(['2g', 'slow-2g'])('says no on a %s connection', (effectiveType) => {
    expect(canRunHeavy(view({ connection: { effectiveType } }))).toBe(false)
  })

  it('says yes on 3g', () => {
    expect(canRunHeavy(view({ connection: { effectiveType: '3g' } }))).toBe(true)
  })

  it('says no below 4 GB of memory or 4 cores, and yes at 4', () => {
    expect(canRunHeavy(view({ deviceMemory: 2 }))).toBe(false)
    expect(canRunHeavy(view({ hardwareConcurrency: 2 }))).toBe(false)
    expect(canRunHeavy(view({ deviceMemory: 4, hardwareConcurrency: 4 }))).toBe(true)
  })

  it('says no without WebGL2', () => {
    expect(canRunHeavy(view({ webgl2: false }))).toBe(false)
  })

  // Safari and Firefox report no connection and no memory. Unknown is not slow.
  it('says yes when the browser keeps the connection and memory to itself', () => {
    expect(canRunHeavy(view({ connection: undefined, deviceMemory: undefined }))).toBe(true)
  })
})

describe('canDrawHeavy', () => {
  it('lets a capable machine draw one frame under reduced motion', () => {
    expect(canDrawHeavy(view({ reducedMotion: true }))).toBe(true)
  })

  it('says no to a machine too slow for the moving form', () => {
    expect(canDrawHeavy(view({ deviceMemory: 2 }))).toBe(false)
    expect(canDrawHeavy(view({ webgl2: false }))).toBe(false)
  })
})
