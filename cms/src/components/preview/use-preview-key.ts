'use client'

import { useEffect, useState } from 'react'
import { apiFetch, jsonInit } from '@/lib/api-client'

/**
 * The panel's preview key, for as long as the panel shows this page: asked
 * for when it opens, renewed every few minutes (the server gives ten), and
 * revoked when the panel closes or moves to another page, the tab included.
 * A renewal the server refuses (the laptop slept past the ten minutes) asks
 * for a new key, which the panel hands to the frame without reloading it.
 */
export interface PreviewAsk {
  page?: string
  collection?: string
}

export interface PreviewKey {
  token: string
  /** The site's origin, the one the frame's messages must come from. */
  site: string
  /** The page's address on the site in the source language, `''` for the home page. */
  path: string
  /** The page the key is scoped to, for the new tab's own key. */
  scope: string
  /** The section a collection's rows are listed in, for the preview to scroll to; null for a page. */
  focus: string | null
  /** The Try again it was asked for: the frame opens afresh for a new one, not for a renewal. */
  attempt: number
}

export const RENEW_EVERY = 4 * 60_000

async function mint(ask: PreviewAsk): Promise<Omit<PreviewKey, 'attempt'> | string> {
  try {
    const response = await apiFetch('/api/admin/preview', jsonInit('POST', { ...ask, panel: true }))
    const body = await response.json().catch(() => null)
    if (!response.ok) return body?.error?.message ?? 'The preview could not be opened.'
    const { token, site, path, scope, focus } = body.data
    return { token, site, path, scope, focus: typeof focus === 'string' ? focus : null }
  } catch {
    return 'The server could not be reached.'
  }
}

function revoke(token: string) {
  // keepalive: the tab may be closing.
  void fetch('/api/admin/preview', { ...jsonInit('DELETE', { token }), keepalive: true }).catch(() => undefined)
}

/** `attempt`: bumped by Try again, to ask once more after a refusal. */
export function usePreviewKey(ask: PreviewAsk | null, attempt = 0): { key: PreviewKey | null; error: string | null } {
  const [key, setKey] = useState<PreviewKey | null>(null)
  const [error, setError] = useState<string | null>(null)
  const page = ask?.page
  const collection = ask?.collection
  const wanted = ask !== null

  useEffect(() => {
    if (!wanted) return
    let live = true
    let held: string | null = null
    const take = (result: Omit<PreviewKey, 'attempt'> | string) => {
      if (!live) {
        if (typeof result !== 'string') revoke(result.token)
        return
      }
      if (typeof result === 'string') {
        setError(result)
        return
      }
      held = result.token
      setError(null)
      setKey({ ...result, attempt })
    }
    const ask = collection ? { collection } : { page }
    void mint(ask).then(take)

    const timer = window.setInterval(async () => {
      if (!held) return
      const response = await apiFetch('/api/admin/preview', jsonInit('PATCH', { token: held })).catch(() => null)
      if (!live) return
      if (response?.ok) {
        setError(null)
        return
      }
      // Ran out, or the server can't be reached: a new key once it answers again.
      if (response) take(await mint(ask))
    }, RENEW_EVERY)
    const onHide = () => {
      if (held) revoke(held)
      held = null
    }
    // Back from the browser's page cache: the key went when the page was hidden.
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) void mint(ask).then(take)
    }
    window.addEventListener('pagehide', onHide)
    window.addEventListener('pageshow', onShow)

    return () => {
      live = false
      window.clearInterval(timer)
      window.removeEventListener('pagehide', onHide)
      window.removeEventListener('pageshow', onShow)
      if (held) revoke(held)
      setKey(null)
      setError(null)
    }
  }, [wanted, page, collection, attempt])

  return { key, error }
}
