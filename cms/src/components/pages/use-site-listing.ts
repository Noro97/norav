'use client'

import { useEffect, useState } from 'react'
import { apiFetch } from '@/lib/api-client'

/** What the site's own head says: a page with no title or description of its own, and no section to borrow from, shows this. */
export interface SiteListing {
  title: string
  description: string
}

let pending: Promise<SiteListing | null> | null = null

/**
 * The site's default title and description, as the build writes them into
 * the page shell from the profile: "Name — Job title" and its description.
 * Read once per admin load; null until it has loaded or if it could not.
 */
export function useSiteListing(): SiteListing | null {
  const [listing, setListing] = useState<SiteListing | null>(null)
  useEffect(() => {
    let live = true
    pending ??= readSiteListing()
    void pending.then((value) => {
      if (live) setListing(value)
    })
    return () => {
      live = false
    }
  }, [])
  return listing
}

async function readSiteListing(): Promise<SiteListing | null> {
  const response = await apiFetch('/api/admin/settings/profile').catch(() => null)
  const body = response?.ok ? await response.json().catch(() => null) : null
  const profile = body?.data?.value as { name?: string; jobTitle?: string; description?: string } | undefined
  if (!profile?.name) {
    pending = null
    return null
  }
  return {
    title: profile.jobTitle ? `${profile.name} — ${profile.jobTitle}` : profile.name,
    description: profile.description ?? '',
  }
}
