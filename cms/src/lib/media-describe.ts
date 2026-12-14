import { LOCALES } from '@norav/content-schema'
import { z } from 'zod'
import { query, queryOne } from './db'
import { MEDIA_COLUMNS, MEDIA_VERSION, tagSchema, type MediaRow } from './media-query'

/**
 * Describing a file: its name, its alt text and caption in each language,
 * where it came from and under what licence, its tags, its focal point and,
 * for a video, its poster.
 *
 * A save names the version it was made against, and is refused if the file
 * changed since, in another tab or by a replace.
 */
const localeTexts = (max: number) => z.partialRecord(z.enum(LOCALES), z.string().trim().max(max))

export const mediaPatchSchema = z.strictObject({
  version: z.string().min(1).max(64),
  name: z.string().trim().max(200).optional(),
  alt: localeTexts(300).optional(),
  caption: localeTexts(500).optional(),
  source: z.string().trim().max(500).optional(),
  licence: z.string().trim().max(200).optional(),
  tags: z.array(tagSchema).max(20, 'A file holds at most 20 tags.').optional(),
  focal: z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) }).nullable().optional(),
  posterId: z.uuid().nullable().optional(),
})
export type MediaPatch = z.infer<typeof mediaPatchSchema>

export type DescribeResult =
  | { ok: true; file: MediaRow }
  | { ok: false; status: 404 | 409 | 422; code: string; message: string; path?: string }

/** Every locale's text, the new ones over the old, with the emptied ones gone. */
export function mergeTexts(
  current: Record<string, string>,
  patch: Partial<Record<string, string>> | undefined,
): Record<string, string> {
  const merged: Partial<Record<string, string>> = { ...current, ...patch }
  return Object.fromEntries(
    Object.entries(merged).filter((entry): entry is [string, string] => typeof entry[1] === 'string' && entry[1].trim() !== ''),
  )
}

const unique = (tags: string[]) => [...new Set(tags)]

export async function describeFile(id: string, patch: MediaPatch): Promise<DescribeResult> {
  const row = await queryOne<{ mime: string; alt: Record<string, string>; caption: Record<string, string> }>(
    `select mime, alt, caption from media where id = $1 and deleted_at is null`,
    [id],
  )
  if (!row) return { ok: false, status: 404, code: 'not_found', message: 'That file is not in the library.' }

  if (patch.focal && !row.mime.startsWith('image/')) {
    return { ok: false, status: 422, code: 'invalid', message: 'Only an image has a focal point.', path: 'focal' }
  }
  if (patch.posterId !== undefined && patch.posterId !== null) {
    if (!row.mime.startsWith('video/')) {
      return { ok: false, status: 422, code: 'invalid', message: 'Only a video has a poster.', path: 'posterId' }
    }
    const poster = await queryOne<{ mime: string }>(`select mime from media where id = $1 and deleted_at is null`, [
      patch.posterId,
    ])
    if (!poster?.mime.startsWith('image/') || patch.posterId === id) {
      return { ok: false, status: 422, code: 'invalid', message: 'A poster is an image in the library.', path: 'posterId' }
    }
  }

  const sets: string[] = []
  const params: unknown[] = [id, patch.version]
  const set = (column: string, value: unknown, cast = '') => {
    params.push(value)
    sets.push(`${column} = $${params.length}${cast}`)
  }
  if (patch.name !== undefined) set('name', patch.name)
  if (patch.alt !== undefined) set('alt', JSON.stringify(mergeTexts(row.alt, patch.alt)), '::jsonb')
  if (patch.caption !== undefined) set('caption', JSON.stringify(mergeTexts(row.caption, patch.caption)), '::jsonb')
  if (patch.source !== undefined) set('source', patch.source)
  if (patch.licence !== undefined) set('licence', patch.licence)
  if (patch.tags !== undefined) set('tags', unique(patch.tags), '::text[]')
  if (patch.focal !== undefined) {
    set('focal_x', patch.focal?.x ?? null)
    set('focal_y', patch.focal?.y ?? null)
  }
  if (patch.posterId !== undefined) set('poster_id', patch.posterId)
  if (sets.length === 0) return { ok: false, status: 422, code: 'invalid', message: 'Nothing to change.' }

  // The version check is part of the write, so two saves can't both pass it.
  const updated = await queryOne<MediaRow>(
    `update media set ${sets.join(', ')}
      where id = $1 and deleted_at is null and ${MEDIA_VERSION} = $2
      returning ${MEDIA_COLUMNS}`,
    params,
  )
  if (!updated) {
    return {
      ok: false,
      status: 409,
      code: 'conflict',
      message: 'This file changed in another tab or was replaced. Reload it before saving again.',
    }
  }
  return { ok: true, file: updated }
}

/**
 * Adds and removes tags on many files at once. Returns the ids changed; a file
 * that would pass 20 tags is left as it was and not among them.
 */
export async function retagFiles(ids: readonly string[], add: readonly string[], remove: readonly string[]): Promise<string[]> {
  const rows = await query<{ id: string }>(
    `with next as (
       select m.id,
              coalesce((select array_agg(t order by first) from (
                select t, min(ordinality) as first
                  from unnest(array_cat(m.tags, $2::text[])) with ordinality as u(t, ordinality)
                 where t <> all($3::text[])
                 group by t
              ) kept), '{}') as tags
         from media m
        where m.id = any($1::uuid[]) and m.deleted_at is null
     )
     update media set tags = next.tags
       from next
      where media.id = next.id and cardinality(next.tags) <= 20
      returning media.id`,
    [ids, unique([...add]), unique([...remove])],
  )
  return rows.map((row) => row.id)
}
