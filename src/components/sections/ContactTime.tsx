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
 * fills in once hydration is done, inside a box already the size of the whole
 * line: two lines below 640 px, where the comparison takes a line of its own.
 * No live region, since a clock that speaks every minute is noise.
 */
export function ContactTime({ label, phrases, zone, locale }: ContactTimeProps) {
  const minute = useMinute()
  const offset = utcOffsetMinutes(zone)
  const clock = minute === undefined || offset === undefined ? undefined : { now: new Date(minute * 60_000), offset }

  return (
    <p className={`mt-3 text-body-small tabular-nums text-tertiary-ink/70 ${phrases ? 'min-h-[2lh] sm:min-h-[1lh]' : ''}`}>
      {label} <Separator /> {clock ? <Clock {...clock} locale={locale} /> : zone}
      {clock && phrases && (
        <>
          {' '}
          <Separator className="hidden sm:inline" />{' '}
          <span className="block sm:inline">
            {describeGap(gapMinutes(clock.offset, -clock.now.getTimezoneOffset()), locale, phrases)}
          </span>
        </>
      )}
    </p>
  )
}

/** A dot between the parts. The spaces around it are outside, so a screen reader still hears them. */
function Separator({ className = '' }: { className?: string }) {
  return (
    <span aria-hidden="true" className={`px-1 text-tertiary-ink/40 ${className}`}>
      ·
    </span>
  )
}

/** The owner's clock in the page's language, its minute in rust. */
function Clock({ now, offset, locale }: { now: Date; offset: number; locale: Locale }) {
  const there = new Date(now.getTime() + offset * 60_000)
  const dateTime = `${pad(there.getUTCHours())}:${pad(there.getUTCMinutes())}`
  return (
    <time dateTime={dateTime} className="text-tertiary-ink">
      {clockParts(now, offset, locale).map((part, index) =>
        part.type === 'minute' ? (
          <span key={index} data-minute="" className="text-secondary-400">
            {part.value}
          </span>
        ) : (
          part.value
        ),
      )}
    </time>
  )
}

const pad = (value: number) => String(value).padStart(2, '0')
