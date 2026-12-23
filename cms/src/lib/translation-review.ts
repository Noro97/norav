import { SOURCE_LOCALE, type Locale } from '@norav/content-schema'
import { query, queryOne, type Queries } from './db'
import { liveSource } from './translation-drift'
import {
  copyChanged,
  describeCell,
  driftKey,
  postCopy,
  type PostCopy,
  type StoredStatus,
  type TranslationCell,
  type UnitRef,
} from './translation-state'

/**
 * What each translation was last reviewed against, and the status of the ones
 * with no status of their own (`translation_reviews`, migration 0062).
 *
 * The rules, the same for every kind of unit:
 * - saving the source puts its translations behind, if its words changed;
 * - saving a translation that is behind keeps it behind, so what English
 *   changed stays marked while it is worked on;
 * - saving any other translation makes it ready, reviewed against the source
 *   as it is now; text copied from the source is behind until reviewed;
 * - "Mark as reviewed" makes it ready, reviewed against the source as it is now.
 */

type Db = Pick<Queries, 'query' | 'queryOne'>

/** A section's and a row's status are kept on their translation rows; the rest here. */
const OWN_STATUS = new Set(['block', 'entry'])

interface ReviewRow {
  status: 'ready' | 'stale' | null
  source: unknown
  reviewed_at: string | null
}

export async function readReview(db: Db, unit: UnitRef, locale: Locale): Promise<ReviewRow | undefined> {
  return db.queryOne<ReviewRow>(
    `select status, source, reviewed_at::text from translation_reviews
      where unit_type = $1 and unit_id = $2 and locale = $3`,
    [unit.type, unit.id, locale],
  )
}

/** Keeps `source` as what the translation was reviewed against, and the status where the review holds it. */
async function writeReview(
  tx: Queries,
  unit: UnitRef,
  locale: Locale,
  change: { status: 'ready' | 'stale'; source?: unknown; authorId: string | null },
): Promise<void> {
  const status = OWN_STATUS.has(unit.type) ? null : change.status
  if (change.source === undefined) {
    await tx.query(
      `insert into translation_reviews (unit_type, unit_id, locale, status)
       values ($1, $2, $3, $4)
       on conflict (unit_type, unit_id, locale) do update set status = excluded.status`,
      [unit.type, unit.id, locale, status],
    )
    return
  }
  await tx.query(
    `insert into translation_reviews (unit_type, unit_id, locale, status, source, reviewed_at, reviewed_by)
     values ($1, $2, $3, $4, $5, now(), $6)
     on conflict (unit_type, unit_id, locale) do update
        set status = excluded.status, source = excluded.source,
            reviewed_at = excluded.reviewed_at, reviewed_by = excluded.reviewed_by`,
    [unit.type, unit.id, locale, status, JSON.stringify(change.source), change.authorId],
  )
}

/** The source language's text first, then the rest in the order sent: a translation saved with it is measured against its new words. */
export function sourceFirst<T extends { locale: string }>(translations: readonly T[]): T[] {
  return [...translations].sort((a, b) => Number(b.locale === SOURCE_LOCALE) - Number(a.locale === SOURCE_LOCALE))
}

/** The status a translation saved now ends with: behind stays behind, copied text is behind, the rest is ready. */
export function savedStatus(previous: StoredStatus | null | undefined, copied: boolean): 'ready' | 'stale' {
  return copied || previous === 'stale' ? 'stale' : 'ready'
}

/**
 * After a translation of a post, a listing or a setting was saved: its
 * status, and the source it now stands against when it is ready.
 */
export async function translationSaved(
  tx: Queries,
  unit: UnitRef,
  locale: Locale,
  change: {
    copied: boolean
    source: unknown
    authorId: string | null
    /** Its status before a save that also changed the source; read here when not given. */
    statusBefore?: StoredStatus | null
  },
): Promise<'ready' | 'stale'> {
  const before = change.statusBefore !== undefined ? change.statusBefore : (await readReview(tx, unit, locale))?.status
  const status = savedStatus(before, change.copied)
  // Behind keeps what it was last reviewed against, or none: nobody reviewed it now.
  await writeReview(tx, unit, locale, {
    status,
    source: status === 'ready' ? change.source : undefined,
    authorId: change.authorId,
  })
  return status
}

