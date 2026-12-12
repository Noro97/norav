import { describe, expect, it } from 'vitest'
import { clockParts, describeGap, formatGap, gapMinutes, utcOffsetMinutes } from '../local-time'

describe('utcOffsetMinutes', () => {
  it('reads the offset facts.md gives, in minutes east of UTC', () => {
    expect(utcOffsetMinutes('UTC+4')).toBe(240)
    expect(utcOffsetMinutes('UTC−3:30')).toBe(-210)
    expect(utcOffsetMinutes('UTC-03:30')).toBe(-210)
    expect(utcOffsetMinutes('UTC+5:45')).toBe(345)
    expect(utcOffsetMinutes('UTC')).toBe(0)
  })

  it("reads nothing it can't be sure of, so the line stays the copy's", () => {
    expect(utcOffsetMinutes('Yerevan')).toBeUndefined()
    expect(utcOffsetMinutes('UTC+4 (no DST)')).toBeUndefined()
    expect(utcOffsetMinutes('UTC+15')).toBeUndefined()
    expect(utcOffsetMinutes('')).toBeUndefined()
  })
})

describe('gapMinutes', () => {
  it("is how far the owner's clock runs ahead of the reader's", () => {
    expect(gapMinutes(240, 60)).toBe(180)
    expect(gapMinutes(240, -300)).toBe(540)
    expect(gapMinutes(240, 330)).toBe(-90)
    expect(gapMinutes(240, 240)).toBe(0)
  })
})

describe('formatGap', () => {
  it('says the hours, and the minutes when there are any', () => {
    expect(formatGap(180, 'en')).toBe('3 hours')
    expect(formatGap(60, 'en')).toBe('1 hour')
    expect(formatGap(-90, 'en')).toBe('1 hour 30 minutes')
    expect(formatGap(45, 'en')).toBe('45 minutes')
  })

  it('declines Russian hours as a number asks', () => {
    expect(formatGap(60, 'ru')).toBe('1 час')
    expect(formatGap(180, 'ru')).toBe('3 часа')
    expect(formatGap(540, 'ru')).toBe('9 часов')
    expect(formatGap(-90, 'ru')).toBe('1 час 30 минут')
  })
})

describe('clockParts', () => {
  const at = new Date('2026-12-12T10:07:00Z')

  it("shows the owner's clock in the page's language, with the minute apart", () => {
    const en = clockParts(at, 240, 'en')
    expect(en.map((part) => part.value).join('')).toBe('2:07 PM')
    expect(en.find((part) => part.type === 'minute')?.value).toBe('07')
    expect(clockParts(at, 240, 'ru').map((part) => part.value).join('')).toBe('14:07')
  })

  it('crosses midnight with the offset', () => {
    expect(clockParts(new Date('2026-12-12T22:30:00Z'), 240, 'ru').map((part) => part.value).join('')).toBe('2:30')
  })
})

describe('describeGap', () => {
  const phrases = { ahead: '{gap} ahead of you', behind: '{gap} behind you', same: 'the same as yours' }

  it("puts the gap into the copy's words for ahead, behind and the same", () => {
    expect(describeGap(180, 'en', phrases)).toBe('3 hours ahead of you')
    expect(describeGap(-90, 'en', phrases)).toBe('1 hour 30 minutes behind you')
    expect(describeGap(0, 'en', phrases)).toBe('the same as yours')
  })

  it('declines the gap in Russian', () => {
    expect(describeGap(120, 'ru', { ahead: 'на {gap} позже, чем у вас', behind: '', same: '' })).toBe('на 2 часа позже, чем у вас')
  })
})
