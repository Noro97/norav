import { z } from 'zod'
import { LOCALES, SOURCE_LOCALE } from '@norav/content-schema'
import { clientIp, requireUser } from '@/lib/auth'
import { audit } from '@/lib/audit'
import { withTransaction } from '@/lib/db'
import { fail, invalid, notFound, ok } from '@/lib/http'
import { TRANSLATED_SETTINGS, UNIT_TYPES, type UnitType } from '@/lib/translation-state'
import { markReviewed, unitReview } from '@/lib/translation-review'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const TRANSLATED = LOCALES.filter((locale) => locale !== SOURCE_LOCALE) as [string, ...string[]]

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// A setting is named by its key; everything else by its row's id, a uuid the database would refuse to compare otherwise.
const unitSchema = z
  .object({
    type: z.enum(UNIT_TYPES as [UnitType, ...UnitType[]]),
    id: z.string().min(1).max(200),
    locale: z.enum(TRANSLATED),
  })
  .refine((unit) => (unit.type === 'setting' ? Object.hasOwn(TRANSLATED_SETTINGS, unit.id) : UUID.test(unit.id)), {
    path: ['id'],
    message: 'Not something with a translation.',
  })

const issues = (error: z.ZodError) => error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))

/** A translation's state, and the English its changes are measured from, for side-by-side editing. */
export async function GET(request: Request) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const params = new URL(request.url).searchParams
  const parsed = unitSchema.safeParse({ type: params.get('type'), id: params.get('id'), locale: params.get('locale') })
  if (!parsed.success) return invalid(issues(parsed.error))
  const { type, id, locale } = parsed.data

  const review = await unitReview({ type, id }, locale as (typeof LOCALES)[number])
  if (!review) return notFound('That item')
  return ok(review)
}

/** Marks a translation reviewed: ready, and in step with English as it is now. */
export async function POST(request: Request) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const parsed = unitSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return invalid(issues(parsed.error))
  const { type, id } = parsed.data
  const locale = parsed.data.locale as (typeof LOCALES)[number]

  const marked = await withTransaction((tx) => markReviewed(tx, { type, id }, locale, auth.user.id))
  if (!marked) {
    return fail(409, { code: 'nothing_to_review', message: `There is no ${locale.toUpperCase()} text to review yet. Write or copy it first.` })
  }

  await audit({
    actorId: auth.user.id,
    action: 'translation.review',
    entityType: type,
    ...(type === 'block' || type === 'entry' || type === 'post' ? { entityId: id } : {}),
    ip: clientIp(request),
    diff: { unit: `${type}:${id}`, locale },
  })

  const review = await unitReview({ type, id }, locale)
  return ok(review)
}
