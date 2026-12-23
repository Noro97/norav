import type { Locale } from '@norav/content-schema'
import { focusOf } from './focus'
import { hashOf } from './hash'
import { shareCardPath, type ResolvedSeo } from './PageHead'
import { WRITING_SLUG, type Post } from './posts'
import { DEFAULT_LOCALE } from './routing'

// How a post is shown: its cover, its head and its date. Apart from posts.ts, which every page
// loads to know whether an address is a post, so only a page that shows posts loads this.

/** The size of a drawn cover (src/content/post-cover.ts), so the page reserves its box. */
export const COVER_WIDTH = 1200
export const COVER_HEIGHT = 300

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

/** A post's date, read in UTC: the build and every reader's browser name the same day, so hydration agrees. */
export function postDate(iso: string, locale: Locale, style: 'short' | 'long' = 'long'): string {
  return new Date(iso).toLocaleDateString(locale === 'ru' ? 'ru-RU' : 'en-GB', {
    day: style === 'long' ? 'numeric' : undefined,
    month: style === 'long' ? 'long' : 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}
