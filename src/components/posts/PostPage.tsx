import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useContent } from '@/content/ContentProvider'
import { PageHead, SITE } from '@/content/PageHead'
import { useProfile } from '@/content/useProfile'
import { DEFAULT_LOCALE, hrefFor } from '@/content/routing'
import { postCoverOf, postDate, postSeo } from '@/content/post-view'
import { WRITING_SLUG, type Post } from '@/content/posts'

/**
 * One post, at /writing/<slug>.
 *
 * Deliberately plain: the site's content column and type, and nothing
 * moving. The body is HTML the CMS sanitized on save to what
 * its editor can make — headings, emphasis, lists, quotes, links, code and
 * images — so it is rendered as it arrives rather than parsed again here.
 */
export function PostPage({ post }: { post: Post }) {
  const { t } = useTranslation('common')
  const { locale } = useContent()
  const { name } = useProfile()
  const slug = `${WRITING_SLUG}/${post.slug}`
  const cover = postCoverOf(post)

  return (
    // The same column as every section: the gutter outside, the content width
    // inside — so a post starts at the same left edge as the rest of the site.
    // The post's own words carry its language; the date, the way back and the note stay the page's.
    <article className="px-gutter-x pt-32 pb-24">
      <div className="mx-auto w-full max-w-content">
        <PageHead
          slug={slug}
          seo={postSeo(post, name, SITE)}
          // English is always written first. This page holds only its own language's
          // copy, so it can't tell whether an English post has a translation yet; the
          // prerendered head, built from every language, can.
          languages={post.lang === DEFAULT_LOCALE ? [DEFAULT_LOCALE] : [DEFAULT_LOCALE, post.lang]}
        />

        <Link to={hrefFor(WRITING_SLUG, locale)} className="inline-block py-2 type-button text-tertiary-muted transition-colors duration-quick hover:text-tertiary-ink">
          ← {t('writing.back')}
        </Link>

        <header className="mt-8 mb-10">
          <p className="font-mono text-caption text-tertiary-muted">
            <time dateTime={post.publishedAt}>{postDate(post.publishedAt, locale)}</time>
            <span aria-hidden="true"> · </span>
            {t('writing.minutes', { count: post.readingMinutes })}
          </p>
          <h1 lang={post.lang} className="mt-4 font-display text-heading-large font-black text-tertiary-ink wrap-break-word">
            {post.title}
          </h1>
          {post.excerpt && (
            <p lang={post.lang} className="mt-4 text-body-large text-pretty text-tertiary-muted">
              {post.excerpt}
            </p>
          )}
          {post.lang !== locale && <p className="mt-4 text-caption text-tertiary-muted">{t('writing.englishOnly')}</p>}
        </header>

        <img
          // A new file is a new element, so one that failed to load doesn't hide the next.
          key={cover.src}
          className="post-cover"
          src={cover.src}
          alt=""
          width={cover.width}
          height={cover.height}
          // A post edited since the build has no drawn cover yet (src/content/posts.ts): no box, rather than an empty one.
          onError={(event) => {
            event.currentTarget.hidden = true
          }}
        />

        <div className="post-body" lang={post.lang} dangerouslySetInnerHTML={{ __html: post.bodyHtml }} />

        {post.tags.length > 0 && (
          <ul className="mt-12 flex flex-wrap gap-2" aria-label="Tags" lang={post.lang}>
            {post.tags.map((tag) => (
              <li key={tag} className="rounded border border-tertiary-line px-2 py-1 font-mono text-caption text-tertiary-muted">
                {tag}
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  )
}
