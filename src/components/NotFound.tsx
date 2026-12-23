import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useNavigate } from 'react-router'
import { BUTTON_PRIMARY } from '@/components/ui/button'
import { rendersHere } from '@/content/address'
import { useContent } from '@/content/ContentProvider'
import { useNavigation } from '@/content/navigation'
import { applySeo } from '@/content/PageHead'
import { HOME_SLUG, hrefFor, NOT_FOUND_PATH } from '@/content/routing'
import { redirectFor } from '@/content/redirect'
import { nearestPage, siteMap, type MapNode } from '@/content/site-map'
import '@/styles/site-map.css'

/**
 * An address the CMS has not published, or one it has sent somewhere else.
 *
 * A redirect (the CMS's, in the snapshot) draws nothing and moves the reader on: through
 * the router when this app draws the target, else by loading it. The build writes a stub
 * for the address, so this is the way a reader gets there from inside the app, or after a
 * redirect published since the build.
 *
 * It sits inside the same shell as every page — the header — because the site
 * is still there; it is this one address that is not. A bare page would
 * read as something broken rather than as a wrong turn.
 *
 * Under the apology, every published page as a link: a map from 768 px and a
 * list below. 404.html is built with it, so it works without JavaScript. The
 * browser then draws the address the reader asked for as a dead end under the
 * page it was nearest to; the build doesn't know it, since one file answers
 * every address.
 */
export function NotFound() {
  const { t } = useTranslation('common')
  const { locale, snapshot, isPreview } = useContent()
  const { pathname } = useLocation()
  const menu = useNavigation().flatMap((item) => (item.page ? [item.page] : []))
  const navigate = useNavigate()
  const to = redirectFor(snapshot.redirects, pathname)
  useEffect(() => {
    if (!to) return
    if (to.startsWith('/') && rendersHere(to, snapshot, locale, isPreview)) navigate(to, { replace: true })
    else window.location.replace(to)
  }, [to, snapshot, locale, isPreview, navigate])
  // No page is drawn here, so no PageHead: 404.html is one file in English for both languages, and
  // inside the app the tab would keep the name of the page the reader came from.
  const title = t('notFound.title')
  useEffect(() => {
    if (to) return
    document.documentElement.lang = locale
    applySeo({ title })
  }, [to, locale, title])
  if (to) return null
  const root = siteMap(snapshot, locale, menu, isPreview)
  const asked = pathname === NOT_FOUND_PATH ? undefined : pathname
  const nearest = root && asked ? nearestPage(root, asked).slug : undefined

  return (
    <section className="min-h-screen px-gutter-x pt-36 pb-24 md:pt-44">
      <div className="mx-auto w-full max-w-content">
        <h1 className="font-display text-heading-large font-black text-tertiary-ink">{title}</h1>
        <p className="mt-4 max-w-md text-body-regular text-tertiary-ink/55">{t('notFound.body')}</p>
        <Link
          to={hrefFor(HOME_SLUG, locale)}
          className={`mt-6 ${BUTTON_PRIMARY}`}
        >
          {t('notFound.home')}
        </Link>
        {root && (
          <ul className="site-map">
            <MapItem node={root} depth={0} nearest={nearest} asked={asked} />
          </ul>
        )}
      </div>
    </section>
  )
}

interface MapItemProps {
  node: MapNode
  depth: number
  nearest: string | undefined
  asked: string | undefined
}

/** Branches, ticks and columns are drawn by src/styles/site-map.css. */
function MapItem({ node, depth, nearest, asked }: MapItemProps) {
  const deadEnd = asked && node.slug === nearest ? <DeadEnd asked={asked} /> : null
  const children = node.children.map((child) => (
    <MapItem key={child.slug} node={child} depth={depth + 1} nearest={nearest} asked={asked} />
  ))

  return (
    <li>
      <Link
        to={node.href}
        className="text-body-small font-semibold text-tertiary-ink underline-offset-4 transition-colors hover:text-primary-400 hover:underline"
      >
        {node.label}
        <span aria-hidden="true" className="site-map-href ml-2 break-all font-mono text-caption font-normal">
          {node.href}
        </span>
      </Link>
      {depth === 0 ? (
        <>
          {/* Above the columns, under home itself. */}
          {deadEnd && <ul aria-hidden="true">{deadEnd}</ul>}
          {children.length > 0 && <ul className="site-map-columns">{children}</ul>}
        </>
      ) : (
        (deadEnd || children.length > 0) && (
          <ul aria-hidden={children.length === 0 || undefined}>
            {deadEnd}
            {children}
          </ul>
        )
      )}
    </li>
  )
}

/** The reader's own address, drawn where it would have been. The heading above already says it's missing. */
function DeadEnd({ asked }: { asked: string }) {
  return (
    <li data-dead-end="" aria-hidden="true" className="site-map-dead">
      <span className="inline-block break-all rounded px-2 py-0.5 font-mono text-caption text-tertiary-ink/55">
        {asked}
      </span>
    </li>
  )
}
