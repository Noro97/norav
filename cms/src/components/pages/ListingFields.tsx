'use client'

import type { ReactNode } from 'react'
import type { Locale } from '@norav/content-schema'
import type { ListingField } from '@/lib/admin-route'
import type { PageSummary } from '../shell/admin-context'
import { DESCRIPTION_MAX, TITLE_MAX } from '@/lib/serp'
import { FieldShell } from '../form/FieldShell'
import { MediaField } from '../form/MediaField'
import { SourceText } from '../translations/SourceText'
import { CopyIcon } from '../ui/icons'

export type Listing = PageSummary['seo'][string]
/** The listing's words: what a translator writes. The share image is chosen per language. */
export type ListingWords = 'title' | 'description' | 'ogImageAlt'

/** The id of a listing's field, for a link from elsewhere to open it. */
export const listingFieldId = (field: ListingField, locale: Locale): string =>
  field === 'image' ? `share-image-${locale}` : `seo-${field}`

/**
 * A page's search listing in one language. Outside the source each field
 * offers the source's text, and in side-by-side mode shows it beside the
 * field with what changed since the last review marked.
 */
export function ListingFields({
  locale,
  sourceLocale,
  listing,
  source,
  base,
  sideBySide,
  copied,
  busy,
  onField,
  onCopy,
}: {
  locale: Locale
  sourceLocale: Locale
  listing: Listing
  /** The source language's listing. */
  source: Listing
  /** The source as it was at the last review, where the translation is behind it. */
  base: Listing | null
  sideBySide: boolean
  copied: readonly string[]
  busy: boolean
  onField: (field: keyof Listing, value: string) => void
  onCopy: (field: ListingWords) => void
}) {
  const translating = locale !== sourceLocale
  const from = sourceLocale.toUpperCase()

  const extras = (field: ListingWords, label: string) =>
    translating
      ? {
          flag: copied.includes(field) ? `Copied from ${from}` : undefined,
          action: (
            <button
              type="button"
              className="field-action"
              disabled={busy}
              onClick={() => onCopy(field)}
              aria-label={`Copy ${label} from ${from}`}
              title={`Copy the ${from} text into this field`}
            >
              <CopyIcon size={14} />
              {from}
            </button>
          ),
          source: sideBySide ? (
            <SourceText value={source[field] ?? ''} before={base ? (base[field] ?? '') : undefined} locale={sourceLocale} label={label} />
          ) : undefined,
        }
      : {}

  const titleLength = (listing.title ?? '').length
  const descriptionLength = (listing.description ?? '').length
  const fields: ReactNode = (
    <>
      <FieldShell
        id="seo-title"
        label="Title"
        count={{ used: titleLength, max: TITLE_MAX }}
        errors={[titleLength > TITLE_MAX && `Keep it to ${TITLE_MAX} characters: a longer title doesn’t save.`]}
        {...extras('title', 'Title')}
      >
        <input
          id="seo-title"
          className="input"
          lang={locale}
          placeholder="The first section’s own title if left empty"
          aria-describedby={titleLength > TITLE_MAX ? 'seo-title-note' : undefined}
          value={listing.title ?? ''}
          onChange={(event) => onField('title', event.target.value)}
          disabled={busy}
        />
      </FieldShell>
      <FieldShell
        id="seo-description"
        label="Description"
        count={{ used: descriptionLength, max: DESCRIPTION_MAX }}
        errors={[
          descriptionLength > DESCRIPTION_MAX && `Keep it to ${DESCRIPTION_MAX} characters: a longer description doesn’t save.`,
        ]}
        {...extras('description', 'Description')}
      >
        <textarea
          id="seo-description"
          className="input"
          rows={3}
          lang={locale}
          placeholder="The first section’s own description if left empty"
          aria-describedby={descriptionLength > DESCRIPTION_MAX ? 'seo-description-note' : undefined}
          value={listing.description ?? ''}
          onChange={(event) => onField('description', event.target.value)}
          disabled={busy}
        />
      </FieldShell>
      <MediaField
        id={listingFieldId('image', locale)}
        label="Share image"
        help="A PNG or JPEG, 1200 × 630. Empty uses the site’s card."
        value={listing.ogImage ?? ''}
        disabled={busy}
        onChange={(value) => onField('ogImage', value)}
      />
      {listing.ogImage && (
        <FieldShell id="seo-image-alt" label="What the image shows" {...extras('ogImageAlt', 'What the image shows')}>
          <input
            id="seo-image-alt"
            className="input"
            lang={locale}
            placeholder="The title above if left empty"
            maxLength={200}
            value={listing.ogImageAlt ?? ''}
            onChange={(event) => onField('ogImageAlt', event.target.value)}
            disabled={busy}
          />
        </FieldShell>
      )}
    </>
  )

  // The grid is the container a field beside its source measures; the fields stay one to a line.
  return (
    <div className="field-grid">
      <div className="grid gap-[18px]">{fields}</div>
    </div>
  )
}
