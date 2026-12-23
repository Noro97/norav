'use client'

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { HOME_VIEW, PAGES_VIEW, type WorkspaceView } from '@/lib/admin-route'
import { apiFetch } from '@/lib/api-client'
import type { SearchHit } from '@/lib/content-search'
import { rankEntries, type PaletteEntry } from '@/lib/palette'
import { Dialog } from '../ui/Dialog'
import { pagePath, useAdmin, type Admin, type ScreenCommands } from './admin-context'

const SEARCH_DELAY = 200
const MIN_SEARCH = 2
const GROUPS = ['Actions', 'Screens', 'Pages'] as const

interface Entry extends PaletteEntry {
  run: () => void
  snippet?: string
}

type SearchState = { kind: 'idle' } | { kind: 'loading' } | { kind: 'done'; hits: SearchHit[] } | { kind: 'failed' }

interface PaletteProps {
  /** What the screen on show offers; the rest of the actions take you to a screen that has them. */
  commands: ScreenCommands | null
  onRun: (name: keyof ScreenCommands, home?: WorkspaceView) => void
  onClose: () => void
}

/**
 * ⌘K: one box that goes anywhere and does the common things. Screens, pages
 * and actions match as you type; sections, rows, posts and files come from
 * the content search, each opening at the field that matched.
 */
export function CommandPalette({ commands, onRun, onClose }: PaletteProps) {
  const admin = useAdmin()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const search = useContentSearch(query)
  const listId = useId()
  const listRef = useRef<HTMLUListElement>(null)

  const fixed = useMemo(() => fixedEntries(admin, commands, onRun), [admin, commands, onRun])
  const groups = useMemo(() => {
    const ranked = rankEntries(fixed, query)
    const shown: { name: string; entries: Entry[] }[] = GROUPS.map((name) => ({
      name,
      entries: ranked.filter((entry) => entry.group === name),
    }))
    if (search.kind === 'done') shown.push({ name: 'Content', entries: search.hits.map((hit) => hitEntry(admin, hit)) })
    return shown.filter((group) => group.entries.length > 0)
  }, [fixed, query, search, admin])
  const flat = groups.flatMap((group) => group.entries)
  const current = flat[Math.min(active, flat.length - 1)]

  useEffect(() => setActive(0), [query])
  useEffect(() => {
    if (!current) return
    document.getElementById(`${listId}-${current.id}`)?.scrollIntoView?.({ block: 'nearest' })
  }, [current, listId])

  function choose(entry: Entry | undefined) {
    if (!entry) return
    onClose()
    entry.run()
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    const moves: Record<string, number> = { ArrowDown: 1, ArrowUp: -1 }
    if (event.key in moves) {
      event.preventDefault()
      if (flat.length) setActive((index) => (Math.min(index, flat.length - 1) + moves[event.key]! + flat.length) % flat.length)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      choose(current)
    }
  }

  const status =
    search.kind === 'loading'
      ? 'Searching the content…'
      : search.kind === 'failed'
        ? 'The content search did not answer. Screens and pages still work.'
        : flat.length === 0
          ? `Nothing matches “${query.trim()}”.`
          : `${flat.length} ${flat.length === 1 ? 'match' : 'matches'}.`

  return (
    <Dialog title="Find or do" onClose={onClose}>
      <div className="palette">
        <input
          data-autofocus
          className="input palette-input"
          type="search"
          role="combobox"
          aria-label="Find a screen, page, section, post, row or file, or an action"
          aria-expanded="true"
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={current ? `${listId}-${current.id}` : undefined}
          placeholder="Type to find: a page, a heading, a file name…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={onKeyDown}
          autoComplete="off"
          spellCheck={false}
        />
        <p className="sr-only" role="status" aria-live="polite">
          {status}
        </p>
        <ul ref={listRef} id={listId} role="listbox" aria-label="Results" className="palette-list">
          {groups.map((group) => (
            <PaletteGroup key={group.name} name={group.name}>
              {group.entries.map((entry) => {
                const selected = entry === current
                return (
                  <li
                    key={entry.id}
                    id={`${listId}-${entry.id}`}
                    role="option"
                    aria-selected={selected}
                    className="palette-entry"
                    onMouseMove={() => setActive(flat.indexOf(entry))}
                    onClick={() => choose(entry)}
                  >
                    <span className="palette-label">{entry.label}</span>
                    {entry.detail && <span className="palette-detail">{entry.detail}</span>}
                    {entry.snippet && <Snippet text={entry.snippet} query={query} />}
                  </li>
                )
              })}
            </PaletteGroup>
          ))}
        </ul>
        {search.kind !== 'done' && search.kind !== 'idle' && (
          <p className="palette-note faint" aria-hidden="true">
            {status}
          </p>
        )}
        {search.kind === 'done' && flat.length === 0 && (
          <p className="palette-note faint" aria-hidden="true">
            {status}
          </p>
        )}
      </div>
    </Dialog>
  )
}

function PaletteGroup({ name, children }: { name: string; children: ReactNode }) {
  const id = useId()
  return (
    <li role="presentation">
      <p id={id} className="palette-group label-mono" aria-hidden="true">
        {name}
      </p>
      <ul role="group" aria-labelledby={id} className="palette-group-list">
        {children}
      </ul>
    </li>
  )
}

