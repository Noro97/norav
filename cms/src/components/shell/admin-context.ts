'use client'

import { createContext, useContext, useEffect, type ReactNode } from 'react'
import type { Locale, SerializedBlockDefinition, SerializedCollectionDefinition } from '@norav/content-schema'
import type { WorkspaceView } from '@/lib/admin-route'
import type { EnvironmentInfo } from '@/lib/environment'
import type { PublishPlan } from '@/lib/publish-plan'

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
 * Where a search hit, the palette or the Translations screen sends the editor:
 * a section or a row and a field in it, a post, a page's search listing or
 * the profile, in a language.
 */
export type RevealTarget =
  | { kind: 'section'; slug: string; id: string; locale?: Locale; field?: string }
  | { kind: 'row'; collection: string; id: string; locale?: Locale; field?: string }
  | { kind: 'post'; id: string; locale?: Locale }
  | { kind: 'seo'; slug: string; locale?: Locale }
  | { kind: 'profile'; locale?: Locale }

/** The screen a reveal opens. */
export function revealScreen(target: RevealTarget): WorkspaceView {
  switch (target.kind) {
    case 'section':
    case 'seo':
      return { kind: 'page', slug: target.slug }
    case 'row':
      return { kind: 'collection', key: target.collection }
    case 'post':
      return { kind: 'posts', id: target.id }
    case 'profile':
      return { kind: 'profile' }
  }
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
  refreshPlan: () => Promise<void>
  openPublish: (options?: PublishOptions) => void
  setUnsaved: (unsaved: boolean) => void
  /** How the shell saves this screen before leaving it; resolves true when nothing is left unsaved. */
  setFlush: (flush: (() => Promise<boolean>) | null) => void
  setCommands: (commands: ScreenCommands | null) => void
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
 * them first with `flush`, and asks only when that leaves something unsaved.
 */
export function useUnsaved(unsaved: boolean, flush?: () => Promise<boolean>) {
  const { setUnsaved, setFlush } = useAdmin()
  useEffect(() => {
    setUnsaved(unsaved)
    return () => setUnsaved(false)
  }, [unsaved, setUnsaved])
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
