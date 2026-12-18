import type { ReactNode } from 'react'
import type { SerializedBlockDefinition } from '@norav/content-schema'
import { AdminContext, type Admin, type PageSummary } from '@/components/shell/admin-context'
import { ConfirmProvider } from '@/components/ui/confirm'
import { ToastProvider } from '@/components/ui/toast'

/** A page as the shell's list holds it. */
export function pageSummary(slug: string, overrides: Partial<PageSummary> = {}): PageSummary {
  return {
    id: `page-${slug}`,
    slug,
    status: 'published',
    seo: {},
    blocks: 0,
    menuItems: 0,
    changed: false,
    canonical: '',
    noindex: false,
    inSitemap: true,
    ...overrides,
  }
}

/** A section type with one text field and one setting, enough for the editor's paths. */
export const NOTE_BLOCK: SerializedBlockDefinition = {
  type: 'note',
  label: 'Note',
  tier: 2,
  description: 'A short note.',
  group: 'Text',
  singleton: false,
  form: [
    { field: 'title', label: 'Title', control: 'text' },
    { field: 'body', label: 'Body', control: 'textarea' },
  ],
  defaults: { content: { title: '', body: '' }, settings: {} },
}

/** What the shell hands every screen, with nothing wired: tests override the parts they watch. */
export function fakeAdmin(overrides: Partial<Admin> = {}): Admin {
  return {
    userEmail: 'editor@example.test',
    pages: [pageSummary('home')],
    definitions: [NOTE_BLOCK],
    collections: [],
    locales: ['en', 'ru'],
    sourceLocale: 'en',
    view: { kind: 'page', slug: 'home' },
    go: () => undefined,
    signOut: () => undefined,
    reloadPages: async () => undefined,
    plan: null,
    planError: false,
    refreshPlan: async () => undefined,
    openPublish: () => undefined,
    setUnsaved: () => undefined,
    setFlush: () => undefined,
    setCommands: () => undefined,
    run: () => undefined,
    reveal: () => undefined,
    revealing: null,
    revealed: () => undefined,
    ...overrides,
  }
}

/** The providers a screen expects from the shell: confirm, toasts and the admin context. */
export function Shell({ admin, children }: { admin: Admin; children: ReactNode }) {
  return (
    <ConfirmProvider>
      <ToastProvider>
        <AdminContext.Provider value={admin}>{children}</AdminContext.Provider>
      </ToastProvider>
    </ConfirmProvider>
  )
}

export interface Call {
  method: string
  url: string
  body: unknown
}

/**
 * A `fetch` that answers from a table of handlers and records every call, so a
 * test can say what the server held and then read what the editor sent.
 */
export function fakeServer(handle: (call: Call) => { status?: number; body: unknown } | undefined) {
  const calls: Call[] = []
  const fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const call: Call = {
      method: init?.method ?? 'GET',
      url: String(input),
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
    }
    calls.push(call)
    const answer = handle(call) ?? { status: 404, body: { error: { code: 'not_found', message: 'Not in the test.' } } }
    return new Response(JSON.stringify(answer.body), {
      status: answer.status ?? 200,
      headers: { 'Content-Type': 'application/json' },
    })
  }
  return { fetch, calls }
}

/**
 * A `localStorage` that lives in memory. Newer Node versions put their own
 * storage on the global, over jsdom's, and it is missing without a file, so a
 * test that keeps drafts on the device stubs this in.
 */
export function memoryStorage(): Storage {
  const items = new Map<string, string>()
  return {
    get length() {
      return items.size
    },
    key: (index) => [...items.keys()][index] ?? null,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, String(value)),
    removeItem: (key) => void items.delete(key),
    clear: () => items.clear(),
  }
}