/** The snippet with what matched marked. */
function Snippet({ text, query }: { text: string; query: string }) {
  const needle = query.trim().toLowerCase()
  const at = needle ? text.toLowerCase().indexOf(needle) : -1
  if (at === -1) return <span className="palette-snippet">{text}</span>
  return (
    <span className="palette-snippet">
      {text.slice(0, at)}
      <mark>{text.slice(at, at + needle.length)}</mark>
      {text.slice(at + needle.length)}
    </span>
  )
}

function useContentSearch(query: string): SearchState {
  const [state, setState] = useState<SearchState>({ kind: 'idle' })
  const trimmed = query.trim()

  useEffect(() => {
    if (trimmed.length < MIN_SEARCH) {
      setState({ kind: 'idle' })
      return
    }
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      setState({ kind: 'loading' })
      const response = await apiFetch(`/api/admin/search?q=${encodeURIComponent(trimmed)}`, {
        signal: controller.signal,
      }).catch(() => null)
      if (controller.signal.aborted) return
      const body = response?.ok ? await response.json().catch(() => null) : null
      if (controller.signal.aborted) return
      setState(body?.data?.hits ? { kind: 'done', hits: body.data.hits } : { kind: 'failed' })
    }, SEARCH_DELAY)
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [trimmed])

  return state
}

function fixedEntries(admin: Admin, commands: ScreenCommands | null, onRun: PaletteProps['onRun']): Entry[] {
  const { go, openPublish, collections, pages } = admin
  const action = (id: string, label: string, run: () => void, keywords?: string): Entry => ({
    id: `action-${id}`,
    group: 'Actions',
    label,
    run,
    keywords,
  })
  const screen = (view: WorkspaceView, label: string, keywords?: string): Entry => ({
    id: `screen-${label}`,
    group: 'Screens',
    label,
    keywords,
    run: () => go(view),
  })

  const actions: Entry[] = [
    commands?.saveAll && action('save', 'Save all', commands.saveAll),
    commands?.preview && action('preview', 'Show or hide the preview', commands.preview, 'draft open site live split'),
    commands?.addSection && action('add', 'Add a section here', commands.addSection, 'block new'),
    action('new-page', 'New page', () => onRun('newPage', PAGES_VIEW), 'create add'),
    action('new-post', 'New post', () => onRun('newPost', { kind: 'posts' }), 'create add write'),
    action('publish', 'Publish', () => openPublish(), 'release deploy go live'),
    action('upload', 'Upload files', () => onRun('upload', { kind: 'media' }), 'image media add'),
  ].filter((entry): entry is Entry => Boolean(entry))

  const screens: Entry[] = [
    screen(HOME_VIEW, 'Dashboard', 'home overview health status broken links'),
    screen(PAGES_VIEW, 'Pages', 'site map sections'),
    screen({ kind: 'posts' }, 'Posts', 'writing blog'),
    ...collections.map((collection) => screen({ kind: 'collection', key: collection.key }, collection.label, collection.key)),
    screen({ kind: 'media' }, 'Media', 'files images library'),
    screen({ kind: 'translations' }, 'Translations', 'russian missing stale languages'),
    screen({ kind: 'profile' }, 'Profile', 'name contact facts'),
    screen({ kind: 'theme' }, 'Theme', 'colours colors fonts'),
    screen({ kind: 'history' }, 'History', 'versions published restore'),
    screen({ kind: 'redirects' }, 'Redirects', 'old address moved url forward 301'),
    screen({ kind: 'trash' }, 'Trash', 'deleted removed restore bin pages'),
    screen({ kind: 'audit' }, 'Audit log', 'changes who when activity'),
    screen({ kind: 'account' }, 'Account', 'password two-factor sessions sign in'),
  ]

  const pageEntries: Entry[] = pages.map((page) => ({
    id: `page-${page.slug}`,
    group: 'Pages',
    label: pagePath(page.slug),
    detail: page.seo?.en?.title,
    keywords: `${page.slug} ${page.seo?.en?.title ?? ''} ${page.seo?.ru?.title ?? ''}`,
    run: () => go({ kind: 'page', slug: page.slug }),
  }))

  return [...actions, ...screens, ...pageEntries]
}

function hitEntry(admin: Admin, hit: SearchHit): Entry {
  const where = [hit.type, hit.place, hit.fieldLabel, hit.locale && hit.locale !== admin.sourceLocale ? hit.locale.toUpperCase() : null]
    .filter(Boolean)
    .join(' · ')
  return {
    id: `hit-${hit.kind}-${hit.id}`,
    group: 'Content',
    label: hit.title,
    detail: where,
    snippet: hit.snippet,
    run: () => openHit(admin, hit),
  }
}

function openHit({ go, reveal }: Admin, hit: SearchHit) {
  switch (hit.kind) {
    case 'section':
      reveal({ kind: 'section', slug: hit.parent, id: hit.id, locale: hit.locale, field: hit.field })
      return
    case 'row':
      reveal({ kind: 'row', collection: hit.parent, id: hit.id, locale: hit.locale, field: hit.field })
      return
    case 'post':
      reveal({ kind: 'post', id: hit.id, locale: hit.locale })
      return
    case 'media':
      go({ kind: 'media', id: hit.id })
  }
}
