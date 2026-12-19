import { Suspense, useLayoutEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router'
import { useScrollToTopOnNavigate } from '@/hooks/useScrollToTopOnNavigate'
import { useRouterLinks } from '@/hooks/useRouterLinks'
import { OrNothing } from '@/components/OrNothing'
import { Navigation } from '@/components/navigation/Navigation'
import { ScrollProgress } from '@/components/navigation/ScrollProgress'
import { BlockRenderer } from '@/content/BlockRenderer'
import { PageHead } from '@/content/PageHead'
import { NotFoundPage } from '@/components/NotFoundPage'
import { SectionSkeleton } from '@/content/SectionSkeleton'
import { readPath, SITE_SLUG } from '@/content/routing'
import { PageGrid } from '@/components/layout/PageGrid'
import { useContent } from '@/content/ContentProvider'
import { resolveSlug } from '@/content/address'
import { LazyPostPage } from '@/components/posts/LazyPostPage'
import { loadedPageTransition } from '@/lib/load-page-transition'

/** Where the skip link lands: the page's own content, past the menu. */
export const MAIN_ID = 'main'

function App() {
  const { pathname, key } = useLocation()
  const { slug } = readPath(pathname)
  const { snapshot, isPreview } = useContent()
  const { t } = useTranslation('common')
  const { exists, post } = resolveSlug(snapshot, slug, isPreview)
  const hasChrome = Boolean(snapshot.pages.find((page) => page.slug === SITE_SLUG)?.blocks.length)
  const showChrome = (exists || Boolean(post)) && hasChrome
  useScrollToTopOnNavigate()
  // After the scroll above, so a page transition captures the new page at its top.
  useLayoutEffect(() => {
    loadedPageTransition()?.pageDrawn()
  }, [key])

  const headerRef = useRef<HTMLElement>(null)
  const mainRef = useRef<HTMLElement>(null)
  const chromeRef = useRef<HTMLElement>(null)
  useRouterLinks(headerRef)
  useRouterLinks(mainRef)
  useRouterLinks(chromeRef)

  return (
    <>
      <a href={`#${MAIN_ID}`} className="skip-link">
        {t('a11y.skip')}
      </a>
      <Navigation ref={headerRef} />
      <ScrollProgress />

      {/* Sections, their order and their visibility all come from the CMS —
          and so does the set of pages. A slug the CMS has not published is a
          404, not an empty page under a working header. */}
      <main ref={mainRef} id={MAIN_ID} tabIndex={-1} className="relative z-10 outline-none">
        {exists ? (
          <>
            <PageHead slug={slug} />
            <BlockRenderer slug={slug} />
          </>
        ) : (
          <OrNothing resetKey={post}>
            <Suspense fallback={<SectionSkeleton tall />}>
              {post ? <LazyPostPage key={post.slug} post={post} /> : <NotFoundPage />}
            </Suspense>
          </OrNothing>
        )}
      </main>

      {/* The page called `site` is the chrome every page ends with: the footer's
          columns, the Lab, and the terminal behind them. Outside <main>, and the
          page's one footer landmark, on the page grid's twelve columns; each block
          is a grid item and says how many it spans. The element stays mounted,
          hidden under a 404, so useRouterLinks is attached to it when the reader
          moves on to a page. */}
      <footer ref={chromeRef} hidden={!showChrome} className="relative z-10 border-t border-tertiary-ink/10">
        {showChrome && (
          <PageGrid columns className="gap-y-12 pt-16 pb-12 md:pt-20">
            <BlockRenderer slug={SITE_SLUG} />
          </PageGrid>
        )}
      </footer>
    </>
  )
}

export default App
