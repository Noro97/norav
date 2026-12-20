import { Suspense } from 'react'
import { OrNothing } from '@/components/OrNothing'
import { BLOCK_COMPONENTS } from './blocks'
import { useContent } from './ContentProvider'
import { SectionSkeleton } from './SectionSkeleton'
import { SITE_SLUG } from './routing'

/**
 * Renders a page's sections in the order the CMS published it. The chrome page,
 * `site`, is rendered by the app after every page, outside <main>.
 *
 * Hidden sections never reach the published snapshot, so they cost nothing
 * here — not even a chunk request. A preview has them, marked
 * `data-preview="hidden"`. An unknown type is skipped with a warning instead
 * of throwing, so a CMS that is ahead of this deployment degrades to missing a
 * section rather than a blank page. So does a section that throws.
 */
export function BlockRenderer({ slug }: { slug: string }) {
 const { snapshot, isPreview } = useContent()
 const page = snapshot.pages.find((candidate) => candidate.slug === slug)
 // A slug the CMS has not published. The caller decides what that looks like;
 // rendering nothing here would be a blank page with a working header, which
 // reads as a bug rather than as an address that does not exist.
 if (!page) return null

 // The chrome sits in every page's footer, which App draws only when it has blocks.
 const chrome = slug === SITE_SLUG

 if (page.blocks.length === 0) {
 // Only reachable in preview: a reader gets a 404 instead. The person
 // looking at this just made the page and needs to know it is theirs and
 // empty, not wonder whether the address was wrong.
 return (
      <section className="min-h-screen flex flex-col items-center justify-center gap-4 px-6 text-center">
        <span className="label-mono">/{slug}</span>
        <p className="text-tertiary-ink/55 text-body-regular max-w-md">
          This page has no sections yet. Add one in the CMS, or move one here from another page.
        </p>
      </section>
    )
  }

 return (
    <>
      {page.blocks.map((block, index) => {
 const Component = BLOCK_COMPONENTS[block.type]

 if (!Component) {
 if (import.meta.env.DEV) {
            console.warn(`[content] no component for block type "${block.type}" — skipping.`)
          }
 return null
        }

 // `data-section` names the section. An address can name it after the
 // page's route (`/work#case-studies`), and useScrollToTopOnNavigate lands the
 // reader on it. It is not an id: the wrapper is `display: contents`, so it
 // adds no box and changes no layout, and has nothing a browser could
 // scroll to.
 //
 // The section that opens a page carries its H1, whatever type it is: a
 // contact block is the heading of /contact and a section further down
 // the home page. The chrome page opens nothing.
 return (
          <div
            key={block.id}
            className="contents"
            data-section={block.anchorId ?? undefined}
            data-preview={block.preview}
            // A preview names each section, for click-to-edit beside the CMS's editor.
            data-block={isPreview ? block.id : undefined}
          >
            {/* A skeleton in the footer's grid would be a half-screen box at the bottom of the page. */}
            <OrNothing resetKey={block}>
              <Suspense fallback={chrome ? null : <SectionSkeleton />}>
                <Component blockId={block.id} first={index === 0 && !chrome} chrome={chrome} />
              </Suspense>
            </OrNothing>
          </div>
        )
      })}
    </>
  )
}
