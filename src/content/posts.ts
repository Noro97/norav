import type { Locale, Snapshot } from '@norav/content-schema'
import { focusOf } from './focus'
import { hashOf } from './hash'
import { shareCardPath, type ResolvedSeo } from './PageHead'
import { DEFAULT_LOCALE } from './routing'

/**
 * Posts, as the publish step writes them: the `posts` collection, newest first.
 *
 * A post is copy the CMS has already resolved — images are URLs, the body is
 * HTML sanitized on save to what the editor's toolbar can make — so the site
 * reads it and renders it, with nothing to look up.
 */
export interface Post {
  slug: string
  title: string
  excerpt: string
  bodyHtml: string
  cover: string
  /** Where the library says the cover's subject is, as an `object-position`: unchecked, as the rest of the copy. */
  coverFocus?: unknown
  tags: string[]
  publishedAt: string
  readingMinutes: number
  seo: { title?: string; description?: string }
  /** The language the copy is in — English under /ru until one is written. */
  lang: Locale
}

/** Where posts live: /writing/<slug>, under the Writing page. */
export const WRITING_SLUG = 'writing'

/** The size of a drawn cover (src/content/post-cover.ts), so the page reserves its box. */
export const COVER_WIDTH = 1200
export const COVER_HEIGHT = 300

export { hashOf }

export interface PostCover {
  src: string
  width?: number
  height?: number
  /** The cover's focal point, for a card that crops it. */
  focus?: string
}

/**
 * The picture at the top of a post and on its card in /writing: the one uploaded in
 * the CMS, or else the one the build draws from the body. The drawn file's name
 * carries a hash of the body, so a post edited since the build, which the page can
 * show after its idle refresh, asks for a file that isn't there rather than a
 * picture of the old text. In the post's own language, as its share card is.
 */
export function postCoverOf(post: Post): PostCover {
  if (post.cover) {
    const focus = focusOf(post.coverFocus)
    return { src: post.cover, ...(focus ? { focus } : {}) }
  }
  const prefix = post.lang === DEFAULT_LOCALE ? '' : `${post.lang}/`
  const hash = hashOf(post.bodyHtml).toString(16).padStart(8, '0')
  return { src: `/covers/${prefix}${WRITING_SLUG}/${post.slug}.${hash}.svg`, width: COVER_WIDTH, height: COVER_HEIGHT }
}

/**
 * What a post says about itself in the head, with the site's name when it says nothing.
 * A post with no cover gets a card drawn at build time, as a page does, with its title on it.
 */
export function postSeo(post: Post, siteName: string, site: string): ResolvedSeo {
  const title = post.seo.title || `${post.title} — ${siteName}`
  const description = post.seo.description || post.excerpt
  if (post.cover) {
    const image = /^https?:\/\//.test(post.cover) ? post.cover : `${site}${post.cover}`
    return { title, description, image, imageAlt: post.title }
  }
  const card = shareCardPath(`${WRITING_SLUG}/${post.slug}`, post.lang)
  return { title, description, image: `${site}${card}`, imageAlt: post.title, card, cardTitle: post.title }
}

export function postsOf(snapshot: Snapshot): Post[] {
  return (snapshot.collections.posts ?? []).map((entry) => ({
    ...(entry.data as Omit<Post, 'slug'>),
    slug: entry.slug,
  }))
}

/** The post an address names, if `slug` is `writing/<post>`. */
export function postAt(snapshot: Snapshot, slug: string): Post | undefined {
  const [section, name, ...rest] = slug.split('/')
  if (section !== WRITING_SLUG || !name || rest.length > 0) return undefined
  return postsOf(snapshot).find((post) => post.slug === name)
}

/** A post's date, read in UTC: the build and every reader's browser name the same day, so hydration agrees. */
export function postDate(iso: string, locale: Locale, style: 'short' | 'long' = 'long'): string {
  return new Date(iso).toLocaleDateString(locale === 'ru' ? 'ru-RU' : 'en-GB', {
    day: style === 'long' ? 'numeric' : undefined,
    month: style === 'long' ? 'long' : 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}
