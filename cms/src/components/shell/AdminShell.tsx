'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { hashToView, HOME_VIEW, sameView, viewToHash, type WorkspaceView } from '@/lib/admin-route'
import { fetchPublishPlan } from '@/lib/publish-client'
import type { PublishPlan } from '@/lib/publish-plan'
import { timeAgo } from '@/lib/format'
import { AdminContext, useAdmin, type Admin, type Boot, type PageSummary, type PublishOptions } from './admin-context'
import { PublishDialog } from './PublishDialog'
import { LiveStatus } from '../admin/LiveStatus'
import { Brand } from '../ui/Brand'
import {
  ExternalIcon,
  HistoryIcon,
  MediaIcon,
  MenuIcon,
  PagesIcon,
  PaletteIcon,
  PenIcon,
  ProfileIcon,
  RowsIcon,
  SignOutIcon,
  CloseIcon,
} from '../ui/icons'

const LEAVE = 'This screen has unsaved edits. Leave without saving them?'
const SITE = process.env.SITE_CANONICAL_ORIGIN

/**
 * The frame every screen sits in, and what they share: where you are, the
 * page list, whether the drafts differ from the site, and the publish dialog.
 */
export function AdminShell({
  boot,
  onSignOut,
  children,
}: {
  boot: Boot
  onSignOut: () => void
  children: ReactNode
}) {
  const [view, setView] = useState<WorkspaceView>(() =>
    typeof window === 'undefined' ? HOME_VIEW : (hashToView(window.location.hash) ?? HOME_VIEW),
  )
  const [pages, setPages] = useState<PageSummary[]>(boot.pages)
  const [plan, setPlan] = useState<PublishPlan | null>(null)
  const [publishing, setPublishing] = useState<PublishOptions | null>(null)
  const [navOpen, setNavOpen] = useState(false)
  const unsaved = useRef(false)
  const [unsavedNow, setUnsavedNow] = useState(false)

  const setUnsaved = useCallback((next: boolean) => {
    unsaved.current = next
    setUnsavedNow(next)
  }, [])

  // Read synchronously by `go` and Back, so neither runs a side effect inside
  // a state updater (which React may call twice).
  const viewRef = useRef(view)

  const show = useCallback((next: WorkspaceView) => {
    viewRef.current = next
    unsaved.current = false
    setView(next)
  }, [])

  const go = useCallback(
    (next: WorkspaceView) => {
      setNavOpen(false)
      if (sameView(viewRef.current, next)) return
      if (unsaved.current && !window.confirm(LEAVE)) return
      window.history.pushState(null, '', viewToHash(next))
      show(next)
    },
    [show],
  )

  // The address follows the screen, and Back follows the address.
  useEffect(() => {
    if (!window.location.hash) window.history.replaceState(null, '', viewToHash(viewRef.current))
    function onPop() {
      const next = hashToView(window.location.hash) ?? HOME_VIEW
      if (sameView(viewRef.current, next)) return
      if (unsaved.current && !window.confirm(LEAVE)) {
        window.history.pushState(null, '', viewToHash(viewRef.current))
        return
      }
      show(next)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [show])

  useEffect(() => {
    function onBeforeUnload(event: BeforeUnloadEvent) {
      if (unsaved.current) event.preventDefault()
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [])

  const refreshPlan = useCallback(async () => {
    const next = await fetchPublishPlan()
    if (next) setPlan(next)
  }, [])

  useEffect(() => {
    void refreshPlan()
    const onFocus = () => void refreshPlan()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [refreshPlan])

  const reloadPages = useCallback(async () => {
    const response = await fetch('/api/admin/pages')
    if (!response.ok) return
    const body = await response.json()
    setPages(body.data.pages)
  }, [])

  const openPublish = useCallback((options?: PublishOptions) => setPublishing(options ?? {}), [])

  const admin = useMemo<Admin>(
    () => ({
      ...boot,
      pages,
      userEmail: boot.user.email,
      environment: boot.user.environment,
      view,
      go,
      signOut: onSignOut,
      reloadPages,
      plan,
      refreshPlan,
      openPublish,
      setUnsaved,
    }),
    [boot, pages, view, go, onSignOut, reloadPages, plan, refreshPlan, openPublish, setUnsaved],
  )

  return (
    <AdminContext.Provider value={admin}>
      <div className="app">
        <div className="app-bar">
          <button type="button" className="icon-btn" aria-label="Open navigation" onClick={() => setNavOpen(true)}>
            <MenuIcon size={20} />
          </button>
          <Brand />
          <span className="flex-1" />
          <LiveStatus compact />
          <PublishButton plan={plan} onOpen={() => openPublish()} compact />
        </div>

        {navOpen && <div className="nav-scrim" onClick={() => setNavOpen(false)} aria-hidden="true" />}
        <Navigation open={navOpen} onClose={() => setNavOpen(false)} />

        <main className="app-main" id="main">
          {children}
        </main>
      </div>

      {publishing && (
        <PublishDialog
          unsaved={unsavedNow}
          notice={publishing.notice}
          prepare={publishing.prepare}
          onClose={() => setPublishing(null)}
          onPublished={() => {
            void refreshPlan()
            void reloadPages()
          }}
        />
      )}
    </AdminContext.Provider>
  )
}

function Navigation({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { view, go, collections, plan, openPublish, userEmail, environment, signOut } = useAdmin()

  const item = (target: WorkspaceView, label: string, icon: ReactNode, current: boolean) => (
    <button
      key={label}
      type="button"
      className="nav-item"
      aria-current={current ? 'page' : undefined}
      onClick={() => go(target)}
    >
      {icon}
      <span className="row-name">{label}</span>
    </button>
  )

  return (
    <nav className="app-nav" aria-label="Admin" data-open={open}>
      <div className="flex items-center justify-between gap-2 px-2.5">
        <Brand />
        <button type="button" className="icon-btn min-[900px]:hidden" aria-label="Close navigation" onClick={onClose}>
          <CloseIcon size={18} />
        </button>
      </div>

      <div className="nav-group">
        <p className="nav-group-title label-mono">Content</p>
        {item(HOME_VIEW, 'Pages', <PagesIcon />, view.kind === 'page')}
        {item({ kind: 'posts' }, 'Posts', <PenIcon />, view.kind === 'posts')}
        {collections.map((collection) =>
          item(
            { kind: 'collection', key: collection.key },
            collection.label,
            collection.key === 'navigation' ? <MenuIcon /> : <RowsIcon />,
            view.kind === 'collection' && view.key === collection.key,
          ),
        )}
        {item({ kind: 'media' }, 'Media', <MediaIcon />, view.kind === 'media')}
      </div>

      <div className="nav-group">
        <p className="nav-group-title label-mono">Site</p>
        {item({ kind: 'profile' }, 'Profile', <ProfileIcon />, view.kind === 'profile')}
        {item({ kind: 'theme' }, 'Theme', <PaletteIcon />, view.kind === 'theme')}
        {item({ kind: 'history' }, 'History', <HistoryIcon />, view.kind === 'history')}
        {SITE && (
          <a className="nav-item" href={SITE} target="_blank" rel="noopener noreferrer">
            <ExternalIcon />
            <span className="row-name">{SITE.replace(/^https?:\/\//, '')}</span>
          </a>
        )}
      </div>

      <div className="mt-auto pt-6">
        {environment?.writingToSharedDataFromElsewhere && (
          <p className="env-warning" role="status">
            <strong>{environment.target === 'preview' ? 'Preview build.' : 'Local build.'}</strong> Edits here change
            the live site.
          </p>
        )}
        <SiteStatus plan={plan} onPublish={() => openPublish()} />
        <div className="mt-3 flex items-center gap-2 pl-2.5">
          <span className="faint min-w-0 flex-1 truncate" style={{ fontSize: '0.8125rem' }} title={userEmail}>
            {userEmail}
          </span>
          <button type="button" className="icon-btn" aria-label="Sign out" title="Sign out" onClick={signOut}>
            <SignOutIcon />
          </button>
        </div>
      </div>
    </nav>
  )
}

/** Is the site what the drafts say? Green for what is live, the button for what isn't yet. */
function SiteStatus({ plan, onPublish }: { plan: PublishPlan | null; onPublish: () => void }) {
  if (!plan) {
    return (
      <div className="site-status" aria-busy="true">
        <div className="skeleton" style={{ height: 18, width: '70%' }} />
        <div className="skeleton" style={{ height: 40 }} />
      </div>
    )
  }

  const changes = plan.areas.length
  return (
    <div className="site-status">
      <div className="flex items-center gap-2.5">
        <span className={`dot ${plan.live ? '' : 'dot-off'}`} aria-hidden="true" />
        <strong className="text-tertiary-fg" style={{ fontSize: '0.9375rem' }}>
          {plan.live ? 'Live' : 'Not published'}
        </strong>
        {plan.live && (
          <span className="mono faint ml-auto" title={plan.live.publishedAt}>
            v{plan.live.version} · {timeAgo(plan.live.publishedAt)}
          </span>
        )}
      </div>
      <p className="m-0 muted" style={{ fontSize: '0.8125rem', lineHeight: 1.45 }}>
        {plan.problems.length > 0
          ? `${plan.problems.length} ${plan.problems.length === 1 ? 'problem stops' : 'problems stop'} the next publish.`
          : plan.unchanged
            ? 'The site shows the drafts exactly.'
            : plan.live?.restoredFrom != null
              ? `The site shows a restore of v${plan.live.restoredFrom}.`
              : `Unpublished changes in ${changes} ${changes === 1 ? 'place' : 'places'}.`}
      </p>
      <LiveStatus />
      <PublishButton plan={plan} onOpen={onPublish} />
    </div>
  )
}

function PublishButton({
  plan,
  onOpen,
  compact,
}: {
  plan: PublishPlan | null
  onOpen: () => void
  compact?: boolean
}) {
  const pending = Boolean(plan && !plan.unchanged)
  if (compact && !pending) return null
  return (
    <button
      type="button"
      className={`btn ${pending ? 'btn-primary' : 'btn-outline'} ${compact ? 'btn-sm' : 'btn-block'}`}
      onClick={onOpen}
      disabled={!plan}
    >
      {pending ? (plan && plan.problems.length > 0 ? 'Review problems' : 'Publish') : 'Up to date'}
    </button>
  )
}
