import { describe, expect, it } from 'vitest'
import { PANEL_DEFAULT, PANEL_MIN, parseSettings } from '../preview-settings'

describe('parseSettings', () => {
  it('reads back what was kept', () => {
    expect(parseSettings('{"open":true,"width":640,"device":"phone"}')).toEqual({ open: true, width: 640, device: 'phone' })
  })

  it('falls back part by part on an old or hand-edited value', () => {
    expect(parseSettings('{"open":"yes","width":12,"device":"watch"}')).toEqual({ open: false, width: PANEL_MIN, device: 'desktop' })
    expect(parseSettings('not json')).toEqual({ open: false, width: PANEL_DEFAULT, device: 'desktop' })
    expect(parseSettings(null)).toEqual({ open: false, width: PANEL_DEFAULT, device: 'desktop' })
  })
})
