import { describe, expect, it } from 'vitest'
import { count, fileSize, timeAgo } from '../format'

const NOW = new Date('2026-12-14T12:00:00Z')

describe('timeAgo', () => {
  it('says "just now" inside a minute, either side', () => {
    expect(timeAgo('2026-12-14T11:59:30Z', NOW)).toBe('just now')
    expect(timeAgo('2026-12-14T12:00:20Z', NOW)).toBe('just now')
  })

  it('picks the largest unit that fits', () => {
    expect(timeAgo('2026-12-14T11:15:00Z', NOW)).toBe('45 min. ago')
    expect(timeAgo('2026-12-14T09:00:00Z', NOW)).toBe('3 hr. ago')
    expect(timeAgo('2026-12-13T12:00:00Z', NOW)).toBe('yesterday')
    expect(timeAgo('2026-11-14T12:00:00Z', NOW)).toBe('last mo.')
  })

  it('reads a scheduled date as one still to come', () => {
    expect(timeAgo('2026-12-16T12:00:00Z', NOW)).toBe('in 2 days')
  })

  it('writes nothing for a date it cannot read', () => {
    expect(timeAgo('not a date', NOW)).toBe('')
  })
})

describe('fileSize', () => {
  it('rounds to the unit a person would say', () => {
    expect(fileSize(512)).toBe('512 B')
    expect(fileSize('319488')).toBe('312 KB')
    expect(fileSize(4.2 * 1024 * 1024)).toBe('4.2 MB')
  })

  it('writes nothing for a size that is missing', () => {
    expect(fileSize(null)).toBe('')
    expect(fileSize('0')).toBe('')
  })
})

describe('count', () => {
  it('agrees with its number', () => {
    expect(count(1, 'section')).toBe('1 section')
    expect(count(3, 'section')).toBe('3 sections')
    expect(count(2, 'entry', 'entries')).toBe('2 entries')
  })
})