/** Each language's status for a post, a listing or a setting, read before a save changes the source. */
export async function reviewStatuses(db: Pick<Queries, 'query'>, unit: UnitRef): Promise<Map<string, StoredStatus | null>> {
  const rows = await db.query<{ locale: string; status: StoredStatus | null }>(
    `select locale, status from translation_reviews where unit_type = $1 and unit_id = $2`,
    [unit.type, unit.id],
  )
  return new Map(rows.map((row) => [row.locale, row.status]))
}

/** After a section's or a row's translation was saved ready: what it was reviewed against. */
export async function reviewedAgainst(tx: Queries, unit: UnitRef, locale: Locale, source: unknown, authorId: string | null) {
  await writeReview(tx, unit, locale, { status: 'ready', source, authorId })
}

/** After the source of a post, a listing or a setting was saved with new words: its translations fall behind. */
export async function sourceChanged(tx: Queries, unit: UnitRef): Promise<void> {
  await tx.query(
    `update translation_reviews set status = 'stale'
      where unit_type = $1 and unit_id = $2 and locale <> $3 and status = 'ready'`,
    [unit.type, unit.id, SOURCE_LOCALE],
  )
}

/**
 * The status of a translation once a version's text is copied over it and its
 * source. One that was ready stays ready, against the source it has now. One
 * that was behind is ready only if it was last reviewed against exactly these
 * words: a copy that brings back the source it fell behind. Otherwise nobody
 * has read the two together, and it stays behind.
 */
export async function restoredStatus(
  tx: Queries,
  unit: UnitRef,
  kind: string,
  locale: Locale,
  source: unknown,
  /** A section's or a row's status, which its translation row keeps. */
  own?: StoredStatus | null,
): Promise<'ready' | 'stale'> {
  const review = await readReview(tx, unit, locale)
  const reviewed = review?.source ?? null
  const behind = (own ?? review?.status) === 'stale'
  if (behind && (reviewed === null || copyChanged(unit.type, kind, reviewed, source))) return 'stale'
  if (review) {
    await tx.query(
      `update translation_reviews
          set source = $4, status = case when status is null then null else 'ready' end
        where unit_type = $1 and unit_id = $2 and locale = $3`,
      [unit.type, unit.id, locale, JSON.stringify(source ?? {})],
    )
  }
  return 'ready'
}

/** A unit as it is now: its kind, its source and translation documents, and its status. */
interface UnitNow {
  kind: string
  source: unknown
  translation: unknown
  status: StoredStatus | null
  /** For finding it in the live publication. */
  context: { collection?: string; slug?: string }
}

