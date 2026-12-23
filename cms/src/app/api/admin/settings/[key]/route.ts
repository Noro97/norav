import { z } from 'zod'
import {
  DEFAULT_THEME,
  deriveThemeTokens,
  LOCALES,
  mergeLocale,
  pickLocalized,
  profileSchema,
  SOURCE_LOCALE,
  themeSchema,
  type Locale,
} from '@norav/content-schema'
import { queryOne, withTransaction, type Queries } from '@/lib/db'
import { clientIp, requireUser } from '@/lib/auth'
import { audit } from '@/lib/audit'
import { fail, invalid, ok, staleVersion } from '@/lib/http'
import { keepRevision } from '@/lib/revisions'
import { copyChanged, TRANSLATED_SETTINGS } from '@/lib/translation-state'
import { sourceChanged, translationSaved } from '@/lib/translation-review'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Site-wide settings, one row per key.
 *
 * Each key validates against its own schema, so a setting cannot be saved in a
 * shape the site would not know how to render. Keys without one are refused
 * outright rather than stored as free-form JSON.
 */
const SCHEMAS: Record<string, z.ZodType> = {
  theme: themeSchema,
  profile: profileSchema,
}

const DEFAULTS: Record<string, unknown> = {
  theme: DEFAULT_THEME,
}

/**
 * The row's `updated_at`, as text, is its version: a trigger moves it on every
 * write, so it changes exactly when a version number would, without a migration.
 * `null` means "there was no row when I opened it".
 */
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:[+-]\d{2}(?::?\d{2})?|Z)?$/
const putSchema = z.object({
  version: z.string().regex(TIMESTAMP, 'The version this editor read.').nullable(),
  value: z.unknown(),
  /** A translation holding words copied from the source, not translated yet. */
  stale: z.boolean().optional(),
})

/**
 * The language `?locale=` asks for, when it is a translation of a setting
 * that has one; null for the source; a response when it is neither.
 */
function translationLocale(request: Request, key: string): { locale: Locale | null } | { response: Response } {
  const asked = new URL(request.url).searchParams.get('locale')
  if (!asked || asked === SOURCE_LOCALE) return { locale: null }
  if (!(LOCALES as readonly string[]).includes(asked)) {
    return { response: fail(404, { code: 'unknown_locale', message: 'The CMS has no such language.' }) }
  }
  if (!Object.hasOwn(TRANSLATED_SETTINGS, key)) {
    return { response: fail(404, { code: 'unknown_setting', message: `"${key}" has no ${asked.toUpperCase()} version.` }) }
  }
  return { locale: asked as Locale }
}

export async function GET(request: Request, context: { params: Promise<{ key: string }> }) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const { key } = await context.params
  const schema = Object.hasOwn(SCHEMAS, key) ? SCHEMAS[key] : undefined
  if (!schema) return fail(404, { code: 'unknown_setting', message: `No setting "${key}".` })
  const asked = translationLocale(request, key)
  if ('response' in asked) return asked.response
  if (asked.locale) return getTranslation(key, asked.locale)

  const row = await queryOne<{ value: unknown; version: string }>(
    `select value, updated_at::text as version from settings where key = $1`,
    [key],
  )
  const parsed = schema.safeParse(row?.value)
  // The profile has no default: migration 0032 seeds it. A stored one that no longer
  // fits the schema still comes back, so the form can show it and it can be fixed.
  const value = parsed.success ? parsed.data : (DEFAULTS[key] ?? row?.value)
  if (value === undefined) return fail(404, { code: 'unknown_setting', message: `"${key}" has no value.` })

  // The derived palette travels with the theme so the editor can preview what
  // publishing would produce, without duplicating the derivation.
  const derived = key === 'theme' ? deriveThemeTokens(value as never) : undefined

  return ok({ key, value, derived, version: row?.version ?? null })
}

export async function PUT(request: Request, context: { params: Promise<{ key: string }> }) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const { key } = await context.params
  const schema = Object.hasOwn(SCHEMAS, key) ? SCHEMAS[key] : undefined
  if (!schema) return fail(404, { code: 'unknown_setting', message: `No setting "${key}".` })

  const body = putSchema.safeParse(await request.json().catch(() => null))
  if (!body.success) {
    return invalid(body.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })))
  }
  const asked = translationLocale(request, key)
  if ('response' in asked) return asked.response
  if (asked.locale) {
    return putTranslation(request, { key, locale: asked.locale, schema, ...body.data, authorId: auth.user.id })
  }
  const parsed = schema.safeParse(body.data.value)
  if (!parsed.success) {
    return invalid(parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })))
  }
  const { version } = body.data
  const value = JSON.stringify(parsed.data)

  // The revision and the new value land together, and only on the version
  // the editor read: a save from a stale tab is refused, not merged over.
  const saved = await withTransaction(async (tx) => {
    if (version === null) {
      return tx.queryOne<{ version: string }>(
        `insert into settings (key, value) values ($1, $2)
         on conflict (key) do nothing
         returning updated_at::text as version`,
        [key, value],
      )
    }

    const previous = await tx.queryOne<{ value: unknown }>(
      `select value from settings where key = $1 and updated_at = $2::timestamptz for update`,
      [key, version],
    )
    if (!previous) return undefined

    // Autosave sends every pause in typing; one edit's saves keep one revision.
    await keepRevision(tx, { type: 'settings', key }, { before: previous.value, after: parsed.data, authorId: auth.user.id })
    // New words in the source put its translations behind it.
    if (Object.hasOwn(TRANSLATED_SETTINGS, key) && copyChanged('setting', key, previous.value, parsed.data)) {
      await sourceChanged(tx, { type: 'setting', id: key })
    }
    return tx.queryOne<{ version: string }>(
      `update settings set value = $2 where key = $1 returning updated_at::text as version`,
      [key, value],
    )
  })
  if (!saved) return staleVersion('setting')

  await audit({
    actorId: auth.user.id,
    action: 'settings.update',
    entityType: 'settings',
    ip: clientIp(request),
    diff: { key },
  })

  const derived = key === 'theme' ? deriveThemeTokens(parsed.data as never) : undefined
  return ok({ key, value: parsed.data, derived, version: saved.version })
}

