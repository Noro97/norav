import { createContext, lazy, startTransition, Suspense, use, useContext, useEffect, useMemo, useState, type ComponentType } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router'
import { readPath } from './routing'
import { resolveContentLinks } from './links'
import type { Locale, Snapshot, SnapshotPage } from '@norav/content-schema'
import { isSummary } from '@norav/content-schema/content-split'
import { bakedSnapshots, findBlock, findBlockById } from './index'
import { bakedPage, loadBakedPage, withPage } from './baked'
import { setCurrentSnapshots } from './current'
import { applyTheme } from './theme'
import type { PreviewNoticesProps } from './PreviewNotices'
import type { PreviewEmbedProps } from './embed/PreviewEmbed'

/**
 * Serves the published content to the tree, and quietly catches up with the CMS.
 *
 * The baked snapshot renders immediately. Once the page is idle the provider
 * asks the CMS for its manifest; if a newer version has been published since
 * this bundle was built, it swaps the content in without a redeploy.
 *
 * Those updates are transitions. An urgent one that reaches a section still waiting
 * for its chunk makes React throw away that section's prerendered HTML.
 *
 * The baked copy holds the page the reader is on whole and every other page as a
 * summary (src/content/baked.ts). Moving to another page waits for its chunk: the move
 * is a transition (BrowserRouter makes every navigation one), so the page the reader is
 * on stays until the next one can be drawn whole. Pointing at a link fetches it ahead
 * (useRouterLinks).
 */

interface ContentValue {
 snapshot: Snapshot
 locale: Locale
  /** True while a newer published version is being fetched. */
  isRefreshing: boolean
  /** Looking at a draft, not at what the site publishes. */
  isPreview: boolean
}

const ContentContext = createContext<ContentValue | null>(null)

/**
 * The preview's badge and its refusal, fetched only when a preview is open. A
 * chunk that fails to load (a tab older than the deploy) shows no badge rather
 * than taking the page down with it.
 */
const PreviewNotices = lazy<ComponentType<PreviewNoticesProps>>(() =>
  import('./PreviewNotices').catch(() => ({ default: () => null })),
)

/** The preview framed beside the CMS's editor: only with a key, only in a frame. A chunk that fails to load leaves the published page. */
const PreviewEmbed = lazy<ComponentType<PreviewEmbedProps>>(() => import('./embed/PreviewEmbed').catch(() => ({ default: () => null })))

/**
 * Where the published content comes from.
 *
 * In development the local CMS is assumed, so `npm run dev` picks up whatever
 * was published a moment ago without anyone having to remember an env var. In
 * production the origin must be set explicitly — a build that silently talked
 * to localhost would ship a site that never updates.
 */
const DEV_CMS_URL = 'http://localhost:3300'

export function cmsOrigin(): string | undefined {
 const configured = import.meta.env.VITE_CMS_URL
 const origin = configured ?? (import.meta.env.DEV ? DEV_CMS_URL : undefined)
 return origin?.replace(/\/$/, '')
}

/**
 * The preview key, if this page was opened with one.
 *
 * Carried in the fragment rather than the query, because a fragment is never
 * sent to a server: the key stays out of access logs, out of `Referer` headers
 * on every outbound link, and out of any analytics that records the path.
 *
 * Read once, from the address the visitor arrived on. A preview is a way of
 * looking at a draft, not a mode the site remembers — reload without the key
 * and you are back on what is published, which is what you want when the point
 * is to check what everyone else sees. A link the app follows carries the
 * fragment to the next page (`useRouterLinks`), so a reload there still shows
 * the draft.
 */
