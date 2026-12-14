import { z } from 'zod'
import { DEFAULT_THEME, deriveThemeTokens, profileSchema, themeSchema } from '@norav/content-schema'
import { queryOne, withTransaction } from '@/lib/db'
import { clientIp, requireUser } from '@/lib/auth'
import { audit } from '@/lib/audit'
import { fail, invalid, ok, staleVersion } from '@/lib/http'
import { keepRevision } from '@/lib/revisions'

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
})

export async function GET(request: Request, context: { params: Promise<{ key: string }> }) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const { key } = await context.params
  const schema = SCHEMAS[key]
  if (!schema) return fail(404, { code: 'unknown_setting', message: `No setting "${key}".` })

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
  const schema = SCHEMAS[key]
  if (!schema) return fail(404, { code: 'unknown_setting', message: `No setting "${key}".` })

  const body = putSchema.safeParse(await request.json().catch(() => null))
  if (!body.success) {
    return invalid(body.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })))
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
    await keepRevision(tx, { type: 'settings', key }, { before: previous.value, after: value, authorId: auth.user.id })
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
