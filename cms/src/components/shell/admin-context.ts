'use client'

import { createContext, useContext, useEffect, type ReactNode } from 'react'
import type { Locale, SerializedBlockDefinition, SerializedCollectionDefinition } from '@norav/content-schema'
import type { RevealTarget, WorkspaceView } from '@/lib/admin-route'
import type { EnvironmentInfo } from '@/lib/environment'
import type { PublishPlan } from '@/lib/publish-plan'
import type { ConfirmOptions } from '../ui/confirm-context'

export interface PageSummary {
  id: string
  slug: string
  status: string
  /** Per locale: { en: { title, description, ogImage, ogImageAlt }, ru: {...} }. */
  seo: Record<string, { title?: string; description?: string; ogImage?: string; ogImageAlt?: string }>
  blocks: number
  /** Menu entries that link here — each one stops a delete until it goes too. */
  menuItems: number
  /** Edited since the last publish — work that is saved but not on the site. */
  changed: boolean
  /** The address search should count as this page's; empty for its own. */
  canonical: string
  /** Search engines are asked not to list it. */
  noindex: boolean
  /** Listed in the sitemap (when it is listed at all). */
  inSitemap: boolean
}

/** What the app loads once, before any screen. */
export interface Boot {
  user: { email: string; environment?: EnvironmentInfo }
  pages: PageSummary[]
  definitions: SerializedBlockDefinition[]
  collections: SerializedCollectionDefinition[]
  locales: Locale[]
  sourceLocale: Locale
}

export interface PublishOptions {
  /** Runs once the reader confirms, before the publish: a draft post saved as published. */
  prepare?: () => Promise<boolean>
  /** A line the dialog shows above the changes. */
  notice?: ReactNode
}

/**
 * What the screen on show can do from a key or the palette. Each screen
 * registers its own; a command it doesn't have is simply not offered.
 */
export interface ScreenCommands {
  saveAll?: () => void
  preview?: () => void
  addSection?: () => void
  nextSection?: () => void
  previousSection?: () => void
  newPage?: () => void
  newPost?: () => void
  upload?: () => void
}

export interface Admin extends Omit<Boot, 'user'> {
  userEmail: string
  environment?: EnvironmentInfo
  view: WorkspaceView
  /** Moves to another screen, asking first if this one has unsaved edits. */
  go: (next: WorkspaceView) => void
  signOut: () => void
  reloadPages: () => Promise<void>
  /** What publishing would do now. Null until it has been read. */
  plan: PublishPlan | null
  /** The last read of the plan failed: what `plan` says may be out of date. */
  planError: boolean
  /** `ask` when the person asked for it: then an expired session offers to sign in. */
  refreshPlan: (options?: { ask?: boolean }) => Promise<void>
  openPublish: (options?: PublishOptions) => void
  /** `leave` is what leaving asks, for a screen whose loss isn't an edit this device keeps. */
  setUnsaved: (unsaved: boolean, leave?: ConfirmOptions) => void
  /** How the shell saves this screen before leaving it; resolves true when nothing is left unsaved. */
  setFlush: (flush: (() => Promise<boolean>) | null) => void
  setCommands: (commands: ScreenCommands | null) => void
  /** Runs a screen's command, going to `home` first when the screen on show doesn't have it. */
  run: (name: keyof ScreenCommands, home?: WorkspaceView) => void
  /** Goes to a section or a row and opens the field, for a search hit. */
  reveal: (target: RevealTarget) => void
  /** The reveal waiting for its screen to take it. */
  revealing: RevealTarget | null
  /** The screen took the reveal. */
  revealed: () => void
}

export const AdminContext = createContext<Admin | null>(null)

export function useAdmin(): Admin {
  const admin = useContext(AdminContext)
  if (!admin) throw new Error('useAdmin outside the admin shell')
  return admin
}

/**
 * Tells the shell this screen holds edits that aren't saved. Leaving saves
 * them first with `flush`, and asks only when that leaves something unsaved:
 * whether to leave edits this device keeps, or `leave` for anything else.
 */
export function useUnsaved(unsaved: boolean, flush?: () => Promise<boolean>, leave?: ConfirmOptions) {
  const { setUnsaved, setFlush } = useAdmin()
  useEffect(() => {
    setUnsaved(unsaved, leave)
    return () => setUnsaved(false)
  }, [unsaved, leave, setUnsaved])
  useEffect(() => {
    if (!flush) return
    setFlush(flush)
    return () => setFlush(null)
  }, [flush, setFlush])
}

/** Offers the screen's commands to the palette and the shortcuts while it is on show. */
export function useScreenCommands(commands: ScreenCommands) {
  const { setCommands } = useAdmin()
  useEffect(() => {
    setCommands(commands)
    return () => setCommands(null)
  }, [commands, setCommands])
}

export { pagePath } from '@/lib/pages'
export { revealScreen, type RevealTarget } from '@/lib/admin-route'
