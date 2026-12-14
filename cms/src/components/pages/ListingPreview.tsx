'use client'

import { useMemo } from 'react'
import { mediaDisplaySrc } from '@/lib/media-refs'
import {
  DESCRIPTION_FONT,
  DESCRIPTION_WIDTH,
  displayUrl,
  fitToWidth,
  measureFor,
  TITLE_FONT,
  TITLE_WIDTH,
} from '@/lib/serp'

/** One field of the listing as the site would show it, and where its words came from. */
export interface ShownField {
  text: string
  from: 'own' | 'section' | 'site'
}

let canvasContext: CanvasRenderingContext2D | null | undefined

/** One canvas for every measure: the browser's own text metrics. */
function sharedCanvas(): CanvasRenderingContext2D | null {
  if (canvasContext !== undefined) return canvasContext
  try {
    canvasContext = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d')
  } catch {
    canvasContext = null
  }
  return canvasContext
}

const FROM_NOTE: Record<ShownField['from'], string> = {
  own: '',
  section: 'the first section’s',
  site: 'the site’s',
}

/**
 * What a search result and a link preview would show for the page in one
 * language, with the site's fallbacks for empty fields filled in. The result
 * is cut by width, as a search engine cuts it.
 */
export function ListingPreview({
  path,
  title,
  description,
  image,
  imageAlt,
  drawnCard,
  noindex,
}: {
  /** The page's address in this language: /ru/work. */
  path: string
  title: ShownField
  description: ShownField
  /** The page's own share image, as stored. */
  image?: string
  imageAlt?: string
  /** No image of its own: the site draws a card from the title (true), or uses its own card (false). */
  drawnCard: boolean
  noindex: boolean
}) {
  const measures = useMemo(
    () => ({ title: measureFor(TITLE_FONT, sharedCanvas), description: measureFor(DESCRIPTION_FONT, sharedCanvas) }),
    [],
  )
  const shownTitle = fitToWidth(title.text, TITLE_WIDTH, measures.title)
  const shownDescription = fitToWidth(description.text, DESCRIPTION_WIDTH, measures.description)
  const borrowed = [
    title.from !== 'own' && title.text && `the title is ${FROM_NOTE[title.from]}`,
    description.from !== 'own' && description.text && `the description is ${FROM_NOTE[description.from]}`,
  ].filter(Boolean)
  const cuts = [shownTitle.cut && 'title', shownDescription.cut && 'description'].filter(Boolean)

  return (
    <div className="listing-previews">
      <figure className="listing-preview">
        <figcaption className="listing-preview-label">Search result</figcaption>
        <div className="serp" data-noindex={noindex || undefined}>
          <div className="serp-site">
            <span className="serp-icon" aria-hidden="true">
              N
            </span>
            <span className="grid min-w-0">
              <span className="serp-name">norav.dev</span>
              <span className="serp-url">{displayUrl(path)}</span>
            </span>
          </div>
          <p className="serp-title">{shownTitle.text || 'No title'}</p>
          {shownDescription.text && <p className="serp-description">{shownDescription.text}</p>}
        </div>
        <p className="field-help">
          {noindex
            ? 'Search engines are asked to leave this page out, so it shows in no results.'
            : cuts.length > 0
              ? `A search engine cuts the ${cuts.join(' and ')} where shown: it measures the width, not the characters.`
              : 'Fits a desktop result without being cut.'}
          {borrowed.length > 0 && ` Left empty here, ${borrowed.join(' and ')}.`}
        </p>
      </figure>

      <figure className="listing-preview">
        <figcaption className="listing-preview-label">Link preview</figcaption>
        <div className="share-card">
          {image ? (
            <img className="share-card-image" src={mediaDisplaySrc(image)} alt={imageAlt || title.text} />
          ) : drawnCard ? (
            <div className="share-card-image share-card-drawn" aria-hidden="true">
              <span className="share-card-drawn-title">{title.text}</span>
              {description.text && <span className="share-card-drawn-description">{description.text}</span>}
            </div>
          ) : (
            <img className="share-card-image" src={mediaDisplaySrc('/og.png')} alt="The site’s own card" />
          )}
          <div className="share-card-text">
            <span className="share-card-host">norav.dev</span>
            <strong className="share-card-title">{title.text}</strong>
            {description.text && <span className="share-card-description">{description.text}</span>}
          </div>
        </div>
        <p className="field-help">
          {image
            ? 'The page’s own image, cut to 1200 × 630 around its focal point.'
            : drawnCard
              ? 'No image of its own: the site draws a card from the title and description at the next build.'
              : 'No image of its own: the front page in English uses the site’s card.'}
        </p>
      </figure>
    </div>
  )
}
