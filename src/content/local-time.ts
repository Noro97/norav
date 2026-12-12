import type { Locale } from '@norav/content-schema'

/**
 * The owner's time against the reader's, from `Intl` alone.
 *
 * The owner's zone is the profile's `timezone`, "UTC+4" from facts.md: a fixed
 * offset, which is exact for Armenia, where clocks don't change. The reader's
 * is their device's offset at that moment, summer time included.
 */

const OFFSET = /^UTC(?:([+\-−])(\d{1,2})(?::?(\d{2}))?)?$/

/** Minutes east of UTC that a zone like "UTC+4" or "UTC−3:30" names, or undefined if it names something else. */
export function utcOffsetMinutes(zone: string): number | undefined {
  const match = OFFSET.exec(zone.trim())
  if (!match) return undefined
  const [, sign, hours = '0', minutes = '0'] = match
  if (Number(hours) > 14 || Number(minutes) > 59) return undefined
  const total = Number(hours) * 60 + Number(minutes)
  return sign === '+' || !sign ? total : -total
}

/** How far the owner's clock runs ahead of the reader's, in minutes; negative is behind. */
export function gapMinutes(ownerOffset: number, readerOffset: number): number {
  return ownerOffset - readerOffset
}

/** A gap as the page's language says it: "3 hours", "1 час 30 минут". */
export function formatGap(minutes: number, locale: Locale): string {
  const total = Math.abs(minutes)
  const unit = (value: number, name: 'hour' | 'minute') =>
    new Intl.NumberFormat(locale, { style: 'unit', unit: name, unitDisplay: 'long' }).format(value)
  const hours = Math.floor(total / 60)
  const rest = total % 60
  return [hours > 0 && unit(hours, 'hour'), rest > 0 && unit(rest, 'minute')].filter(Boolean).join(' ')
}

/** The owner's clock in the page's language, in parts, so the minute can be drawn apart. */
export function clockParts(now: Date, ownerOffset: number, locale: Locale): Intl.DateTimeFormatPart[] {
  const there = new Date(now.getTime() + ownerOffset * 60_000)
  return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).formatToParts(there)
}

/** The copy's three ways to compare the clocks; `{gap}` stands for the difference. */
export interface GapPhrases {
  ahead: string
  behind: string
  same: string
}

/** How the owner's clock stands against the reader's, in the copy's words: "3 hours ahead of you". */
export function describeGap(minutes: number, locale: Locale, phrases: GapPhrases): string {
  if (minutes === 0) return phrases.same
  return (minutes > 0 ? phrases.ahead : phrases.behind).replace('{gap}', formatGap(minutes, locale))
}
