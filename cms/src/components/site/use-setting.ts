'use client'

import { useCallback, useEffect, useState } from 'react'
import { getAtPath, setAtPath } from '@norav/content-schema'
import { apiFetch, isStaleVersion, jsonInit } from '@/lib/api-client'
import { leafDifferences, refusal, reloaded, type Difference, type HeldConflict } from '@/lib/draft-diff'

export type SettingConflict<T> = HeldConflict<T>

export type SaveOutcome =
  | { ok: true }
  | { ok: false; message: string; fields: Record<string, string> }
  | { ok: false; stale: true }

interface Loaded<T> {
  value: T
  version: string | null
}

async function fetchSetting<T>(key: string): Promise<Loaded<T> | null> {
  const response = await apiFetch(`/api/admin/settings/${key}`).catch(() => null)
  if (!response?.ok) return null
  const body = await response.json().catch(() => null)
  return body?.data ? { value: body.data.value as T, version: body.data.version ?? null } : null
}

/**
 * One `settings` row in an editor: the working copy, the saved one, and the
 * version the save is checked against. A save from a stale tab is refused;
 * reloading puts the saved value in the form and keeps what was typed beside
 * it, a field at a time.
 */
export function useSetting<T>(key: string) {
  const [value, setValue] = useState<T | null>(null)
  const [saved, setSaved] = useState<T | null>(null)
  const [version, setVersion] = useState<string | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [conflict, setConflict] = useState<SettingConflict<T> | null>(null)
  const [reloading, setReloading] = useState(false)

  useEffect(() => {
    void (async () => {
      const loaded = await fetchSetting<T>(key)
      if (!loaded) {
        setLoadFailed(true)
        return
      }
      setValue(loaded.value)
      setSaved(loaded.value)
      setVersion(loaded.version)
    })()
  }, [key])

  const save = useCallback(async (): Promise<SaveOutcome> => {
    const response = await apiFetch(`/api/admin/settings/${key}`, jsonInit('PUT', { version, value })).catch(
      () => null,
    )
    const body = await response?.json().catch(() => null)
    if (isStaleVersion(response, body)) {
      setConflict((held) => (value === null ? held : refusal(held, value)))
      return { ok: false, stale: true }
    }
    if (!response?.ok || !body?.data) {
      const fields: { path: string; message: string }[] = body?.error?.fields ?? []
      return {
        ok: false,
        message: body?.error?.message ?? 'Save failed. Check the connection and try again.',
        fields: Object.fromEntries(fields.map((field) => [field.path, field.message])),
      }
    }
    setValue(body.data.value)
    setSaved(body.data.value)
    setVersion(body.data.version ?? null)
    setConflict(null)
    return { ok: true }
  }, [key, value, version])

  /** After a refused save: the saved value into the form, the typed one beside it. */
  const reload = useCallback(async (): Promise<boolean> => {
    if (value === null) return false
    setReloading(true)
    const loaded = await fetchSetting<T>(key)
    setReloading(false)
    if (!loaded) return false
    setConflict((held) => reloaded(held, value, loaded.value))
    setValue(loaded.value)
    setSaved(loaded.value)
    setVersion(loaded.version)
    return true
  }, [key, value])

  const differences: Difference[] =
    conflict?.kind === 'reloaded' && value !== null ? leafDifferences(conflict.mine, value) : []

  const bringBackMine = useCallback(
    (path: string) => {
      if (conflict?.kind !== 'reloaded') return
      setValue((current) => (current === null ? current : setAtPath(current, path, getAtPath(conflict.mine, path))))
    },
    [conflict],
  )

  const dismissConflict = useCallback(() => setConflict(null), [])

  return {
    value,
    setValue,
    saved,
    loadFailed,
    conflict,
    reloading,
    differences,
    save,
    reload,
    bringBackMine,
    dismissConflict,
  }
}
