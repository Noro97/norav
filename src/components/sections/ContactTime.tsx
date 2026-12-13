import type { Locale } from '@norav/content-schema'
import { clockParts, describeGap, gapMinutes, utcOffsetMinutes, type GapPhrases } from '@/content/local-time'
import { useMinute } from '@/hooks/useMinute'

interface ContactTimeProps {
  /** "Time in Yerevan", from the copy. */
  label: string
  /** The copy's comparisons. Without them the line is the label and the clock. */
  phrases: GapPhrases | undefined
  /** The profile's time zone, "UTC+4". */
  zone: string
  locale: Locale
}

/**
 * "Your time and mine": the time where the owner is, and how far it runs ahead
 * of the reader's, so whether the working days overlap needs no arithmetic.
 *
 * The prerendered line is the label and the zone, both from the copy. The clock
 * fills in once hydration is done, inside a box already two lines tall: the label
 * and the clock in mono, as comp B sets them, and the comparison on a line of its
 * own in the text face. Measured with a reader 7½ hours behind, the Russian
 * comparison outgrows one line in mono below 375 px, and the whole line outgrows
 * a half-width column at 1024–1280 px.
 * No live region, since a clock that speaks every minute is noise.
 */
export function ContactTime({ label, phrases, zone, locale }: ContactTimeProps) {
  const minute = useMinute()
  const offset = utcOffsetMinutes(zone)
  const clock = minute === undefined || offset === undefined ? undefined : { now: new Date(minute * 60_000), offset }

  return (
    <p className={`font-mono text-body-small tabular-nums ${phrases ? 'min-h-[2lh]' : ''}`}>
      {label} <Separator /> {clock ? <Clock {...clock} locale={locale} /> : zone}
      {clock && phrases && (
        <>
          {' '}
          <span className="block font-sans">
            {describeGap(gapMinutes(clock.offset, -clock.now.getTimezoneOffset()), locale, phrases)}
          </span>
        </>
      )}
    </p>
  )
}

/** A dot between the parts. The spaces around it are outside, so a screen reader still hears them. */
function Separator() {
  return (
    <span aria-hidden="true" className="px-1">
      ·
    </span>
  )
}

/** The owner's clock in the page's language, set bolder than the words round it, as comp B does. */
function Clock({ now, offset, locale }: { now: Date; offset: number; locale: Locale }) {
  const there = new Date(now.getTime() + offset * 60_000)
  const dateTime = `${pad(there.getUTCHours())}:${pad(there.getUTCMinutes())}`
  return (
    <time dateTime={dateTime} className="font-semibold">
      {clockParts(now, offset, locale)
        .map((part) => part.value)
        .join('')}
    </time>
  )
}

const pad = (value: number) => String(value).padStart(2, '0')
