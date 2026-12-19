import type { Snapshot } from '@norav/content-schema'
import { focusOf } from './focus'

/** A picture a card shows, with its size in pixels when something measured it. */
export interface WorkPicture {
  src: string
  width?: number
  height?: number
  /** The focal point the library holds for the image, as an `object-position`, where a crop keeps it in view. */
  focus?: string
}

export interface WorkCard {
  page: string
  title: string
  description: string
  /** What the work is and how it's arranged, in a line. A demo has none. */
  format?: string
  stack: string[]
  /** The diagram a case study on the page names, which its row draws small. */
  diagram?: string
  /** What its card shows large: the list's own choice, else the page's first figure. */
  picture?: WorkPicture
}

/** One entry of a work list, as the snapshot holds it. */
export interface WorkItem {
  page: string
  image?: unknown
  imageFocus?: unknown
  width?: unknown
  height?: unknown
}

interface Described {
  title?: unknown
  description?: unknown
  format?: unknown
  techStack?: unknown
}

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '')

const isSide = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) > 0

/** A picture from anything that names one, with its size only when both sides are whole pixels and its focal point only when it is well formed. */
function pictureOf(source: Omit<WorkItem, 'page'> | undefined): WorkPicture | undefined {
  const src = text(source?.image)
  if (!src) return undefined
  const focus = focusOf(source?.imageFocus)
  return {
    src,
    ...(isSide(source?.width) && isSide(source?.height) ? { width: source.width, height: source.height } : {}),
    ...(focus ? { focus } : {}),
  }
}

/**
 * The cards of a work list, read from the pages they open.
 *
 * A card says what its page says about itself, in the page's first section:
 * a demo's header, a case study's opening. The list holds only which pages, so
 * one description serves the page, the home page and `/work`. A page that isn't
 * published, or whose first section has no title, leaves no card: an empty card
 * would be a link to nothing, or a placeholder.
 *
 * Its picture is the one the list names for it, or else the first figure of the
 * page's case study: the site doesn't validate the snapshot again, so each value
 * is checked for what it has to be.
 */
export function workCards(snapshot: Snapshot, items: readonly WorkItem[]): WorkCard[] {
  const cards: WorkCard[] = []
  for (const item of items) {
    const page = snapshot.pages.find((candidate) => candidate.slug === item.page)
    const opening = page?.blocks[0]?.content as Described | undefined
    const title = text(opening?.title)
    if (!page || !title || cards.some((card) => card.page === item.page)) continue
    const stack = Array.isArray(opening?.techStack)
      ? (opening.techStack as { name?: unknown }[]).map((entry) => text(entry?.name)).filter(Boolean)
      : []
    const studies = page.blocks
      .filter((block) => block.type === 'case_study')
      .map((block) => (block.content ?? {}) as { diagram?: unknown; figures?: unknown })
    const diagram = studies.map((study) => text(study.diagram)).find(Boolean)
    const figure = studies
      .flatMap((study) => (Array.isArray(study.figures) ? (study.figures as { image?: unknown; imageFocus?: unknown }[]) : []))
      .map((entry) => pictureOf(entry))
      .find(Boolean)
    const picture = pictureOf(item) ?? figure
    const format = text(opening?.format)
    cards.push({
      page: item.page,
      title,
      description: text(opening?.description),
      ...(format ? { format } : {}),
      stack,
      ...(diagram ? { diagram } : {}),
      ...(picture ? { picture } : {}),
    })
  }
  return cards
}