export function previewToken(): string | null {
 if (typeof window === 'undefined') return null
 return new URLSearchParams(window.location.hash.replace(/^#/, '')).get('preview')
}

/** What the CMS says when it will not render a draft. */
export interface PreviewRefusal {
 message: string
 fields: { page: string; block: string; locale: string; path: string; message: string }[]
}

export async function fetchPreview(baseUrl: string, locale: Locale, token: string): Promise<Snapshot> {
 const response = await fetch(
    `${baseUrl}/api/public/preview?locale=${locale}`,
    { cache: 'no-store', headers: { Authorization: `Bearer ${token}` } },
  )
 if (!response.ok) {
 // The CMS explains itself — an expired key, or a draft that does not
 // validate. Throwing the status alone turned every one of those into the
 // site quietly falling back to published content, which then renders a 404
 // for the page being previewed. The reader is the person who pressed
 // Preview; they should be told which field is wrong, not shown a wrong
 // answer.
 const body = (await response.json().catch(() => null)) as
      | { error?: { message?: string; fields?: PreviewRefusal['fields'] } }
      | null
 const refusal: PreviewRefusal = {
 message: body?.error?.message ?? `The CMS answered ${response.status}.`,
 fields: body?.error?.fields ?? [],
    }
 throw Object.assign(new Error(refusal.message), { refusal })
  }
 return (await response.json()) as Snapshot
}

/** What the manifest says is live: a version number, and what it contains. */
interface Manifest {
 version: number
 checksum: string
}

/**
 * Where one locale of a publication lives.
 *
 * The checksum is in the address, not only the version. The CMS serves this
 * document as immutable, and a version number is only unique within one
 * database: a laptop that recreates its embedded database counts from one
 * again, so "v=36" comes round a second time with different content — and a
 * browser told the first was immutable keeps serving it, reload or not. The
 * checksum is what actually changes, so it is what the cache is keyed on.
 */
export function contentUrl(baseUrl: string, locale: Locale, manifest: Manifest): string {
 return `${baseUrl}/api/public/content?locale=${locale}&v=${manifest.version}&c=${manifest.checksum}`
}

async function fetchLocale(baseUrl: string, locale: Locale, manifest: Manifest): Promise<Snapshot> {
 const response = await fetch(contentUrl(baseUrl, locale, manifest))
 if (!response.ok) throw new Error(`content ${locale}: HTTP ${response.status}`)
 return (await response.json()) as Snapshot
}

const drawing = new Map<string, Promise<SnapshotPage>>()

/**
 * A page's chunk for the router to draw, asked twice. One that still can't load (a tab older
 * than the deploy, a connection gone) is the server's to draw: the address is already the
 * new one, and the browser asks for it, rather than draw a summary or nothing.
 */
function pageToDraw(locale: Locale, slug: string): Promise<SnapshotPage> {
  const key = `${locale}:${slug}`
  let page = drawing.get(key)
  if (!page) {
    page = loadBakedPage(locale, slug).catch(() => loadBakedPage(locale, slug)).catch(() => {
      drawing.delete(key)
      window.location.reload()
      return new Promise<never>(() => {})
    })
    drawing.set(key, page)
  }
  return page
}

/** The newer copy in the page's own language, the only one a page holds (see baked.ts). */
async function fetchLatest(baseUrl: string, manifest: Manifest, locale: Locale): Promise<Record<Locale, Snapshot>> {
  return bakedSnapshots({ [locale]: await fetchLocale(baseUrl, locale, manifest) })
}

export function ContentProvider({
  baked,
  children,
}: {
  /** The snapshots this build baked in: what the prerendered page was rendered from. */
  baked: Record<Locale, Snapshot>
  children: React.ReactNode
}) {
 const { i18n } = useTranslation()
 // The address decides the language. i18n still holds it, because the code's
 // own strings are translated through it — but it follows the URL rather than
 // the other way round, so a link to /ru/work/merch lands in Russian and a
 // reload stays there.
 const { locale, slug } = readPath(useLocation().pathname)

  useEffect(() => {
 // Compare on the base tag. The browser's detector reports regional codes —
 // en-US, ru-RU — which never equal a bare locale, so comparing the whole
 // string asks i18n to change language on every render, for ever.
 if (i18n.language?.split('-')[0] !== locale) void i18n.changeLanguage(locale)
  }, [i18n, locale])
 const [snapshots, setSnapshots] = useState<Record<Locale, Snapshot>>(baked)
 // Set only once the manifest disagrees with the bundle. The first render has to
 // match the prerendered page, which carries the menu.
 const [isRefreshing, setIsRefreshing] = useState(false)
 const [isPreview, setIsPreview] = useState(false)
 const [refusal, setRefusal] = useState<PreviewRefusal | null>(null)
 const [embedded, setEmbedded] = useState(false)

  useEffect(() => {
 const configured = cmsOrigin()
 if (!configured) return
 // Narrowed once, so the closures below see a plain string.
 const baseUrl: string = configured

 let cancelled = false
 const controller = new AbortController()

 async function revalidate() {
 try {
 const token = previewToken()
 // Framed, the embed reads the draft itself and asks the parent whether it is the CMS.
 if (token && window.parent !== window) return setEmbedded(true)
 if (token) {
 // Straight to the draft: there is no manifest for unpublished content,
 // and nothing to compare a checksum against.
 const [en, ru] = await Promise.all([
            fetchPreview(baseUrl, 'en', token),
            fetchPreview(baseUrl, 'ru', token),
          ])
 if (cancelled) return
 const draft = { en, ru }
          startTransition(() => setSnapshots(draft))
          setCurrentSnapshots(draft)
 // No version: a draft palette must not be remembered, or leaving the
 // preview would take its colours along to the published page.
          applyTheme(draft.en.settings)
          startTransition(() => setIsPreview(true))
          return
        }

 const response = await fetch(`${baseUrl}/api/public/manifest`, { signal: controller.signal })
 if (!response.ok) return
 const manifest = (await response.json()) as Manifest
 // Checksum, not version: a rollback republishes older copy under a new
 // version, and identical copy must not trigger a pointless fetch.
 if (manifest.checksum === baked.en.checksum) {
 if (import.meta.env.DEV) {
            console.info(
              `[content] up to date with ${baseUrl} (version ${baked.en.version}).`,
            )
          }
          return
        }

 // The CDN keeps the manifest for a while, so just after a publish it can still name the version
 // before this build's. Only in production: a new local database starts its numbers again.
 if (import.meta.env.PROD && manifest.version < baked.en.version) return

        startTransition(() => setIsRefreshing(true))
 // The language this page was loaded in. Switching language reloads the page.
 const latest = await fetchLatest(baseUrl, manifest, readPath(window.location.pathname).locale)
 if (cancelled) return
        startTransition(() => setSnapshots(latest))
 // Keep the non-React readers (the terminal) on the same content.
        setCurrentSnapshots(latest)
        applyTheme(latest.en.settings, manifest.version)
 if (import.meta.env.DEV) {
          console.info(
            `[content] swapped in version ${manifest.version} from ${baseUrl} ` +
              `(bundle was built with ${baked.en.version}).`,
          )
        }
      } catch (error) {
 // A refused preview is the one failure worth showing. Falling back to
 // published content is right, but the person who pressed Preview then
 // sees the published site — or a 404 for a page that is not published
 // yet — with no hint that their draft was rejected and why.
 const refused = (error as { refusal?: PreviewRefusal })?.refusal
 if (refused && !cancelled) setRefusal(refused)

 // The bundle already holds a complete, valid snapshot — staying on it is
 // the correct outcome of any failure here. In development, say so: a
 // silent no-op is indistinguishable from "my edit did not show up".
 if (import.meta.env.DEV && (error as Error)?.name !== 'AbortError') {
          console.warn(
            `[content] could not reach ${baseUrl} — rendering the snapshot baked at build time. ` +
              'Start the CMS with `npm --prefix cms run dev`.',
            error,
          )
        }
      } finally {
 if (!cancelled) startTransition(() => setIsRefreshing(false))
      }
    }

 // Never compete with the first paint.
 const idle = window.requestIdleCallback?.(() => void revalidate(), { timeout: 4000 })
 const timer = idle === undefined ? window.setTimeout(() => void revalidate(), 2000) : undefined

 return () => {
 cancelled = true
      controller.abort()
 if (idle !== undefined) window.cancelIdleCallback?.(idle)
 if (timer !== undefined) window.clearTimeout(timer)
    }
    // `baked` is the same object for the life of the page, so this runs once.
  }, [baked])

 const base = locale === 'ru' ? snapshots.ru : snapshots.en
 const summary = base.pages.find((page) => page.slug === slug)
 const page = isSummary(summary) ? (bakedPage(locale, slug) ?? use(pageToDraw(locale, slug))) : undefined
 const value = useMemo<ContentValue>(
    () => ({ snapshot: page ? withPage(base, page) : base, locale, isRefreshing, isPreview }),
    [base, page, locale, isRefreshing, isPreview],
  )

 return (
    <ContentContext.Provider value={value}>
      {embedded && (
        <Suspense fallback={null}>
          <PreviewEmbed setSnapshots={setSnapshots} setPreview={setIsPreview} />
        </Suspense>
      )}
      {(isPreview || refusal) && !embedded && (
        <Suspense fallback={null}>
          <PreviewNotices snapshot={value.snapshot} preview={isPreview} refusal={refusal} />
        </Suspense>
      )}
      {children}
    </ContentContext.Provider>
  )
}

export function useContent(): ContentValue {
 const value = useContext(ContentContext)
 if (!value) throw new Error('useContent must be used inside <ContentProvider>')
 return value
}

export interface BlockView<TContent, TSettings> {
 content: TContent
 settings: TSettings
  anchorId: string | null
}

/**
 * One block's published content, or undefined when it is not on the page —
 * a section that was hidden in the CMS simply renders nothing.
 */
export function useBlock<TContent, TSettings = Record<string, unknown>>(
 type: string,
  blockId?: string,
): BlockView<TContent, TSettings> | undefined {
 const { snapshot, locale } = useContent()
 const anchorPages = useAnchorPages()
 return useMemo(() => {
 // A repeatable section is handed its own id by the renderer and asks for
 // exactly that row; without one, the first block of the type is the answer,
 // which is all a section that appears once ever needs.
 const block = blockId ? findBlockById(snapshot, blockId) : findBlock(snapshot, type)
 if (!block) return undefined
 const pageSlugs = new Set(snapshot.pages.map((page) => page.slug))
 return {
 // Every link a block carries is a route by the time a section sees it —
 // see resolveContentLinks for the hash links older content still holds.
 content: resolveContentLinks(block.content, anchorPages, pageSlugs, locale) as TContent,
 settings: block.settings as TSettings,
      anchorId: block.anchorId,
    }
  }, [snapshot, type, blockId, anchorPages, locale])
}

/**
 * Every anchor the site publishes, and the page it is on.
 *
 * It used to be a set, which was enough while there was one page: an anchor
 * either existed or it did not, and the nav scrolled to it. With several pages
 * a menu item has to know whether the section is here — scroll — or elsewhere —
 * follow a link. Building the index from the snapshot rather than a list in the
 * code means moving a section between pages in the CMS fixes the menu without
 * anyone touching it.
 */
export function useAnchorPages(): Map<string, string> {
 const { snapshot } = useContent()
 return useMemo(() => {
 const anchors = new Map<string, string>()
 for (const page of snapshot.pages) {
 for (const block of page.blocks) {
 if (block.anchorId) anchors.set(block.anchorId, page.slug)
      }
    }
 return anchors
  }, [snapshot])
}

/**
 * One collection's rows, already ordered, locale-resolved and filtered to the
 * visible ones by the publish step. Returns an empty list when the collection
 * has never been published, so a section renders nothing rather than throwing.
 */
export function useCollection<TRow = Record<string, unknown>>(
 key: string,
): { id: string; slug: string; data: TRow }[] {
 const { snapshot } = useContent()
 return useMemo(
    () =>
      (snapshot.collections[key] ?? []).map((entry) => ({
 id: entry.id,
 slug: entry.slug,
 data: entry.data as TRow,
      })),
    [snapshot, key],
  )
}
