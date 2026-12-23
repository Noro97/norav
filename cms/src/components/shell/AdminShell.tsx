'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { HOME_VIEW, PAGES_VIEW, resolveHash, sameView, viewToHash, type WorkspaceView } from '@/lib/admin-route'
import { apiFetch } from '@/lib/api-client'
import { fetchPublishPlan } from '@/lib/publish-client'
import type { PublishPlan } from '@/lib/publish-plan'
import { timeAgo } from '@/lib/format'
import {
  AdminContext,
  useAdmin,
  type Admin,
  type Boot,
  type PageSummary,
  type PublishOptions,
  revealScreen,
  type RevealTarget,
  type ScreenCommands,
} from './admin-context'
import { PublishDialog } from './PublishDialog'
import { CommandPalette } from './CommandPalette'
import { ShortcutsDialog } from './ShortcutsDialog'
import { readSingleKeys, useShortcuts, writeSingleKeys, type ShortcutName } from './shortcuts'
import { LiveStatus } from '../admin/LiveStatus'
import { ScheduleStatus } from '../admin/ScheduleStatus'
import { Brand } from '../ui/Brand'
import { ConfirmProvider, useConfirm, type ConfirmOptions } from '../ui/confirm'
import { ToastProvider, useToast } from '../ui/toast'
import { SessionGate } from '../ui/SignInDialog'
import {
  ExternalIcon,
  HistoryIcon,
  KeyboardIcon,
  MediaIcon,
  MenuIcon,
  PagesIcon,
  PaletteIcon,
  PenIcon,
  ProfileIcon,
  RowsIcon,
  SearchIcon,
  SignOutIcon,
  CloseIcon,
  DashboardIcon,
  TrashIcon,
  LogIcon,
  RedirectIcon,
  ShieldIcon,
  TranslateIcon,
} from '../ui/icons'
import { useNeedsWork } from '../translations/use-needs-work'

const LEAVE: ConfirmOptions = {
  title: 'Leave with edits not saved?',
  body: 'Some edits did not reach the server. This device keeps them, and the screen offers them back when you return.',
  confirmLabel: 'Leave',
  cancelLabel: 'Stay',
  danger: true,
}
const SITE = process.env.SITE_CANONICAL_ORIGIN

interface ShellProps {
  boot: Boot
  /** Resolves false when the server did not sign out. */
  onSignOut: () => Promise<boolean>
  children: ReactNode
}

/**
 * The frame every screen sits in, and what they share: where you are, the
 * page list, whether the drafts differ from the site, the publish dialog, and
 * the admin's own confirm, toasts and sign-in.
 */
export function AdminShell(props: ShellProps) {
  return (
    <ConfirmProvider>
      <ToastProvider>
        <Frame {...props} />
      </ToastProvider>
    </ConfirmProvider>
  )
}

