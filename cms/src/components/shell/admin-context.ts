'use client'

import { createContext, useContext, useEffect, type ReactNode } from 'react'
import type { Locale, SerializedBlockDefinition, SerializedCollectionDefinition } from '@norav/content-schema'
import type { WorkspaceView } from '@/lib/admin-route'
import { ROOT_SLUG } from '@/lib/pages'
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
}

export const AdminContext = createContext<Admin | null>(null)

export function useAdmin(): Admin {
  const admin = useContext(AdminContext)
  if (!admin) throw new Error('useAdmin outside the admin shell')
  return admin
}

/** Tells the shell this screen holds edits that aren't saved, so leaving asks first. */
export function useUnsaved(unsaved: boolean) {
  const { setUnsaved } = useAdmin()
  useEffect(() => {
    setUnsaved(unsaved)
    return () => setUnsaved(false)
  }, [unsaved, setUnsaved])
}

export function pagePath(slug: string): string {
  return slug === ROOT_SLUG ? '/' : `/${slug}`
}
