'use client'

import { useEffect, useState } from 'react'
import { apiFetch, send } from '@/lib/api-client'

/**
 * How many translations are missing or behind English, for the nav. Read
 * again whenever `refresh` changes; a failed read keeps the last count.
 */
export function useNeedsWork(refresh: unknown): number {
  const [count, setCount] = useState(0)
  useEffect(() => {
    let cancelled = false
    void (async () => {
      const { response, body } = await send(() => apiFetch('/api/admin/translations?count'))
      const needsWork = Number(body?.data?.needsWork)
      if (!cancelled && response?.ok && Number.isFinite(needsWork)) setCount(needsWork)
    })()
    return () => {
      cancelled = true
    }
  }, [refresh])
  return count
}