function Frame({ boot, onSignOut, children }: ShellProps) {
  const confirm = useConfirm()
  const toast = useToast()
  const [view, setView] = useState<WorkspaceView>(() =>
    typeof window === 'undefined' ? HOME_VIEW : resolveHash(window.location.hash),
  )
  const [pages, setPages] = useState<PageSummary[]>(boot.pages)
  const [plan, setPlan] = useState<PublishPlan | null>(null)
  const [planError, setPlanError] = useState(false)
  const [publishing, setPublishing] = useState<PublishOptions | null>(null)
  const [navOpen, setNavOpen] = useState(false)
  const unsaved = useRef(false)
  const leaveRef = useRef(LEAVE)
  const [unsavedNow, setUnsavedNow] = useState(false)
  const flushRef = useRef<(() => Promise<boolean>) | null>(null)
  const commandsRef = useRef<ScreenCommands | null>(null)
  /** A palette action for a screen that wasn't on show: it runs once that screen offers it. */
  const pendingCommand = useRef<keyof ScreenCommands | null>(null)
  const [revealing, setRevealing] = useState<RevealTarget | null>(null)
  const [overlay, setOverlay] = useState<'palette' | 'shortcuts' | null>(null)

  const setUnsaved = useCallback((next: boolean, leave: ConfirmOptions = LEAVE) => {
    unsaved.current = next
    leaveRef.current = leave
    setUnsavedNow(next)
  }, [])

  const setFlush = useCallback((flush: (() => Promise<boolean>) | null) => {
    flushRef.current = flush
  }, [])

  const setCommands = useCallback((commands: ScreenCommands | null) => {
    commandsRef.current = commands
    const pending = pendingCommand.current
    const run = pending ? commands?.[pending] : undefined
    if (!run) return
    pendingCommand.current = null
    window.setTimeout(run, 0)
  }, [])

  // Read synchronously by `go` and Back, so neither runs a side effect inside
  // a state updater (which React may call twice).
  const viewRef = useRef(view)

  const show = useCallback((next: WorkspaceView) => {
    viewRef.current = next
    unsaved.current = false
    setView(next)
  }, [])

  // Leaving saves first; only what still didn't save is worth a question.
  const mayLeave = useCallback(async () => {
    if (!unsaved.current) return true
    const flush = flushRef.current
    if (flush && (await flush().catch(() => false))) return true
    return confirm(leaveRef.current)
  }, [confirm])

  const navigate = useCallback(
    async (next: WorkspaceView) => {
      setNavOpen(false)
      if (sameView(viewRef.current, next)) return true
      if (!(await mayLeave())) return false
      window.history.pushState(null, '', viewToHash(next))
      show(next)
      return true
    },
    [show, mayLeave],
  )
  const go = useCallback((next: WorkspaceView) => void navigate(next), [navigate])

  const reveal = useCallback(
    (target: RevealTarget) => {
      void navigate(revealScreen(target)).then((moved) => {
        if (moved) setRevealing(target)
      })
    },
    [navigate],
  )
  const revealed = useCallback(() => setRevealing(null), [])

  /** Runs a screen's command, moving to the screen that has it first when this one doesn't. */
  const runCommand = useCallback(
    (name: keyof ScreenCommands, home?: WorkspaceView) => {
      const run = commandsRef.current?.[name]
      if (run) {
        run()
        return
      }
      if (!home) return
      pendingCommand.current = name
      void navigate(home).then((moved) => {
        if (!moved) pendingCommand.current = null
      })
    },
    [navigate],
  )

  // The address follows the screen, and Back follows the address.
  useEffect(() => {
    if (!window.location.hash) window.history.replaceState(null, '', viewToHash(viewRef.current))
    async function onPop() {
      const next = resolveHash(window.location.hash)
      if (sameView(viewRef.current, next)) return
      if (!(await mayLeave())) {
        window.history.pushState(null, '', viewToHash(viewRef.current))
        return
      }
      show(next)
    }
    const listener = () => void onPop()
    window.addEventListener('popstate', listener)
    return () => window.removeEventListener('popstate', listener)
  }, [show, mayLeave])

  useEffect(() => {
    function onBeforeUnload(event: BeforeUnloadEvent) {
      if (unsaved.current) event.preventDefault()
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [])

  const refreshPlan = useCallback(async ({ ask = false }: { ask?: boolean } = {}) => {
    const next = await fetchPublishPlan({ quiet: !ask })
    setPlanError(!next)
    if (next) setPlan(next)
  }, [])

  useEffect(() => {
    void refreshPlan()
    const onFocus = () => void refreshPlan()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [refreshPlan])

  // One failure notice at a time: a reload after every save would stack them.
  const pagesFailure = useRef<number | null>(null)
  const reloadPages = useCallback(async () => {
    const response = await apiFetch('/api/admin/pages').catch(() => null)
    const body = response?.ok ? await response.json().catch(() => null) : null
    if (body?.data?.pages) {
      setPages(body.data.pages)
      if (pagesFailure.current !== null) toast.dismiss(pagesFailure.current)
      pagesFailure.current = null
      return
    }
    if (pagesFailure.current !== null) return
    pagesFailure.current = toast.show({
      kind: 'err',
      message: 'The list of pages did not refresh, so it may be out of date.',
      action: {
        label: 'Try again',
        run: () => {
          pagesFailure.current = null
          return reloadPagesRef.current()
        },
      },
    })
  }, [toast])
  const reloadPagesRef = useRef(reloadPages)
  useEffect(() => {
    reloadPagesRef.current = reloadPages
  }, [reloadPages])

  const signOut = useCallback(async () => {
    if (await onSignOut()) return
    toast.show({
      kind: 'err',
      message: 'Sign-out did not reach the server, so this browser is still signed in.',
      action: { label: 'Try again', run: () => void onSignOut() },
    })
  }, [onSignOut, toast])

  const openPublish = useCallback((options?: PublishOptions) => setPublishing(options ?? {}), [])

  const onShortcut = useCallback(
    (name: ShortcutName) => {
      switch (name) {
        case 'palette':
          setOverlay('palette')
          return
        case 'help':
          setOverlay('shortcuts')
          return
        case 'publish':
          openPublish()
          return
        default:
          runCommand(name)
      }
    },
    [openPublish, runCommand],
  )
  // Read after mount: the server render has no storage to read.
  const [singleKeys, setSingleKeys] = useState(true)
  useEffect(() => setSingleKeys(readSingleKeys()), [])
  const changeSingleKeys = useCallback((on: boolean) => {
    writeSingleKeys(on)
    setSingleKeys(on)
  }, [])
  useShortcuts(onShortcut, overlay === null && publishing === null, singleKeys)

  const admin = useMemo<Admin>(
    () => ({
      ...boot,
      pages,
      userEmail: boot.user.email,
      environment: boot.user.environment,
      view,
      go,
      signOut: () => void signOut(),
      reloadPages,
      plan,
      planError,
      refreshPlan,
      openPublish,
      setUnsaved,
      setFlush,
      setCommands,
      run: runCommand,
      reveal,
      revealing,
      revealed,
    }),
    [
      boot,
      pages,
      view,
      go,
      signOut,
      reloadPages,
      plan,
      planError,
      refreshPlan,
      openPublish,
      setUnsaved,
      setFlush,
      setCommands,
      runCommand,
      reveal,
      revealing,
      revealed,
    ],
  )

  return (
    <AdminContext.Provider value={admin}>
      <a className="skip-link" href="#main">
        Skip to the editor
      </a>
      <div className="app">
        <div className="app-bar">
          <button type="button" className="icon-btn" aria-label="Open navigation" onClick={() => setNavOpen(true)}>
            <MenuIcon size={20} />
          </button>
          <Brand />
          <span className="flex-1" />
          <button type="button" className="icon-btn" aria-label="Find or do (⌘K)" onClick={() => setOverlay('palette')}>
            <SearchIcon size={18} />
          </button>
          <LiveStatus compact />
          <ScheduleStatus compact />
          <PublishButton plan={plan} onOpen={() => openPublish()} compact />
        </div>

        {navOpen && <div className="nav-scrim" onClick={() => setNavOpen(false)} aria-hidden="true" />}
        <Navigation
          open={navOpen}
          onClose={() => setNavOpen(false)}
          onFind={() => setOverlay('palette')}
          onShortcuts={() => setOverlay('shortcuts')}
        />

        <main className="app-main" id="main" tabIndex={-1}>
          {children}
        </main>
      </div>
      <SessionGate email={boot.user.email} />

      {overlay === 'palette' && (
        <CommandPalette
          commands={commandsRef.current}
          onRun={(name, home) => runCommand(name, home)}
          onClose={() => setOverlay(null)}
        />
      )}
      {overlay === 'shortcuts' && (
        <ShortcutsDialog singleKeys={singleKeys} onSingleKeys={changeSingleKeys} onClose={() => setOverlay(null)} />
      )}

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

interface NavigationProps {
  open: boolean
  onClose: () => void
  onFind: () => void
  onShortcuts: () => void
}

function Navigation({ open, onClose, onFind, onShortcuts }: NavigationProps) {
  const { view, go, collections, plan, planError, refreshPlan, openPublish, userEmail, environment, signOut } = useAdmin()
  // Read again whenever the plan is: a save, a publish or coming back to the tab.
  const needsWork = useNeedsWork(plan)

  const item = (target: WorkspaceView, label: string, icon: ReactNode, current: boolean, extra?: ReactNode) => (
    <button
      key={label}
      type="button"
      className="nav-item"
      aria-current={current ? 'page' : undefined}
      onClick={() => go(target)}
    >
      {icon}
      <span className="row-name">{label}</span>
      {extra}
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

      <button type="button" className="nav-find" onClick={onFind}>
        <SearchIcon />
        <span className="row-name">Find or do</span>
        <kbd className="kbd">⌘K</kbd>
      </button>

      <div className="nav-group">{item(HOME_VIEW, 'Dashboard', <DashboardIcon />, view.kind === 'dashboard')}</div>

      <div className="nav-group">
        <p className="nav-group-title label-mono">Content</p>
        {item(PAGES_VIEW, 'Pages', <PagesIcon />, view.kind === 'page')}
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
        {item(
          { kind: 'translations' },
          'Translations',
          <TranslateIcon />,
          view.kind === 'translations',
          needsWork ? (
            <span className="nav-count" title={`${needsWork} ${needsWork === 1 ? 'translation needs' : 'translations need'} work`}>
              {needsWork}
              <span className="sr-only">{needsWork === 1 ? ' needs work' : ' need work'}</span>
            </span>
          ) : null,
        )}
      </div>

      <div className="nav-group">
        <p className="nav-group-title label-mono">Site</p>
        {item({ kind: 'profile' }, 'Profile', <ProfileIcon />, view.kind === 'profile')}
        {item({ kind: 'theme' }, 'Theme', <PaletteIcon />, view.kind === 'theme')}
        {item({ kind: 'redirects' }, 'Redirects', <RedirectIcon />, view.kind === 'redirects')}
        {item({ kind: 'history' }, 'History', <HistoryIcon />, view.kind === 'history')}
        {item({ kind: 'trash' }, 'Trash', <TrashIcon />, view.kind === 'trash')}
        {item({ kind: 'audit' }, 'Audit log', <LogIcon />, view.kind === 'audit')}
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
        <SiteStatus plan={plan} failed={planError} onRetry={() => void refreshPlan({ ask: true })} onPublish={() => openPublish()} />
        <div className="mt-3 flex items-center gap-2 pl-2.5">
          <button
            type="button"
            className="nav-account"
            aria-current={view.kind === 'account' ? 'page' : undefined}
            aria-label={`Account, ${userEmail}`}
            title="Account: password, two-factor sign-in and sessions"
            onClick={() => go({ kind: 'account' })}
          >
            <ShieldIcon />
            <span className="min-w-0 flex-1 truncate">{userEmail}</span>
          </button>
          <button type="button" className="icon-btn" aria-label="Keyboard shortcuts" title="Keyboard shortcuts (?)" onClick={onShortcuts}>
            <KeyboardIcon />
          </button>
          <button type="button" className="icon-btn" aria-label="Sign out" title="Sign out" onClick={signOut}>
            <SignOutIcon />
          </button>
        </div>
      </div>
    </nav>
  )
}

/** Is the site what the drafts say? Green for what is live, the button for what isn't yet. */
function SiteStatus({
  plan,
  failed,
  onRetry,
  onPublish,
}: {
  plan: PublishPlan | null
  failed: boolean
  onRetry: () => void
  onPublish: () => void
}) {
  if (failed) {
    return (
      <div className="site-status" role="alert">
        <div className="flex items-center gap-2.5">
          <span className="dot dot-danger" aria-hidden="true" />
          <strong className="text-tertiary-fg" style={{ fontSize: '0.9375rem' }}>
            Status unknown
          </strong>
        </div>
        <p className="m-0 muted" style={{ fontSize: '0.8125rem', lineHeight: 1.45 }}>
          The admin could not read what is live, so what it showed may be out of date.
        </p>
        <button type="button" className="btn btn-outline btn-block" onClick={onRetry}>
          Try again
        </button>
      </div>
    )
  }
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
      <ScheduleStatus />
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