/**
 * A translation of a setting, as its editor holds it: the source with the
 * translated words over it, so an untranslated field shows the source's. Its
 * version is the translation row's own; null when there is none yet.
 */
async function readTranslation(db: Pick<Queries, 'queryOne'>, key: string, locale: Locale) {
  const row = await db.queryOne<{ source: unknown; value: unknown; version: string | null }>(
    `select s.value as source, t.value, t.updated_at::text as version
       from settings s
       left join setting_translations t on t.key = s.key and t.locale = $2
      where s.key = $1`,
    [key, locale],
  )
  return row && { source: row.source, value: mergeLocale(row.source, row.value ?? undefined), version: row.version, exists: row.value !== null }
}

async function getTranslation(key: string, locale: Locale) {
  const read = await readTranslation({ queryOne }, key, locale)
  if (!read) return fail(404, { code: 'unknown_setting', message: `"${key}" has no value.` })
  return ok({ key, locale, value: read.value, source: read.source, version: read.version, exists: read.exists })
}

type TranslationWrite =
  | { kind: 'saved'; version: string; value: unknown }
  | { kind: 'missing' }
  | { kind: 'invalid'; issues: z.core.$ZodIssue[] }
  | { kind: 'stale' }

/**
 * Saves a translation: only its words are kept, and the source with them over
 * it must still be a valid setting. Checked against the version the editor read.
 */
async function putTranslation(
  request: Request,
  input: { key: string; locale: Locale; schema: z.ZodType; version: string | null; value: unknown; stale?: boolean; authorId: string },
) {
  const form = TRANSLATED_SETTINGS[input.key] ?? []
  const words = pickLocalized(form, input.value)
  const value = JSON.stringify(words)

  // The source is read under a share lock, so a source save can't land between
  // the check and recording this translation as reviewed against it.
  const result = await withTransaction(async (tx): Promise<TranslationWrite> => {
    const source = await tx.queryOne<{ value: unknown }>(`select value from settings where key = $1 for share`, [input.key])
    if (!source) return { kind: 'missing' }
    const merged = input.schema.safeParse(mergeLocale(source.value, words))
    if (!merged.success) return { kind: 'invalid', issues: merged.error.issues }

    const previous =
      input.version === null
        ? null
        : await tx.queryOne<{ value: unknown }>(
            `select value from setting_translations
              where key = $1 and locale = $2 and updated_at = $3::timestamptz for update`,
            [input.key, input.locale, input.version],
          )
    if (input.version !== null && !previous) return { kind: 'stale' }
    const row = previous
      ? await tx.queryOne<{ version: string }>(
          `update setting_translations set value = $3 where key = $1 and locale = $2 returning updated_at::text as version`,
          [input.key, input.locale, value],
        )
      : await tx.queryOne<{ version: string }>(
          `insert into setting_translations (key, locale, value) values ($1, $2, $3)
           on conflict (key, locale) do nothing
           returning updated_at::text as version`,
          [input.key, input.locale, value],
        )
    if (!row) return { kind: 'stale' }
    await keepRevision(tx, { type: 'settings', key: input.key, locale: input.locale }, {
      before: previous?.value,
      after: words,
      authorId: input.authorId,
    })
    await translationSaved(tx, { type: 'setting', id: input.key }, input.locale, {
      copied: input.stale === true,
      source: source.value,
      authorId: input.authorId,
    })
    return { kind: 'saved', version: row.version, value: merged.data }
  })
  if (result.kind === 'missing') return fail(404, { code: 'unknown_setting', message: `"${input.key}" has no value.` })
  if (result.kind === 'invalid') return invalid(result.issues.map((i) => ({ path: i.path.join('.'), message: i.message })))
  if (result.kind === 'stale') return staleVersion('setting')

  await audit({
    actorId: input.authorId,
    action: 'settings.update',
    entityType: 'settings',
    ip: clientIp(request),
    diff: { key: input.key, locale: input.locale },
  })

  return ok({ key: input.key, locale: input.locale, value: result.value, version: result.version })
}
