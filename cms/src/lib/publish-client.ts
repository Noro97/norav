import { apiFetch, jsonInit } from './api-client'
import type { PublishPlan } from './publish-plan'
import type { Rebuild } from './publish-run'

/**
 * The browser's side of publishing. The dialog reads the plan, shows it, and
 * calls `publishNow` with what the reader answered. The server still refuses
 * to publish over a restore until `replaceRestore` says it was asked.
 */

export type PublishResult =
  | { ok: true; unchanged: boolean; version: number; rebuild?: Rebuild }
  | { ok: false; code: 'restore_live' | 'blocked' | 'failed'; message: string; details?: string[] }

export const REBUILD_NOTE: Record<Rebuild, string> = {
  triggered: 'The site is rebuilding, so its first paint catches up in a few minutes.',
  not_configured: 'The site picks it up on its next page load.',
  failed: "The site's rebuild didn't start. It picks the content up on its next page load.",
}

/** `quiet` for a read nobody asked for, as when the window gets the focus: an expired session doesn't open the sign-in dialog. */
export async function fetchPublishPlan({ quiet = false }: { quiet?: boolean } = {}): Promise<PublishPlan | null> {
  const response = await (quiet ? fetch : apiFetch)('/api/admin/publish').catch(() => null)
  if (!response?.ok) return null
  const body = await response.json().catch(() => null)
  return (body?.data as PublishPlan | undefined) ?? null
}

export async function publishNow(options: { note?: string; replaceRestore?: boolean }): Promise<PublishResult> {
  const init = jsonInit('POST', {
    ...(options.note?.trim() ? { note: options.note.trim() } : {}),
    ...(options.replaceRestore ? { replaceRestore: true } : {}),
  })
  const response = await apiFetch('/api/admin/publish', init).catch(() => null)
  if (!response) return { ok: false, code: 'failed', message: 'Could not reach the server. Nothing was published.' }

  const body = await response.json().catch(() => null)
  if (!response.ok) {
    const code = body?.error?.code
    return {
      ok: false,
      code: code === 'restore_live' ? 'restore_live' : code === 'publish_blocked' ? 'blocked' : 'failed',
      message: body?.error?.message ?? 'Publish failed. Nothing was published.',
      details: body?.error?.fields?.map((f: { path: string; message: string }) => `${f.path} — ${f.message}`),
    }
  }
  return { ok: true, unchanged: Boolean(body.data.unchanged), version: body.data.version, rebuild: body.data.rebuild }
}
