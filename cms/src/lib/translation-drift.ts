import { LOCALES, SOURCE_LOCALE, type Locale } from '@norav/content-schema'
import { isServedIn } from './served-pages'

/** One place where English moved on and a translation stayed where it was. */
export interface DriftPlace {
  path: string
  before: string
  after: string
  /** What the translation still says there. */
  translation: string
}

/** A block, collection entry or search listing with places like that. */
export interface DriftUnit {
  locale: Locale
  /** `block:<id>`, `entry:<collection>:<id>` or `seo:<page slug>`: the same unit in any publication. */
  key: string
  /** `page/block type`, `(collection)/slug` or `page/(search listing)`. */
  where: string
  places: DriftPlace[]
}

/** A piece of content in English and in one translation, as one locale's snapshot holds it. */
interface Unit {
  where: string
  source: unknown
  target: unknown
}

type Fields = Record<string, unknown>

const isRecord = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])

/**
 * Every unit a translation can fall behind in, keyed so the same one is found
 * in another publication: blocks and entries by id, wherever they moved to, and a
 * page's search listing by its slug.
 */
function unitsOf(payload: unknown, locale: Locale): Map<string, Unit> {
  const units = new Map<string, Unit>()
  const locales = isRecord(payload) ? payload.locales : undefined
  const source = isRecord(locales) ? locales[SOURCE_LOCALE] : undefined
  const target = isRecord(locales) ? locales[locale] : undefined
  if (!isRecord(source) || !isRecord(target)) return units

  const targetBlocks = new Map<unknown, unknown>()
  for (const page of list(target.pages)) {
    for (const block of list(isRecord(page) ? page.blocks : undefined)) {
      if (isRecord(block)) targetBlocks.set(block.id, block.content)
    }
  }
  // A page the language doesn't carry, as the Lab's in Russian, has nothing there to fall behind.
  for (const page of list(source.pages)) {
    if (!isRecord(page) || !isServedIn(String(page.slug), locale)) continue
    for (const block of list(page.blocks)) {
      if (!isRecord(block)) continue
      units.set(`block:${String(block.id)}`, {
        where: `${String(page.slug)}/${String(block.type)}`,
        source: block.content,
        target: targetBlocks.get(block.id),
      })
    }
  }

  const sourceCollections = isRecord(source.collections) ? source.collections : {}
  const targetCollections = isRecord(target.collections) ? target.collections : {}
  for (const [name, entries] of Object.entries(sourceCollections)) {
    const targetData = new Map(list(targetCollections[name]).filter(isRecord).map((entry) => [entry.id, entry.data]))
    for (const entry of list(entries)) {
      if (!isRecord(entry)) continue
      units.set(`entry:${name}:${String(entry.id)}`, {
        where: `(${name})/${String(entry.slug)}`,
        source: entry.data,
        target: targetData.get(entry.id),
      })
    }
  }

  // A page's search listing holds every language at once, so English's snapshot has both sides.
  for (const page of list(source.pages)) {
    if (!isRecord(page) || !isRecord(page.seo) || !isServedIn(String(page.slug), locale)) continue
    units.set(`seo:${String(page.slug)}`, {
      where: `${String(page.slug)}/(search listing)`,
      source: page.seo[SOURCE_LOCALE],
      target: page.seo[locale],
    })
  }
  return units
}

/** Every string in a value, with its path: lists by position, as a translation overlays them. */
function strings(value: unknown, path = ''): [string, string][] {
  if (typeof value === 'string') return [[path, value]]
  if (Array.isArray(value)) return value.flatMap((item, index) => strings(item, `${path}[${index}]`))
  if (isRecord(value)) return Object.entries(value).flatMap(([key, item]) => strings(item, path ? `${path}.${key}` : key))
  return []
}

function at(value: unknown, path: string): unknown {
  let current = value
  for (const step of path.match(/[^.[\]]+/g) ?? []) {
    if (Array.isArray(current)) current = current[Number(step)]
    else if (isRecord(current)) current = current[step]
    else return undefined
  }
  return current
}

/**
 * Where English changed between the live publication and the next one while a
 * translation did not. A translated leaf that differs from English had its own
 * wording; if English moved on and it stayed, it now says the old line. A leaf
 * that equals English is English standing in, and follows it by itself, so it
 * never counts: which also means a translation that happened to match the old
 * English word for word, a name say, isn't caught.
 */
