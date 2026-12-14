'use client'

import { mergeLocale, type Locale } from '@norav/content-schema'
import { HistoryButton } from './HistoryDrawer'

interface Own {
  data: Record<string, unknown>
  isVisible: boolean
  slug: string
}

/**
 * A collection row's earlier text in the language on screen, and its earlier
 * shared fields. A translation is kept as the fields it owns; the form shows
 * it laid over the source, so that's what it is compared with and put back as.
 */
export function EntryHistory({
  entryId,
  label,
  locale,
  sourceLocale,
  own,
  content,
  source,
  disabled,
  onUseText,
  onUseOwn,
}: {
  entryId: string
  label: string
  locale: Locale
  sourceLocale: Locale
  own: Own
  content: Record<string, unknown>
  source: Record<string, unknown>
  disabled?: boolean
  onUseText: (content: Record<string, unknown>, replacedAt: string) => void
  onUseOwn: (own: Own, replacedAt: string) => void
}) {
  return (
    <>
      <HistoryButton
        target={{ type: 'entry', id: entryId, locale }}
        label={`${label}, ${locale.toUpperCase()}`}
        current={content}
        toForm={(data) =>
          locale === sourceLocale
            ? ((data ?? {}) as Record<string, unknown>)
            : (mergeLocale(source, data ?? {}) as Record<string, unknown>)
        }
        disabled={disabled}
        onUse={onUseText}
      >
        Earlier text
      </HistoryButton>
      <HistoryButton
        target={{ type: 'entry', id: entryId, key: 'data' }}
        label={`${label}: its shared fields, slug and visibility`}
        current={own}
        disabled={disabled}
        onUse={onUseOwn}
      >
        Earlier settings
      </HistoryButton>
    </>
  )
}
