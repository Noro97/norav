import type { ComponentType } from 'react'
import { useBlock } from '@/content/ContentProvider'
import type { BlockComponentProps } from '@/content/blocks'
import { preloadable, type Preloadable } from '@/content/preloadable'

interface KitSectionProps<TContent> {
  accent: string
  content: TContent
  /** Opens the page, so its title is the page's H1. */
  first?: boolean
}

interface KitBlockSettings {
  /** Empty means the site accent. See the `accent` note in the kit README. */
  accent: string
}

/**
 * One imported kit section, as an ordinary block on a page.
 *
 * Every one of them needs the same three things and nothing else: its own row
 * from the snapshot, an accent resolved against the published theme, and the
 * `.pf-kit` wrapper the imported stylesheet is scoped to, so it is written once.
 *
 * The frame is imported inside the `lazy()` rather than at the top of this
 * file: `BLOCK_COMPONENTS` reaches this module eagerly, and a static import
 * would drag the kit's stylesheet into the entry bundle — onto every
 * page, including the ones with no kit section on them.
 */
export function defineKitSection<TContent>(
  type: string,
  loader: () => Promise<Record<string, unknown>>,
  name: string,
  /**
   * A hook that may change what the section is handed — for the one section
   * whose rows can come from somewhere other than its own block. It runs on
   * every render, so it must be a hook in the React sense.
   */
  useContentFor: (content: TContent) => TContent = (content) => content,
): Preloadable<BlockComponentProps> {
  return preloadable(async () => {
    const [{ KitFrame, useKitAccent }, module] = await Promise.all([import('./KitFrame'), loader()])
    const Section = module[name] as ComponentType<KitSectionProps<TContent>>

    function KitSection({ blockId, first }: BlockComponentProps) {
      const block = useBlock<TContent, KitBlockSettings>(type, blockId)
      const accent = useKitAccent(block?.settings.accent)
      const content = useContentFor(block?.content as TContent)
      if (!block) return null

      return (
        <KitFrame first={first}>
          <Section accent={accent} content={content} first={first} />
        </KitFrame>
      )
    }

    return { default: KitSection }
  })
}
