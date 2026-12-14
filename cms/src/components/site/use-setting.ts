'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getAtPath, setAtPath } from '@norav/content-schema'
import { apiFetch, isStaleVersion, jsonInit } from '@/lib/api-client'
import { leafDifferences, refusal, reloaded, sameValue, type Difference, type HeldConflict } from '@/lib/draft-diff'
import { browserStore, differingDrafts, type StoredDraft } from '@/lib/local-drafts'
import { NOTHING_TO_SAVE, OFFLINE, SAVED, type SaveOutcome } from '@/lib/save-outcome'
import { useAutosave } from '../ui/autosave'
import { discardKept, useKeptDrafts } from '../ui/kept-drafts'
import { useStateRef } from '../ui/state-ref'

export type SettingConflict<T> = HeldConflict<T>

interface Loaded<T> {
  value: T
  version: string | null
}

interface SettingOptions<T> {
  /** The form's own check, before anything is sent: a reason to hold the save, or null. */
  problem?: (value: T) => string | null
  /** After a save that wrote something. */
  onSaved?: () => void
}

async function fetchSetting<T>(key: string): Promise<Loaded<T> | null> {
  const response = await apiFetch(`/api/admin/settings/${key}`).catch(() => null)
  if (!response?.ok) return null
  const body = await response.json().catch(() => null)
  return body?.data ? { value: body.data.value as T, version: body.data.version ?? null } : null
}

/**
 * One `settings` row in an editor: the working copy, the saved one, and the
 * version the save is checked against. Edits save themselves once typing
 * pauses, and wait on this device until they do. A save from a stale tab is
 * refused; reloading puts the saved value in the form and keeps what was
 * typed beside it, a field at a time.
 */
export function useSetting<T>(key: string, { problem, onSaved }: SettingOptions<T> = {}) {
  const [value, valueRef, updateValue] = useStateRef<T | null>(null)
  const [saved, savedRef, updateSaved] = useStateRef<T | null>(null)
  const [version, versionRef, updateVersion] = useStateRef<string | null>(null)
  const [revision, setRevision] = useState(0)
  const [loadFailed, setLoadFailed] = useState(false)
  const [conflict, conflictRef, setConflict] = useStateRef<SettingConflict<T> | null>(null)
  const [reloading, setReloading] = useState(false)
  const [fields, setFields] = useState<Record<string, string>>({})
  const [kept, setKept] = useState<StoredDraft[]>([])
  const scope = useMemo(() => ['setting', key], [key])
  const options = useRef({ problem, onSaved })
  useEffect(() => {
    options.current = { problem, onSaved }
  }, [problem, onSaved])

  useEffect(() => {
    void (async () => {
      const loaded = await fetchSetting<T>(key)
      if (!loaded) {
        setLoadFailed(true)
        return
      }
      updateValue(loaded.value)
      updateSaved(loaded.value)
      updateVersion(loaded.version)
      setKept(differingDrafts(browserStore(), ['setting', key], (draft) => !sameValue(draft.value, loaded.value)))
    })()
  }, [key, updateValue, updateSaved, updateVersion])

  const dirty = value !== null && saved !== null && !sameValue(value, saved)

  const edit = useCallback(
    (next: T | ((current: T) => T)) => {
      updateValue((current) => (current === null ? current : typeof next === 'function' ? (next as (c: T) => T)(current) : next))
      setRevision((count) => count + 1)
    },
    [updateValue],
  )

  const flush = useCallback(async (): Promise<SaveOutcome> => {
    const sent = valueRef.current
    if (sent === null || savedRef.current === null || sameValue(sent, savedRef.current)) return NOTHING_TO_SAVE
    // Refused for a stale version: sending again would only be refused again, until a reload.
    if (conflictRef.current?.kind === 'refused') return { kind: 'conflict' }
    const held = options.current.problem?.(sent)
    if (held) return { kind: 'refused', reason: held }

    const response = await apiFetch(`/api/admin/settings/${key}`, jsonInit('PUT', { version: versionRef.current, value: sent })).catch(
      () => null,
    )
    if (!response) return OFFLINE
    const body = await response.json().catch(() => null)
    if (isStaleVersion(response, body)) {
      setConflict((current) => refusal(current, sent))
      return { kind: 'conflict' }
    }
    if (!response.ok || !body?.data) {
      const refused: { path: string; message: string }[] = body?.error?.fields ?? []
      setFields(Object.fromEntries(refused.map((field) => [field.path, field.message])))
      return { kind: 'refused', reason: body?.error?.message ?? 'the server refused it' }
    }
    updateSaved(body.data.value)
    updateVersion(body.data.version ?? null)
    // What was typed while this was on its way stays, and is saved next.
    if (valueRef.current === sent) updateValue(body.data.value)
    setFields({})
    options.current.onSaved?.()
    return SAVED
  }, [key, valueRef, savedRef, versionRef, conflictRef, setConflict, updateSaved, updateVersion, updateValue])

  const autosave = useAutosave({ dirty, revision, flush, paused: conflict?.kind === 'refused' })

  const entries = useMemo(
    () => (value === null || saved === null ? null : dirty ? [{ scope, value, version }] : []),
    [value, saved, dirty, scope, version],
  )
  const { adopt } = useKeptDrafts(entries, undefined, kept)

  const recovery = useMemo(() => {
    const newest = kept[kept.length - 1]
    if (!newest) return null
    return {
      drafts: kept,
      restore: () => {
        adopt(kept)
        updateVersion(typeof newest.version === 'string' ? newest.version : versionRef.current)
        edit(newest.value as T)
        setKept([])
      },
      discard: () => {
        discardKept(kept)
        setKept([])
      },
    }
  }, [kept, adopt, edit, updateVersion, versionRef])

  /** After a refused save: the saved value into the form, the typed one beside it. */
  const reload = useCallback(async (): Promise<boolean> => {
    const mine = valueRef.current
    if (mine === null) return false
    await autosave.idle()
    setReloading(true)
    const loaded = await fetchSetting<T>(key)
    setReloading(false)
    if (!loaded) return false
    setConflict((held) => reloaded(held, mine, loaded.value))
    updateValue(loaded.value)
    updateSaved(loaded.value)
    updateVersion(loaded.version)
    return true
  }, [key, valueRef, autosave, updateValue, updateSaved, updateVersion])

  const differences: Difference[] =
    conflict?.kind === 'reloaded' && value !== null ? leafDifferences(conflict.mine, value) : []

  const bringBackMine = useCallback(
    (path: string) => {
      if (conflict?.kind !== 'reloaded') return
      edit((current) => setAtPath(current, path, getAtPath(conflict.mine, path)))
    },
    [conflict, edit],
  )

  const dismissConflict = useCallback(() => setConflict(null), [])

  return {
    value,
    edit,
    saved,
    dirty,
    fields,
    loadFailed,
    conflict,
    reloading,
    differences,
    autosave,
    recovery,
    reload,
    bringBackMine,
    dismissConflict,
  }
}