export function translationDrift(live: unknown, next: unknown): DriftUnit[] {
  return LOCALES.filter((locale) => locale !== SOURCE_LOCALE).flatMap((locale) => {
    const before = unitsOf(live, locale)
    const after = unitsOf(next, locale)
    const found: DriftUnit[] = []
    for (const [key, unit] of after) {
      const old = before.get(key)
      if (!old) continue
      const places = strings(unit.source).flatMap(([path, english]): DriftPlace[] => {
        const was = at(old.source, path)
        const translation = at(unit.target, path)
        const translationWas = at(old.target, path)
        const behind =
          typeof was === 'string' &&
          typeof translation === 'string' &&
          was !== english &&
          translation === translationWas &&
          translationWas !== was &&
          translation !== english
        return behind ? [{ path, before: was, after: english, translation }] : []
      })
      if (places.length > 0) found.push({ locale, key, where: unit.where, places })
    }
    return found
  })
}

/** One place where English says something other than it did, by the form's dot path (`items.0.title`). */
export interface SourceChange {
  path: string
  /** The field as its editor names it, where the cell knows its form. */
  label?: string
  /** What English said then: empty where the place is new. */
  before: string
  after: string
}

/**
 * What English changed between two of its own documents, at the places in
 * `copy`: the words a translator owns now. A place the older document lacks is
 * new, and counts.
 */
export function sourceChanges(copy: unknown, before: unknown): SourceChange[] {
  return strings(copy).flatMap(([bracketed, after]): SourceChange[] => {
    const earlier = at(before, bracketed)
    // A place the earlier English did not have reads as empty: still empty is no change.
    const was = typeof earlier === 'string' ? earlier : ''
    if (was === after) return []
    const path = bracketed.replace(/\[(\d+)\]/g, '.$1').replace(/^\./, '')
    return [{ path, before: was, after }]
  })
}

/**
 * The English a live publication holds for a unit, keyed as `translationDrift`
 * keys it, or `setting:<key>` for a setting. What a translation with no review
 * is compared against: English as the site has it.
 */
export function liveSource(payload: unknown, key: string): unknown {
  if (key.startsWith('setting:')) {
    const locales = isRecord(payload) ? payload.locales : undefined
    const english = isRecord(locales) ? locales[SOURCE_LOCALE] : undefined
    const settings = isRecord(english) ? english.settings : undefined
    return isRecord(settings) ? settings[key.slice('setting:'.length)] : undefined
  }
  return unitsOf(payload, LOCALES.find((locale) => locale !== SOURCE_LOCALE) ?? SOURCE_LOCALE).get(key)?.source
}

/** How many places a release prints for one unit: an insert at the top of a list moves every row after it. */
const SHOWN_PER_UNIT = 5
const QUOTED_LENGTH = 60

const quote = (text: string) => JSON.stringify(text.length > QUOTED_LENGTH ? `${text.slice(0, QUOTED_LENGTH)}…` : text)

/**
 * What `release` prints before it publishes: the places a translation may now be
 * behind English, against the live version. A warning only, so it never throws:
 * a fault here is one more line, and the release goes on.
 */
export function driftReport(live: unknown, next: unknown, liveVersion: string): string[] {
  try {
    const units = translationDrift(live, next)
    if (units.length === 0) return []
    const count = units.reduce((sum, unit) => sum + unit.places.length, 0)
    return [
      `Russian may be behind English in ${count} place(s): English changed since version ${liveVersion}, and Russian did not. The release goes on.`,
      ...units.flatMap((unit) => [
        `  ${unit.where} (${unit.locale})`,
        ...unit.places
          .slice(0, SHOWN_PER_UNIT)
          .map((place) => `    ${place.path}: ${quote(place.before)} -> ${quote(place.after)}; still ${quote(place.translation)}`),
        ...(unit.places.length > SHOWN_PER_UNIT ? [`    and ${unit.places.length - SHOWN_PER_UNIT} more`] : []),
      ]),
    ]
  } catch (error) {
    return [`Could not compare the translations (${error instanceof Error ? error.message : String(error)}). The release goes on.`]
  }
}
