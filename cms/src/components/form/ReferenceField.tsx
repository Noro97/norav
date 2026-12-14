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

/**
 * Lists being read now, so fields that open together share one request. Each is forgotten once it
 * settles: a post or row made since then is offered the next time a field opens.
 */
const reading = new Map<string, Promise<ReferenceOption[]>>()

function shared(key: string, read: () => Promise<ReferenceOption[]>): Promise<ReferenceOption[]> {
  const current = reading.get(key)
  if (current) return current
  const next = read().finally(() => reading.delete(key))
  reading.set(key, next)
  return next
}

const fetchList = async <T,>(url: string, pick: (body: unknown) => T[]): Promise<T[]> => {
  const response = await apiFetch(url)
  if (!response.ok) throw new Error(`${url} answered ${response.status}`)
  return pick(await response.json())
}

function loadPosts(): Promise<ReferenceOption[]> {
  return shared('posts', () =>
    fetchList(
      `/api/admin/posts`,
      (body) =>
        ((body as { data?: { posts?: unknown[] } }).data?.posts ?? []) as {
          id: string
          slug: string
          title: string
          status: string
        }[],
    ).then((posts) =>
      posts.map((post) => ({
        value: `post:${post.id}`,
        label: `${post.title || post.slug}${post.status === 'published' ? '' : ` · ${post.status}`}`,
      })),
    ),
  )
}

function loadEntries(collection: string, titleField: string): Promise<ReferenceOption[]> {
  return shared(`entries:${collection}`, () =>
    fetchList(
      `/api/admin/entries?collection=${encodeURIComponent(collection)}`,
      (body) =>
        ((body as { data?: { entries?: unknown[] } }).data?.entries ?? []) as {
          id: string
          slug: string
          translations: Record<string, { data?: Record<string, unknown> }>
        }[],
    ).then((entries) =>
      entries.map((entry) => {
        const title = Object.values(entry.translations)
          .map((translation) => translation.data?.[titleField])
          .find((candidate) => typeof candidate === 'string' && candidate)
        return { value: `entry:${entry.id}`, label: String(title ?? entry.slug) }
      }),
    ),
  )
}

/**
 * The things a reference can point at, by kind: the pages the admin already
 * holds, then posts and collection rows, read when the field opens.
 */
export function useReferenceGroups(to: readonly ReferenceKind[], collection?: string) {
  const { pages, collections, sourceLocale } = useAdmin()
  // Each answer names what it was read for, so a field asked for other lists shows none of the old.
  const [loaded, setLoaded] = useState<{ key: string; groups: ReferenceGroup[] } | null>(null)
  const [failedFor, setFailedFor] = useState<string | null>(null)
  const wantsPosts = to.includes('post')
  const wantsEntries = to.includes('entry')
  const entryKeys = wantsEntries
    ? collections
        .filter((definition) => !collection || definition.key === collection)
        .map((definition) => definition.key)
    : []
  // A string, so the effect runs again when the collections asked for change, not on every render.
  const entryKey = entryKeys.join(',')
  const listKey = `${wantsPosts ? 'posts' : ''}|${entryKey}`

  useEffect(() => {
    let live = true
    const wanted = entryKey ? entryKey.split(',') : []
    const jobs: Promise<ReferenceGroup>[] = []
    if (wantsPosts) jobs.push(loadPosts().then((options) => ({ label: 'Posts', options })))
    for (const definition of collections.filter((each) => wanted.includes(each.key))) {
      jobs.push(
        loadEntries(definition.key, definition.titleField).then((options) => ({ label: definition.label, options })),
      )
    }
    Promise.all(jobs)
      .then((groups) => {
        if (live) setLoaded({ key: listKey, groups })
      })
      .catch(() => {
        if (live) setFailedFor(listKey)
      })
    return () => {
      live = false
    }
  }, [wantsPosts, entryKey, listKey, collections])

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
  const groups = loaded?.key === listKey ? loaded.groups : null
  const failed = failedFor === listKey
  return { groups: [...pageGroup, ...(groups ?? [])], loading: needsLoading && groups === null && !failed, failed }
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
