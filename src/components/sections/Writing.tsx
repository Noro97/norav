import { Link } from 'react-router'
import { PageGrid } from '@/components/layout/PageGrid'
import { joinedTitle } from '@/components/layout/section'
import { Arrow } from '@/components/ui/ArrowLink'
import { useBlock, useContent } from '@/content/ContentProvider'
import type { BlockComponentProps } from '@/content/blocks'
import { focusStyle } from '@/content/focus'
import { postCoverOf, postDate } from '@/content/post-view'
import { postsOf, WRITING_SLUG, type Post } from '@/content/posts'
import { hrefFor } from '@/content/routing'
import { BAND, listHeading } from './WorkCards'
import type { KitWritingContent, Locale } from '@norav/content-schema'

/** How many posts the section shows. */
const SHOWN = 3

/** Said where the cards would be while nothing is published. */
const EMPTY: Record<Locale, string> = {
  en: 'Nothing published yet — the first notes are being written.',
  ru: 'Пока ничего не опубликовано — первые заметки уже пишутся.',
}

/** A cover's band: the work cards' hairline and corners, at the drawn cover's 4:1, so nothing moves when it arrives. */
// The space under the band is the band's, so a band that hides takes it along.
const COVER_BAND = `${BAND} relative mb-3 aspect-[4/1]`

/**
 * The newest posts, each a card linking to its page (S30): its cover, its date and reading time
 * in the data face, its title and its excerpt, two across from 768 px like `/work`'s tiles.
 *
 * Only real posts. The block still carries the three cards 0020 seeded to lay the page out, and
 * showing those read as articles that did not exist, so with no posts the section says so. The
 * block and its fields are the kit's, so the CMS form is unchanged; the eyebrow and the glyph it
 * holds are not drawn, and the title's three parts read as one line.
 */
export function Writing({ blockId, first }: BlockComponentProps) {
  const block = useBlock<KitWritingContent>('kit_writing', blockId)
  const { snapshot, locale } = useContent()
  if (!block) return null
  const { content } = block
  const posts = postsOf(snapshot).slice(0, SHOWN)
  const Heading = first ? 'h1' : 'h2'
  const CardHeading = first ? 'h2' : 'h3'

  return (
    <section className={first ? 'pt-36 pb-section-y md:pt-44' : 'pb-section-y'}>
      <PageGrid>
        <Heading className={listHeading(first)}>{joinedTitle(content.title, content.titleAccent, content.titleTail)}</Heading>
        {posts.length === 0 ? (
          <p className="max-w-[39.44em] text-body-regular text-pretty text-tertiary-muted">{EMPTY[locale]}</p>
        ) : (
          <ul className="grid gap-x-8 gap-y-12 md:grid-cols-2">
            {posts.map((post) => (
              <PostCard key={post.slug} post={post} locale={locale} cta={content.readLabel} CardHeading={CardHeading} />
            ))}
          </ul>
        )}
      </PageGrid>
    </section>
  )
}

interface PostCardProps {
  post: Post
  locale: Locale
  cta: string
  CardHeading: 'h2' | 'h3'
}

function PostCard({ post, locale, cta, CardHeading }: PostCardProps) {
  const cover = postCoverOf(post)
  const reads = locale === 'ru' ? `${post.readingMinutes} мин` : `${post.readingMinutes} min`
  // An English post on a Russian page, until it's translated: its words are marked, the card's are not.
  const lang = post.lang !== locale ? post.lang : undefined

  return (
    <li className="work-card group grid content-start gap-3">
      {/* Keyed by the file, so a new cover brings back a band an old one hid. */}
      <div key={cover.src} data-post-cover="" className={COVER_BAND}>
        {/* The title names the link. A drawn cover named for an older body is not there: the band goes. */}
        <img
          src={cover.src}
          alt=""
          width={cover.width}
          height={cover.height}
          loading="lazy"
          decoding="async"
          style={focusStyle(cover.focus)}
          className="absolute inset-0 h-full w-full object-cover"
          onError={(event) => {
            const band = event.currentTarget.parentElement
            if (band) band.hidden = true
          }}
        />
      </div>
      <p className="font-mono text-caption text-tertiary-muted">{`${postDate(post.publishedAt, locale, 'short')} · ${reads}`}</p>
      <CardHeading lang={lang} className="font-display text-heading-small text-pretty text-tertiary-ink break-words">
        {/* The card's one link: its box covers the card, so the whole card answers a click. */}
        <Link
          to={hrefFor(`${WRITING_SLUG}/${post.slug}`, locale)}
          className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
        >
          {post.title}
        </Link>
      </CardHeading>
      {post.excerpt && (
        <p lang={lang} className="text-body-regular text-pretty text-tertiary-muted break-words">
          {post.excerpt}
        </p>
      )}
      {cta && (
        <p aria-hidden="true" className="flex items-center gap-2 pt-1 type-button text-primary-500">
          {cta}
          <Arrow />
        </p>
      )}
      {/* The focus ring goes round the card the link covers, not the title. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -inset-2 rounded-xl opacity-0 outline outline-2 outline-primary-500 group-has-[:focus-visible]:opacity-100"
      />
    </li>
  )
}
