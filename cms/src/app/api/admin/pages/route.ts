import { z } from 'zod'
import { query, queryOne, withTransaction } from '@/lib/db'
import { clientIp, requireUser } from '@/lib/auth'
import { audit } from '@/lib/audit'
import { conflict, invalid, isUniqueViolation, notFound, ok } from '@/lib/http'
import { ROOT_SLUG, SLUG } from '@/lib/pages'
import { addressTaken, duplicatePage } from '@/lib/page-copy'
import { PAGE_TEMPLATE_KEYS, placeTemplate } from '@/lib/page-templates'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const createSchema = z.object({
  slug: z.string().min(1).max(120).regex(SLUG, 'Lowercase words separated by - and /'),
  status: z.enum(['draft', 'published', 'archived']).default('published'),
  /** Sections to start with. A page from a template is a draft until it's written. */
  template: z.enum(PAGE_TEMPLATE_KEYS).default('blank'),
  /** A page to copy, sections and translations, into a new draft. */
  from: z.string().min(1).max(120).regex(SLUG).optional(),
})

/** What the page list and the settings dialog read, for live pages. */
const SUMMARY = `select p.id, p.slug, p.status, p.seo, p.canonical, p.noindex, p.in_sitemap as "inSitemap",
            count(b.id) filter (where b.deleted_at is null)::int as blocks,
            (select count(*)::int from entries e
              where e.collection = 'navigation' and e.data ->> 'page' = p.slug
                and e.deleted_at is null) as "menuItems",
            coalesce(
              greatest(p.updated_at, max(b.updated_at))
                > (select max(published_at) from publications),
              true
            ) as changed
       from pages p
       left join blocks b on b.page_id = p.id and b.deleted_at is null`

/** Every page not in the trash, with enough about each to list it without a second request. */
export async function GET(request: Request) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  // `changed` answers the question the sidebar could not: which pages hold work
  // that is saved but not yet on the site. A block's own updated_at is the
  // truth — the page row does not change when a section under it is edited.
  // `menuItems` is carried so the settings dialog can say what a delete takes.
  const pages = await query(
    `${SUMMARY}
      where p.deleted_at is null
      group by p.id
      order by p.slug = $1 desc, p.slug`,
    [ROOT_SLUG],
  )

  return ok({ pages })
}

/**
 * A new page: empty, from a template's sections, or a copy of another page.
 * A template or a copy is a draft, so nothing reaches the site until the
 * owner has written it and published the page.
 */
export async function POST(request: Request) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const parsed = createSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return invalid(parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })))
  }
  const { slug, template, from } = parsed.data
  const status = from || template !== 'blank' ? 'draft' : parsed.data.status

  const taken = await addressTaken({ query, queryOne }, slug)
  if (taken) return conflict(taken)

  const outcome = await withTransaction<{ refused: Response } | { id: string; sections: number }>(async (tx) => {
    if (from) {
      const copied = await duplicatePage(tx, from, slug)
      if (copied.kind === 'missing') return { refused: notFound('The page to copy') }
      if (copied.kind === 'refused') return { refused: conflict(copied.message) }
      return { id: copied.id, sections: copied.sections }
    }
    const page = await tx.queryOne<{ id: string }>(`insert into pages (slug, status) values ($1, $2) returning id`, [slug, status])
    if (!page) throw new Error('The page insert returned no row.')
    return { id: page.id, sections: await placeTemplate(tx, page.id, template) }
  }).catch((error: unknown) => {
    if (isUniqueViolation(error)) return { refused: conflict(`A page at "${slug}" already exists.`) }
    throw error
  })
  if ('refused' in outcome) return outcome.refused

  await audit({
    actorId: auth.user.id,
    action: from ? 'page.duplicate' : 'page.create',
    entityType: 'page',
    entityId: outcome.id,
    ip: clientIp(request),
    diff: from ? { slug, from, sections: outcome.sections } : { slug, template, sections: outcome.sections },
  })

  const page = await queryOne(`${SUMMARY} where p.id = $1 group by p.id`, [outcome.id])
  return ok({ page }, { status: 201 })
}
