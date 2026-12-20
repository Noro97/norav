import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import '@fontsource/jetbrains-mono/latin-400.css'
import '@fontsource/jetbrains-mono/latin-500.css'
import '@fontsource/jetbrains-mono/latin-600.css'
import './styles/fonts.css'
import './styles/fallback-fonts.css'
import { loadLanguage } from './i18n'
import App from './App'
import { ContentProvider } from '@/content/ContentProvider'
import { bakedSnapshots, loadBakedSnapshot } from '@/content'
import { NOT_FOUND_PATH, readPath } from '@/content/routing'
import { NotFoundPage } from '@/components/NotFoundPage'
import { LazyPostPage } from '@/components/posts/LazyPostPage'
import { WRITING_SLUG } from '@/content/posts'
import { setCurrentSnapshots } from '@/content/current'
import { applyTheme, applyRememberedTheme } from '@/content/theme'
import { loadPageStyles } from '@/lib/page-styles'
import { reportWebVitals } from '@/lib/webVitals'
import './index.css'

// The prerendered page is already painted. Hydrating it needs the copy it was rendered
// from (its language's shell and its own page) and the strings in its language, which
// are chunks of their own, preloaded beside this one. 404.html is drawn again from
// scratch, so it waits for the not-found page's chunk too, or the build's map would
// blink out while it loads. A post waits for its own chunk, so hydration finds it drawn.
// Under /writing/ only a post has a slug of its own, so a wrong guess costs one fetch.
const { locale, slug } = readPath(window.location.pathname)
const notFound = document.getElementById('root')?.dataset.prerendered === NOT_FOUND_PATH
void Promise.all([
  loadBakedSnapshot(locale, slug),
  loadLanguage(locale),
  notFound && NotFoundPage.preload().catch(() => undefined),
  slug.startsWith(`${WRITING_SLUG}/`) && LazyPostPage.preload().catch(() => undefined),
  loadPageStyles(),
]).then(([snapshot]) => {
  const baked = bakedSnapshots({ [locale]: snapshot })
  setCurrentSnapshots(baked)
  // Both before the first render. The bundle's palette is as new as the last
  // deploy; the remembered one is as new as the last visit, and wins when it is
  // newer — which is what keeps a reload from flashing the previous colours on
  // the way to the current ones.
  applyTheme(baked.en.settings)
  applyRememberedTheme(baked.en.version)

  const app = (
    <StrictMode>
      <BrowserRouter>
        <ContentProvider baked={baked}>
          <App />
        </ContentProvider>
      </BrowserRouter>
    </StrictMode>
  )

  // Only hydrate markup written for this address. 404.html answers any path it doesn't
  // know, and that path may be a page published since this build, so there the browser
  // renders from scratch.
  const root = document.getElementById('root')!
  const here = window.location.pathname.replace(/(.)\/$/, '$1')
  if (root.dataset.prerendered === here) hydrateRoot(root, app)
  else createRoot(root).render(app)
})

// Core Web Vitals: logs to the console in dev, no-op in prod unless configured.
reportWebVitals()
