'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Locale } from '@norav/content-schema'
import { apiFetch, jsonInit, send } from '@/lib/api-client'
import type { TranslationCell, UnitRef } from '@/lib/translation-state'

/** What the server says about one translation (`GET /api/admin/translations/review`). */
export interface Review {
  cell: TranslationCell
  /** The English the changes are measured from: what the translation was last reviewed against, or the live site's. */
  base: unknown
}

export interface ReviewState {
  review: Review | null
  failed: boolean
  /** Marks the translation reviewed; true once the server has. */
  markReviewed: () => Promise<{ ok: boolean; message?: string }>
  marking: boolean
}

const url = (unit: UnitRef, locale: Locale) =>
  `/api/admin/translations/review?type=${unit.type}&id=${encodeURIComponent(unit.id)}&locale=${locale}`

/**
 * A translation's review, read again whenever `refresh` changes (a save that
 * may have put it behind or made it ready). Nothing is read for the source
 * language, or with no unit.
 */
export function useReview(unit: UnitRef | null, locale: Locale, sourceLocale: Locale, refresh: unknown): ReviewState {
  const [review, setReview] = useState<Review | null>(null)
  const [failed, setFailed] = useState(false)
  const [marking, setMarking] = useState(false)
  // Bumped by each mark: a read that started before one is older than its answer.
  const marks = useRef(0)
  const type = unit?.type
  const id = unit?.id
  const active = Boolean(type && id) && locale !== sourceLocale

  // Another item or language: what was shown belonged to the last one.
  const key = active ? `${type}:${id}:${locale}` : null
  const [shownKey, setShownKey] = useState(key)
  if (shownKey !== key) {
    setShownKey(key)
    setReview(null)
    setFailed(false)
  }

  useEffect(() => {
    if (!active || !type || !id) return
    let cancelled = false
    const marksAtStart = marks.current
    void (async () => {
      const { response, body } = await send(() => apiFetch(url({ type, id }, locale)))
      if (cancelled || marks.current !== marksAtStart) return
      const data = response?.ok ? (body?.data as Review | undefined) : undefined
      setFailed(!data)
      setReview(data ?? null)
    })()
    return () => {
      cancelled = true
    }
  }, [active, type, id, locale, refresh])

  const markReviewed = useCallback(async () => {
    if (!type || !id) return { ok: false }
    marks.current += 1
    setMarking(true)
    const { response, body } = await send(() =>
      apiFetch('/api/admin/translations/review', jsonInit('POST', { type, id, locale })),
    )
    setMarking(false)
    const data = response?.ok ? (body?.data as Review | undefined) : undefined
    if (!data) return { ok: false, message: body?.error?.message ?? 'It was not marked reviewed. Try again.' }
    setReview(data)
    setFailed(false)
    return { ok: true }
  }, [type, id, locale])

  return { review, failed, markReviewed, marking }
}
