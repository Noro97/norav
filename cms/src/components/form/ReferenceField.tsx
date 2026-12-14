'use client'

import { useEffect, useState } from 'react'
import { isResolvedReference, parseReference, type ReferenceKind } from '@norav/content-schema'
import { apiFetch } from '@/lib/api-client'
import { SITE_SLUG } from '@/lib/pages'
import { pagePath, useAdmin } from '../shell/admin-context'

export interface ReferenceOption {
  value: string
  label: string
}

export interface ReferenceGroup {
  label: string
  options: ReferenceOption[]
}

let postsCache: Promise<ReferenceOption[]> | null = null
const entriesCache = new Map<string, Promise<ReferenceOption[]>>()

const fetchList = async <T,>(url: string, pick: (body: unknown) => T[]): Promise<T[]> => {
  const response = await apiFetch(url)
  if (!response.ok) throw new Error(`${url} answered ${response.status}`)
  return pick(await response.json())
}

function loadPosts(): Promise<ReferenceOption[]> {
  postsCache ??= fetchList(`/api/admin/posts`, (body) => ((body as { data?: { posts?: unknown[] } }).data?.posts ?? []) as { id: string; slug: string; title: string; status: string }[])
    .then((posts) =>
      posts.map((post) => ({
        value: `post:${post.id}`,
        label: `${post.title || post.slug}${post.status === 'published' ? '' : ` · ${post.status}`}`,
      })),
    )
    .catch((error: unknown) => {
      postsCache = null
      throw error
    })
  return postsCache
}

function loadEntries(collection: string, titleField: string): Promise<ReferenceOption[]> {
  const cached = entriesCache.get(collection)
  if (cached) return cached
  const loading = fetchList(
    `/api/admin/entries?collection=${encodeURIComponent(collection)}`,
    (body) =>
      ((body as { data?: { entries?: unknown[] } }).data?.entries ?? []) as {
        id: string
        slug: string
        translations: Record<string, { data?: Record<string, unknown> }>
      }[],
  )
    .then((entries) =>
      entries.map((entry) => {
        const title = Object.values(entry.translations)
          .map((translation) => translation.data?.[titleField])
          .find((candidate) => typeof candidate === 'string' && candidate)
        return { value: `entry:${entry.id}`, label: String(title ?? entry.slug) }
      }),
    )
    .catch((error: unknown) => {
      entriesCache.delete(collection)
      throw error
    })
  entriesCache.set(collection, loading)
  return loading
}

/**
 * The things a reference can point at, by kind: the pages the admin already
 * holds, then posts and collection rows, read once each.
 */
export function useReferenceGroups(to: readonly ReferenceKind[], collection?: string) {
  const { pages, collections, sourceLocale } = useAdmin()
  const [loaded, setLoaded] = useState<ReferenceGroup[] | null>(null)
  const [failed, setFailed] = useState(false)
  const wantsPosts = to.includes('post')
  const wantsEntries = to.includes('entry')
  const entryKeys = wantsEntries
    ? collections.filter((definition) => !collection || definition.key === collection).map((definition) => definition.key)
    : []
  // A string, so the effect runs again when the collections asked for change, not on every render.
  const entryKey = entryKeys.join(',')

  useEffect(() => {
    let live = true
    const wanted = entryKey ? entryKey.split(',') : []
    const jobs: Promise<ReferenceGroup>[] = []
    if (wantsPosts) jobs.push(loadPosts().then((options) => ({ label: 'Posts', options })))
    for (const definition of collections.filter((each) => wanted.includes(each.key))) {
      jobs.push(loadEntries(definition.key, definition.titleField).then((options) => ({ label: definition.label, options })))
    }
    Promise.all(jobs)
      .then((groups) => {
        if (live) setLoaded(groups)
      })
      .catch(() => {
        if (live) setFailed(true)
      })
    return () => {
      live = false
    }
  }, [wantsPosts, entryKey, collections])

  const pageGroup: ReferenceGroup[] = to.includes('page')
    ? [
        {
          label: 'Pages',
          // The footer page has no address of its own, so nothing can lead to it.
          options: pages
            .filter((page) => page.slug !== SITE_SLUG)
            .map((page) => ({
              value: `page:${page.id}`,
              label: `${pagePath(page.slug)}${page.seo[sourceLocale]?.title ? ` · ${page.seo[sourceLocale]?.title}` : ''}${page.status === 'published' ? '' : ` · ${page.status}`}`,
            })),
        },
      ]
    : []
  const needsLoading = wantsPosts || entryKeys.length > 0
  return { groups: [...pageGroup, ...(loaded ?? [])], loading: needsLoading && loaded === null && !failed, failed }
}

/**
 * A post, a page or a collection row, chosen from what exists and stored by id
 * (`page:<id>`), so renaming it later changes nothing here. Publish turns the
 * id into the item's title, line, picture and address for each language.
 */
export function ReferenceField({
  id,
  value,
  to,
  collection,
  disabled,
  invalid,
  describedBy,
  onChange,
}: {
  id: string
  value: unknown
  to: readonly ReferenceKind[]
  collection?: string
  disabled?: boolean
  invalid?: boolean
  describedBy?: string
  onChange: (next: string) => void
}) {
  const { groups, loading, failed } = useReferenceGroups(to, collection)
  // A row read back from a publication holds the resolved item; its id is what this field edits.
  const stored = isResolvedReference(value) ? value.ref : typeof value === 'string' ? value : ''
  const known = groups.some((group) => group.options.some((option) => option.value === stored))
  const reference = parseReference(stored)
  const gone = stored !== '' && !loading && !failed && !known

  return (
    <div className="grid gap-1.5">
      <select
        id={id}
        className="input"
        value={known || stored === '' ? stored : ''}
        disabled={disabled || loading}
        aria-invalid={invalid || gone || undefined}
        aria-describedby={describedBy}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">{loading ? 'Loading…' : 'Nothing: the card says it all'}</option>
        {groups.map((group) =>
          group.options.length === 0 ? null : (
            <optgroup key={group.label} label={group.label}>
              {group.options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </optgroup>
          ),
        )}
      </select>
      {failed && <p className="field-error">The list did not load. Reload the page to choose again.</p>}
      {gone && (
        <p className="field-error">
          It pointed at a {reference?.kind ?? 'thing'} that is no longer there. Choose another, or nothing.
        </p>
      )}
    </div>
  )
}