async function unitNow(db: Db, unit: UnitRef, locale: Locale): Promise<UnitNow | null> {
  switch (unit.type) {
    case 'block': {
      const row = await db.queryOne<{ type: string; source: unknown; translation: unknown; status: StoredStatus | null }>(
        `select b.type, s.content as source, t.content as translation, t.status
           from blocks b
           left join block_translations s on s.block_id = b.id and s.locale = $2
           left join block_translations t on t.block_id = b.id and t.locale = $3
          where b.id = $1 and b.deleted_at is null`,
        [unit.id, SOURCE_LOCALE, locale],
      )
      return row ? { kind: row.type, source: row.source ?? {}, translation: row.translation ?? undefined, status: row.status, context: {} } : null
    }
    case 'entry': {
      const row = await db.queryOne<{ collection: string; source: unknown; translation: unknown; status: StoredStatus | null }>(
        `select e.collection, s.data as source, t.data as translation, t.status
           from entries e
           left join entry_translations s on s.entry_id = e.id and s.locale = $2
           left join entry_translations t on t.entry_id = e.id and t.locale = $3
          where e.id = $1 and e.deleted_at is null`,
        [unit.id, SOURCE_LOCALE, locale],
      )
      return row ? { kind: row.collection, source: row.source ?? {}, translation: row.translation ?? undefined, status: row.status, context: { collection: row.collection } } : null
    }
    case 'post': {
      const row = await db.queryOne<{ source: PostCopy | null; translation: PostCopy | null }>(
        `select (select jsonb_build_object('title', title, 'excerpt', excerpt, 'bodyHtml', body_html, 'seo', seo)
                   from post_translations where post_id = p.id and locale = $2) as source,
                (select jsonb_build_object('title', title, 'excerpt', excerpt, 'bodyHtml', body_html, 'seo', seo)
                   from post_translations where post_id = p.id and locale = $3) as translation
           from posts p where p.id = $1 and p.deleted_at is null`,
        [unit.id, SOURCE_LOCALE, locale],
      )
      if (!row) return null
      const review = await readReview(db, unit, locale)
      // The site shows the Russian post only once it has a title: until then it has none.
      const translation = row.translation?.title?.trim() ? postCopy(row.translation) : undefined
      return { kind: 'post', source: postCopy(row.source), translation, status: review?.status ?? null, context: {} }
    }
    case 'seo': {
      const row = await db.queryOne<{ slug: string; seo: Record<string, Record<string, unknown> | undefined> | null }>(
        `select slug, seo from pages where id::text = $1`,
        [unit.id],
      )
      if (!row) return null
      const review = await readReview(db, unit, locale)
      const translation = row.seo?.[locale]
      return {
        kind: 'seo',
        source: row.seo?.[SOURCE_LOCALE] ?? {},
        translation: translation && Object.keys(translation).length > 0 ? translation : undefined,
        status: review?.status ?? null,
        context: { slug: row.slug },
      }
    }
    case 'setting': {
      const row = await db.queryOne<{ source: unknown; translation: unknown }>(
        `select s.value as source, t.value as translation
           from settings s
           left join setting_translations t on t.key = s.key and t.locale = $2
          where s.key = $1`,
        [unit.id, locale],
      )
      if (!row) return null
      const review = await readReview(db, unit, locale)
      return { kind: unit.id, source: row.source, translation: row.translation ?? undefined, status: review?.status ?? null, context: {} }
    }
  }
}

export interface UnitReview {
  cell: TranslationCell
  /** The English the changes are measured from, for side-by-side to mark them; null when there is nothing to compare. */
  base: unknown
}

async function livePayload(db: Db): Promise<unknown> {
  const row = await db.queryOne<{ payload: unknown }>(`select payload from publications order by version desc limit 1`)
  return row?.payload
}

/** What side-by-side shows about a translation: its state, and what English changed since its review. */
export async function unitReview(unit: UnitRef, locale: Locale, db: Db = { query, queryOne }): Promise<UnitReview | null> {
  const now = await unitNow(db, unit, locale)
  if (!now) return null
  const review = await readReview(db, unit, locale)
  const reviewed = review?.source ?? null
  const base = reviewed ?? (now.status === 'stale' ? liveSource(await livePayload(db), driftKey(unit, now.context)) : null)
  const cell = describeCell({
    type: unit.type,
    kind: now.kind,
    source: now.source,
    translation: now.translation,
    status: now.status,
    base,
    since: reviewed !== null ? 'review' : base !== null && base !== undefined ? 'live' : null,
    reviewedAt: review?.reviewed_at ?? null,
  })
  return { cell, base: cell.state === 'stale' ? (base ?? null) : null }
}

/**
 * Marks a translation reviewed: ready, against the source as it is now. Null
 * when there is no translation to review.
 */
export async function markReviewed(tx: Queries, unit: UnitRef, locale: Locale, authorId: string): Promise<boolean> {
  if (locale === SOURCE_LOCALE) return false
  const now = await unitNow(tx, unit, locale)
  if (!now || now.translation === undefined) return false
  if (unit.type === 'block') {
    await tx.query(`update block_translations set status = 'ready' where block_id = $1 and locale = $2`, [unit.id, locale])
  } else if (unit.type === 'entry') {
    await tx.query(`update entry_translations set status = 'ready' where entry_id = $1 and locale = $2`, [unit.id, locale])
  }
  await writeReview(tx, unit, locale, { status: 'ready', source: now.source, authorId })
  return true
}

